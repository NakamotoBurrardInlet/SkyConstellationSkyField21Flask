from __future__ import annotations

import csv
import gzip
import io
import json
import logging
import math
import os
import re
import secrets
import tempfile
import threading
import time
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from flask import Blueprint, Flask, Response, jsonify, request, send_from_directory
from flask_socketio import SocketIO
from sgp4 import omm
from sgp4.api import Satrec, SatrecArray, WGS72, accelerated, jday
from skyfield.api import EarthSatellite, load, wgs84

# ---------------------------------------------------------------------------
# Constants & Logging
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
R_EARTH_EQ_KM = 6378.137
WGS84_F = 1.0 / 298.257223563
WGS84_E2 = WGS84_F * (2.0 - WGS84_F)
WGS84_B_KM = R_EARTH_EQ_KM * (1.0 - WGS84_F)
WGS84_EP2 = (R_EARTH_EQ_KM * R_EARTH_EQ_KM - WGS84_B_KM * WGS84_B_KM) / (
    WGS84_B_KM * WGS84_B_KM
)
OMEGA_EARTH_RAD_S = 7.2921150e-5
MU_EARTH_KM3_S2 = 398600.4418
SPEED_OF_LIGHT_KM_S = 299792.458
DEFAULT_CARRIER_MHZ = 1575.42  # GPS L1 reference
COSPAR_RE = re.compile(r"^(\d{2})(\d{3})([A-Z]*)$")
SAFE_NAME_RE = re.compile(r"[^a-zA-Z0-9._-]")
SGP4_EPOCH_OFFSET_JD = 2433281.5  # 1949 Dec 31 00:00 UT (Satrec sgp4init epoch origin)

# Provenance codes (aligned with client.js)
PROV_REAL = 0
PROV_IMPORTED = 1
PROV_SIM = 2
PROV_LABELS = {PROV_REAL: "REAL", PROV_IMPORTED: "IMPORTED", PROV_SIM: "SIM"}

logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
logger = logging.getLogger("orbital_21k")

# Minimal offline fallback seed (real reference bodies, checksum applied at load)
EMBEDDED_SEED_TLES = [
    (
        "ISS (ZARYA)",
        "1 25544U 98067A   26354.50000000  .00016717  00000-0  10270-3 0  900",
        "2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.4981535048120",
    ),
    (
        "CSS (TIANHE)",
        "1 48274U 21035A   26354.50000000  .00014200  00000-0  17800-3 0  999",
        "2 48274  41.4740 162.1000 0005100  82.0000 278.0000 15.5950000031500",
    ),
    (
        "NOAA 19",
        "1 33591U 09005A   26354.50000000  .00000120  00000-0  89000-4 0  999",
        "2 33591  99.1900 310.1200 0014200  95.4000 264.8000 14.1250000091234",
    ),
    (
        "STARLINK-3333",
        "1 48720U 21013K   26354.50000000  .00001002  00000-0  56276-4 0  999",
        "2 48720  53.0537 114.7176 0001550 316.5164  43.4836 15.0640000028795",
    ),
    (
        "GPS BIIR-2 (PRN 13)",
        "1 24876U 97035A   26354.50000000 -.00000045  00000-0  00000-0 0  999",
        "2 24876  55.4320 142.8100 0041075 221.7513 138.1673  2.0056300019800",
    ),
    (
        "GOES 18 (WEST)",
        "1 51850U 22021A   26354.50000000 -.00000280  00000-0  00000-0 0  999",
        "2 51850   0.0320 120.5000 0001200  45.0000  90.0000  1.0027000001700",
    ),
]


# ---------------------------------------------------------------------------
# Configuration & Data Models
# ---------------------------------------------------------------------------
@dataclass(frozen=True)
class SourceEndpoint:
    key: str
    label: str
    url: str
    fmt: str  # "omm_json" | "tle"
    celestrak_policy: bool = True


@dataclass(frozen=True)
class AppConfig:
    secret_key: str = field(
        default_factory=lambda: os.environ.get("SECRET_KEY") or secrets.token_hex(32)
    )
    ephemeral_secret: bool = field(
        default_factory=lambda: not bool(os.environ.get("SECRET_KEY"))
    )
    host: str = os.environ.get("HOST", "0.0.0.0")
    port: int = int(os.environ.get("PORT", "5000"))
    cache_dir: Path = BASE_DIR / "cache"
    imports_dir: Path = BASE_DIR / "imports"
    # CelesTrak updates GP every 2 hours; keep minimum 7200s TTL
    cache_ttl_sec: int = max(7200, int(os.environ.get("TLE_CACHE_TTL_SEC", "7200")))
    broadcast_interval_sec: float = float(os.environ.get("BROADCAST_INTERVAL_SEC", "1.5"))
    target_catalog_size: int = max(0, int(os.environ.get("TARGET_CATALOG_SIZE", "21000")))
    enable_shell_backfill: bool = (
        os.environ.get("ENABLE_SHELL_BACKFILL", "1").strip().lower()
        not in ("0", "false", "no")
    )
    max_upload_bytes: int = 32 * 1024 * 1024  # 32 MB import ceiling
    # Default observer: East Vancouver, BC
    default_lat: float = float(os.environ.get("OBSERVER_LAT", "49.2620"))
    default_lon: float = float(os.environ.get("OBSERVER_LON", "-123.0693"))
    default_elev_m: float = float(os.environ.get("OBSERVER_ELEV_M", "42.0"))
    default_min_el: float = float(os.environ.get("OBSERVER_MIN_EL", "0.0"))
    sources: tuple[SourceEndpoint, ...] = (
        SourceEndpoint(
            "ct_stations",
            "CT Stations",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_gps",
            "CT GPS",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_weather",
            "CT Weather",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_geo",
            "CT GEO",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=geo&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_last30",
            "CT Last-30d",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=last-30-days&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_active",
            "CT Active",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_deb_c1408",
            "CT Cosmos-1408 Deb",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=cosmos-1408-debris&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_deb_fy1c",
            "CT Fengyun-1C Deb",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=fengyun-1c-debris&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_deb_c2251",
            "CT Cosmos-2251 Deb",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=cosmos-2251-debris&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "ct_deb_ir33",
            "CT Iridium-33 Deb",
            "https://celestrak.org/NORAD/elements/gp.php?GROUP=iridium-33-debris&FORMAT=json",
            "omm_json",
        ),
        SourceEndpoint(
            "amsat_bare",
            "AMSAT Amateur",
            "https://www.amsat.org/tle/current/nasabare.txt",
            "tle",
            celestrak_policy=False,
        ),
    )


@dataclass
class ObserverState:
    lat: float
    lon: float
    elev_m: float
    min_el: float
    carrier_mhz: float = DEFAULT_CARRIER_MHZ

    def to_skyfield(self):
        return wgs84.latlon(
            latitude_degrees=self.lat,
            longitude_degrees=self.lon,
            elevation_m=self.elev_m,
        )

    def to_dict(self) -> dict[str, float]:
        return asdict(self)


@dataclass(frozen=True)
class SatRecord:
    satnum: int
    name: str
    src: str
    grp: str
    reg: str
    prov: int  # 0=REAL, 1=IMPORTED, 2=SIM
    cospar: str
    launch_year: str
    inc_deg: float
    ecc: float
    period_min: float
    perigee_km: float
    apogee_km: float
    priority: int
    satrec: Satrec


@dataclass(frozen=True)
class CatalogSnapshot:
    version: int
    records: list[SatRecord]
    by_id: dict[int, SatRecord]
    sat_array: SatrecArray | None
    meta_json_bytes: bytes
    meta_gzip_bytes: bytes
    sources: dict[str, dict[str, Any]]
    last_sync_utc: str | None
    real_count: int
    imported_count: int
    sim_count: int


# ---------------------------------------------------------------------------
# Classification, Parsing & Synthetic Orbital Shell Generator
# ---------------------------------------------------------------------------
def ensure_tle_checksum(line: str) -> str:
    base = line.ljust(68)[:68]
    total = 0
    for ch in base:
        if ch.isdigit():
            total += int(ch)
        elif ch == "-":
            total += 1
    return base + str(total % 10)


def parse_cospar(raw: str) -> tuple[str, str]:
    clean = (raw or "").strip().upper()
    if not clean:
        return ("N/A", "Unknown")
    if "-" in clean and len(clean) >= 8 and clean[:4].isdigit():
        return (clean, clean[:4])
    m = COSPAR_RE.match(clean)
    if not m:
        return (clean, "Unknown")
    yy = int(m.group(1))
    full_year = 1900 + yy if yy >= 57 else 2000 + yy
    return (f"{full_year}-{m.group(2)}{m.group(3)}", str(full_year))


def classify_constellation(name: str, src: str, prov: int) -> tuple[str, int]:
    if prov == PROV_SIM:
        return ("SIM_SHELL", 6)
    u = name.upper()
    if any(k in u for k in (" DEB", "DEBRIS", " R/B", "ROCKET")) or src.startswith("ct_deb_"):
        return ("DEBRIS", 5)
    if any(k in u for k in ("ISS ", "ISS(", "ZARYA", "TIANGONG", "CSS ", "STATION")):
        return ("STATION", 0)
    if "STARLINK" in u:
        return ("STARLINK", 3)
    if "ONEWEB" in u:
        return ("ONEWEB", 3)
    if any(k in u for k in ("KUIPER", "AMAZON LEO")):
        return ("KUIPER", 3)
    if any(k in u for k in ("NAVSTAR", "GPS ", "GALILEO", "GSAT", "GLONASS", "BEIDOU")):
        return ("GNSS", 1)
    if any(k in u for k in ("NOAA", "GOES", "METEOR", "METOP", "HIMAWARI", "SUOMI", "FY-")):
        return ("WEATHER", 2)
    if "IRIDIUM" in u:
        return ("IRIDIUM", 3)
    if src == "amsat_bare":
        return ("AMSAT", 2)
    return ("OTHER", 4)


def classify_regime(mean_alt_km: float, ecc: float) -> str:
    if ecc >= 0.25:
        return "HEO"
    if mean_alt_km < 450.0:
        return "VLEO"
    if mean_alt_km < 2000.0:
        return "LEO"
    if mean_alt_km < 34000.0:
        return "MEO"
    return "GEO"


def build_record_from_satrec(
    satrec: Satrec,
    name: str,
    src: str,
    prov: int,
    cospar_raw: str = "",
) -> SatRecord | None:
    try:
        satnum = int(satrec.satnum)
        ecc = float(satrec.ecco)
        inc_deg = float(math.degrees(satrec.inclo))
        no_rad_min = float(satrec.no_kozai)
        if (
            satnum <= 0
            or no_rad_min <= 0.0
            or not (0.0 <= ecc < 0.999)
            or not math.isfinite(no_rad_min)
            or not math.isfinite(inc_deg)
        ):
            return None
        period_min = (2.0 * math.pi) / no_rad_min
        n_rad_s = no_rad_min / 60.0
        a_km = (MU_EARTH_KM3_S2 / (n_rad_s * n_rad_s)) ** (1.0 / 3.0)
        if a_km < R_EARTH_EQ_KM + 120.0:
            return None
        perigee_km = a_km * (1.0 - ecc) - R_EARTH_EQ_KM
        apogee_km = a_km * (1.0 + ecc) - R_EARTH_EQ_KM
        mean_alt_km = a_km - R_EARTH_EQ_KM
        cospar, launch_year = parse_cospar(cospar_raw or getattr(satrec, "intldesg", ""))
        clean_name = (name or f"OBJ-{satnum}").strip()
        grp, priority = classify_constellation(clean_name, src, prov)
        reg = classify_regime(mean_alt_km, ecc)

        return SatRecord(
            satnum=satnum,
            name=clean_name,
            src=src,
            grp=grp,
            reg=reg,
            prov=prov,
            cospar=cospar,
            launch_year=launch_year,
            inc_deg=round(inc_deg, 2),
            ecc=round(ecc, 6),
            period_min=round(period_min, 2),
            perigee_km=round(perigee_km, 1),
            apogee_km=round(apogee_km, 1),
            priority=priority,
            satrec=satrec,
        )
    except Exception:
        return None


def parse_omm_records(
    records: list[dict[str, Any]], src: str, prov: int
) -> list[SatRecord]:
    out: list[SatRecord] = []
    for raw in records:
        if not isinstance(raw, dict):
            continue
        if "NORAD_CAT_ID" not in raw or "MEAN_MOTION" not in raw or "EPOCH" not in raw:
            continue
        try:
            fields = dict(raw)
            # CelesTrak JSON convenience format omits redundant OMM fields
            fields.setdefault("CLASSIFICATION_TYPE", "U")
            fields.setdefault("EPHEMERIS_TYPE", 0)
            fields.setdefault("ELEMENT_SET_NO", 999)
            fields.setdefault("REV_AT_EPOCH", 0)
            fields.setdefault("MEAN_MOTION_DOT", 0.0)
            fields.setdefault("MEAN_MOTION_DDOT", 0.0)
            fields.setdefault("BSTAR", 0.0)
            for k in (
                "MEAN_MOTION",
                "ECCENTRICITY",
                "INCLINATION",
                "RA_OF_ASC_NODE",
                "ARG_OF_PERICENTER",
                "MEAN_ANOMALY",
                "BSTAR",
                "MEAN_MOTION_DOT",
                "MEAN_MOTION_DDOT",
            ):
                if k in fields and fields[k] not in (None, ""):
                    fields[k] = float(fields[k])
            fields["NORAD_CAT_ID"] = int(fields["NORAD_CAT_ID"])

            sat = Satrec()
            omm.initialize(sat, fields, WGS72)
            name = str(fields.get("OBJECT_NAME") or f"OBJ-{fields['NORAD_CAT_ID']}")
            cospar = str(fields.get("OBJECT_ID") or "")
            rec = build_record_from_satrec(sat, name, src, prov, cospar_raw=cospar)
            if rec:
                out.append(rec)
        except Exception:
            continue
    return out


def parse_tle_text(text: str, src: str, prov: int) -> list[SatRecord]:
    lines = [ln.rstrip() for ln in text.lstrip("\ufeff").splitlines() if ln.strip()]
    out: list[SatRecord] = []
    i = 0
    while i < len(lines):
        if lines[i].startswith("1 ") and i + 1 < len(lines) and lines[i + 1].startswith("2 "):
            l1, l2 = lines[i][:69], lines[i + 1][:69]
            name = f"SAT-{l1[2:7].strip()}"
            i += 2
        elif (
            i + 2 < len(lines)
            and lines[i + 1].startswith("1 ")
            and lines[i + 2].startswith("2 ")
        ):
            name = lines[i].strip()
            l1, l2 = lines[i + 1][:69], lines[i + 2][:69]
            i += 3
        else:
            i += 1
            continue
        try:
            sat = Satrec.twoline2rv(l1, l2, WGS72)
            cospar_raw = l1[9:17].strip()
            rec = build_record_from_satrec(sat, name, src, prov, cospar_raw=cospar_raw)
            if rec:
                out.append(rec)
        except Exception:
            continue
    return out


def parse_catalog_payload(
    text: str, filename_hint: str, src: str, prov: int
) -> tuple[list[SatRecord], str]:
    cleaned = text.lstrip("\ufeff").strip()
    if not cleaned:
        return ([], "EMPTY")

    lower = filename_hint.lower()
    # 1. JSON OMM
    if lower.endswith(".json") or cleaned[0] in ("[", "{"):
        data = json.loads(cleaned)
        if isinstance(data, dict):
            # Support wrapper dicts such as {"data": [...]}
            data = data.get("data") or data.get("satellites") or [data]
        if isinstance(data, list):
            return (parse_omm_records(data, src, prov), "OMM_JSON")
        return ([], "INVALID_JSON")

    # 2. CSV OMM
    if lower.endswith(".csv") or (
        "NORAD_CAT_ID" in cleaned[:400] and "MEAN_MOTION" in cleaned[:400]
    ):
        reader = csv.DictReader(io.StringIO(cleaned))
        rows = [row for row in reader]
        return (parse_omm_records(rows, src, prov), "OMM_CSV")

    # 3. Classic TLE / 2LE / 3LE (Alpha-5 supported by python-sgp4)
    if any(ln.startswith("1 ") and len(ln) >= 68 for ln in cleaned.splitlines()[:25]):
        return (parse_tle_text(cleaned, src, prov), "TLE")

    return ([], "UNSUPPORTED")


def generate_synthetic_shells(needed: int, existing_ids: set[int]) -> list[SatRecord]:
    """Deterministic Walker-style Keplerian shell backfill using SGP4 sgp4init.

    Objects are assigned IDs starting at 900001 and tagged PROV_SIM ("SIM")
    so synthetic shells are never confused with real tracked catalog objects.
    """
    if needed <= 0:
        return []

    rng = np.random.default_rng(20261221)
    now_dt = datetime.now(timezone.utc)
    jd_now, fr_now = jday(
        now_dt.year,
        now_dt.month,
        now_dt.day,
        now_dt.hour,
        now_dt.minute,
        now_dt.second + now_dt.microsecond * 1e-6,
    )
    epoch_days_1950 = (jd_now + fr_now) - SGP4_EPOCH_OFFSET_JD

    # (label, weight, alt_min_km, alt_max_km, inc_deg, ecc_max, drag_bstar)
    shells = [
        ("SHELL-LEO53", 0.36, 525.0, 560.0, 53.2, 0.0012, 3.0e-5),
        ("SHELL-SSO97", 0.28, 490.0, 790.0, 97.6, 0.0020, 2.5e-5),
        ("SHELL-LEO43", 0.14, 340.0, 480.0, 43.0, 0.0015, 5.0e-5),
        ("SHELL-POLAR", 0.09, 1080.0, 1260.0, 87.9, 0.0010, 1.0e-5),
        ("SHELL-MEO", 0.06, 18800.0, 23200.0, 55.4, 0.0060, 0.0),
        ("SHELL-GEO", 0.04, 35760.0, 35815.0, 0.2, 0.0005, 0.0),
        ("SHELL-HEO", 0.03, 19500.0, 21000.0, 63.4, 0.6800, 0.0),
    ]

    counts = [int(round(needed * s[1])) for s in shells]
    diff = needed - sum(counts)
    counts[0] += diff

    out: list[SatRecord] = []
    next_id = 900001
    for (label, _w, alt_lo, alt_hi, inc_base, ecc_max, bstar), cnt in zip(shells, counts):
        planes = max(12, int(round(math.sqrt(max(1, cnt)) * 1.4)))
        for idx in range(cnt):
            while next_id in existing_ids:
                next_id += 1
            satnum = next_id
            next_id += 1
            existing_ids.add(satnum)

            plane_idx = idx % planes
            slot_idx = idx // planes
            per_plane = max(1, math.ceil(cnt / planes))

            alt_km = float(rng.uniform(alt_lo, alt_hi))
            a_km = R_EARTH_EQ_KM + alt_km
            ecc = (
                float(rng.uniform(0.58, ecc_max))
                if label == "SHELL-HEO"
                else float(rng.uniform(0.0001, ecc_max))
            )
            inc_deg = float(np.clip(inc_base + rng.normal(0.0, 0.8), 0.05, 179.0))
            raan_deg = (plane_idx / planes) * 360.0 + float(rng.uniform(-0.8, 0.8))
            mean_anom_deg = (
                (slot_idx / per_plane) * 360.0
                + (plane_idx * 360.0 / (planes * per_plane)) * 0.5
                + float(rng.uniform(-1.2, 1.2))
            ) % 360.0
            argp_deg = 270.0 if label == "SHELL-HEO" else float(rng.uniform(0.0, 360.0))

            n_rad_s = math.sqrt(MU_EARTH_KM3_S2 / (a_km ** 3))
            no_kozai = n_rad_s * 60.0  # rad/min

            try:
                sat = Satrec()
                sat.sgp4init(
                    WGS72,
                    "i",
                    satnum,
                    epoch_days_1950,
                    bstar,
                    0.0,
                    0.0,
                    ecc,
                    math.radians(argp_deg),
                    math.radians(inc_deg),
                    math.radians(mean_anom_deg),
                    no_kozai,
                    math.radians(raan_deg % 360.0),
                )
                name = f"{label}-{idx + 1:05d}"
                cospar = f"SIM-{label[-5:]}-{idx + 1:04d}"
                rec = build_record_from_satrec(
                    sat, name, "sim_shell", PROV_SIM, cospar_raw=cospar
                )
                if rec:
                    out.append(rec)
            except Exception:
                continue
    return out


# ---------------------------------------------------------------------------
# Multi-Tier Atomic Catalog Repository (Real + Imports + Optional 21K Shells)
# ---------------------------------------------------------------------------
class CatalogRepository:
    def __init__(self, config: AppConfig) -> None:
        self.config = config
        self.config.cache_dir.mkdir(parents=True, exist_ok=True)
        self.config.imports_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._version = 0
        self._syncing = False
        self._snapshot = CatalogSnapshot(
            version=0,
            records=[],
            by_id={},
            sat_array=None,
            meta_json_bytes=b"{}",
            meta_gzip_bytes=gzip.compress(b"{}"),
            sources={},
            last_sync_utc=None,
            real_count=0,
            imported_count=0,
            sim_count=0,
        )

    def _atomic_write(self, path: Path, text: str) -> None:
        fd, tmp_name = tempfile.mkstemp(
            prefix=path.stem + "_", suffix=".tmp", dir=path.parent
        )
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(text)
            os.replace(tmp_name, path)
        except Exception:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)
            raise

    def _download(self, ep: SourceEndpoint) -> tuple[str | None, str]:
        """Policy-compliant download.

        For CelesTrak endpoints (May 2026 Usage Policy), non-200 HTTP responses
        stop immediately without retrying to avoid IP blocks.
        """
        headers = {
            "User-Agent": "OrbitalSphere21K/2.0 (Educational Localhost Tracker)",
            "Accept": "application/json,text/plain,*/*;q=0.8",
            "Connection": "close",
        }
        attempts = 1 if ep.celestrak_policy else 2
        for attempt in range(attempts):
            try:
                req = urllib.request.Request(ep.url, headers=headers)
                with urllib.request.urlopen(req, timeout=25) as resp:
                    if resp.status != 200:
                        return (None, f"HTTP_{resp.status}")
                    raw = resp.read().decode("utf-8", errors="replace")
                if not raw.strip() or raw.lstrip().lower().startswith("<!doctype"):
                    return (None, "INVALID_PAYLOAD")
                return (raw, "OK")
            except urllib.error.HTTPError as exc:
                logger.warning("[%s] HTTP %s — stopping per policy.", ep.key, exc.code)
                return (None, f"HTTP_{exc.code}")
            except Exception as exc:
                if attempt + 1 < attempts:
                    time.sleep(1.0)
                else:
                    logger.warning("[%s] download error: %s", ep.key, exc)
                    return (None, "NET_ERR")
        return (None, "NET_ERR")

    def _build_snapshot(
        self,
        merged: dict[int, SatRecord],
        statuses: dict[str, dict[str, Any]],
        last_sync_utc: str | None,
    ) -> CatalogSnapshot:
        ordered = sorted(merged.values(), key=lambda r: (r.priority, r.name))
        sat_array = SatrecArray([r.satrec for r in ordered]) if ordered else None

        real_count = sum(1 for r in ordered if r.prov == PROV_REAL)
        imported_count = sum(1 for r in ordered if r.prov == PROV_IMPORTED)
        sim_count = sum(1 for r in ordered if r.prov == PROV_SIM)

        with self._lock:
            self._version += 1
            ver = self._version

        meta_payload = {
            "version": ver,
            "count": len(ordered),
            "real_count": real_count,
            "imported_count": imported_count,
            "sim_count": sim_count,
            "target_size": self.config.target_catalog_size,
            "last_sync": last_sync_utc,
            "sources": statuses,
            "accelerated": bool(accelerated),
            # Columnar arrays for lean transfer & fast Int32Array indexing in client.js
            "ids": [r.satnum for r in ordered],
            "names": [r.name for r in ordered],
            "srcs": [r.src for r in ordered],
            "grps": [r.grp for r in ordered],
            "regs": [r.reg for r in ordered],
            "provs": [r.prov for r in ordered],
            "cospars": [r.cospar for r in ordered],
            "yrs": [r.launch_year for r in ordered],
            "incs": [r.inc_deg for r in ordered],
            "eccs": [r.ecc for r in ordered],
            "pers": [r.period_min for r in ordered],
            "pgs": [r.perigee_km for r in ordered],
            "apos": [r.apogee_km for r in ordered],
        }
        raw_bytes = json.dumps(meta_payload, separators=(",", ":")).encode("utf-8")
        gz_bytes = gzip.compress(raw_bytes, compresslevel=6)

        return CatalogSnapshot(
            version=ver,
            records=ordered,
            by_id={r.satnum: r for r in ordered},
            sat_array=sat_array,
            meta_json_bytes=raw_bytes,
            meta_gzip_bytes=gz_bytes,
            sources=statuses,
            last_sync_utc=last_sync_utc,
            real_count=real_count,
            imported_count=imported_count,
            sim_count=sim_count,
        )

    def sync(self, force: bool = False) -> dict[str, Any]:
        with self._lock:
            if self._syncing:
                return {"status": "already_syncing"}
            self._syncing = True

        try:
            merged: dict[int, SatRecord] = {}
            statuses: dict[str, dict[str, Any]] = {}

            # 1. Load live / cached real sources
            for ep in self.config.sources:
                ext = "json" if ep.fmt == "omm_json" else "tle"
                cache_path = self.config.cache_dir / f"{ep.key}.{ext}"
                text: str | None = None
                mode = "OFFLINE"

                cache_age = (
                    time.time() - cache_path.stat().st_mtime
                    if cache_path.exists()
                    else math.inf
                )
                if not force and cache_age < self.config.cache_ttl_sec:
                    text = cache_path.read_text(encoding="utf-8", errors="replace")
                    mode = "CACHED"

                if text is None:
                    downloaded, dl_status = self._download(ep)
                    if downloaded is not None:
                        text = downloaded
                        mode = "LIVE"
                        self._atomic_write(cache_path, downloaded)
                    elif cache_path.exists():
                        text = cache_path.read_text(encoding="utf-8", errors="replace")
                        mode = f"STALE ({dl_status})"
                    else:
                        mode = dl_status

                added = 0
                if text:
                    try:
                        recs, _fmt = parse_catalog_payload(
                            text, cache_path.name, ep.key, PROV_REAL
                        )
                        for rec in recs:
                            if rec.satnum not in merged:
                                merged[rec.satnum] = rec
                                added += 1
                    except Exception as exc:
                        logger.warning("[%s] parse error: %s", ep.key, exc)
                        mode = "PARSE_ERR"

                statuses[ep.key] = {
                    "label": ep.label,
                    "mode": mode,
                    "added": added,
                    "cache_age_min": round(cache_age / 60.0, 1)
                    if math.isfinite(cache_age)
                    else None,
                }

            # 2. Offline emergency real seed if all network & cache sources empty
            if not merged:
                for name, l1, l2 in EMBEDDED_SEED_TLES:
                    recs = parse_tle_text(
                        f"{name}\n{ensure_tle_checksum(l1)}\n{ensure_tle_checksum(l2)}\n",
                        "embedded_seed",
                        PROV_REAL,
                    )
                    for rec in recs:
                        merged[rec.satnum] = rec
                statuses["embedded_seed"] = {
                    "label": "Embedded Seed",
                    "mode": "FALLBACK",
                    "added": len(merged),
                    "cache_age_min": None,
                }

            # 3. Auto-load persisted user catalogs from imports/
            imp_added = 0
            for path in sorted(self.config.imports_dir.iterdir()):
                if not path.is_file() or path.suffix.lower() not in (
                    ".tle",
                    ".txt",
                    ".json",
                    ".csv",
                ):
                    continue
                try:
                    raw = path.read_text(encoding="utf-8", errors="replace")
                    recs, _fmt = parse_catalog_payload(
                        raw, path.name, f"imp:{path.stem}", PROV_IMPORTED
                    )
                    for rec in recs:
                        merged[rec.satnum] = rec  # Imports override existing IDs
                        imp_added += 1
                except Exception as exc:
                    logger.warning("Failed reading import %s: %s", path.name, exc)
            if imp_added > 0:
                statuses["user_imports"] = {
                    "label": "User Imports",
                    "mode": "IMPORTED",
                    "added": imp_added,
                    "cache_age_min": None,
                }

            # 4. Optional synthetic shell backfill up to target_catalog_size (21,000)
            sim_added = 0
            if (
                self.config.enable_shell_backfill
                and self.config.target_catalog_size > len(merged)
            ):
                needed = self.config.target_catalog_size - len(merged)
                shells = generate_synthetic_shells(needed, set(merged.keys()))
                for rec in shells:
                    merged[rec.satnum] = rec
                    sim_added += 1
                statuses["sim_shell"] = {
                    "label": "Keplerian Shells",
                    "mode": "SIM_BACKFILL",
                    "added": sim_added,
                    "cache_age_min": None,
                }

            now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
            snap = self._build_snapshot(merged, statuses, now_iso)
            with self._lock:
                self._snapshot = snap

            logger.info(
                "Catalog v%d ready: %d total (%d real, %d imported, %d sim shells) | SGP4 C++=%s",
                snap.version,
                len(snap.records),
                snap.real_count,
                snap.imported_count,
                snap.sim_count,
                accelerated,
            )
            return {
                "status": "ok",
                "version": snap.version,
                "total": len(snap.records),
                "real_count": snap.real_count,
                "imported_count": snap.imported_count,
                "sim_count": snap.sim_count,
            }
        finally:
            with self._lock:
                self._syncing = False

    def import_text(
        self, text: str, filename: str, replace_imports: bool = False
    ) -> dict[str, Any]:
        safe_base = SAFE_NAME_RE.sub("_", Path(filename or "import.tle").name)[:80]
        if Path(safe_base).suffix.lower() not in (".tle", ".txt", ".json", ".csv"):
            safe_base += ".tle"

        recs, fmt = parse_catalog_payload(
            text, safe_base, f"imp:{Path(safe_base).stem}", PROV_IMPORTED
        )
        if not recs:
            raise ValueError(
                f"No valid orbital records parsed (detected format: {fmt}). "
                "Provide TLE/3LE, CelesTrak OMM JSON, or OMM CSV."
            )

        if replace_imports:
            for p in self.config.imports_dir.iterdir():
                if p.is_file():
                    p.unlink(missing_ok=True)

        dest = self.config.imports_dir / safe_base
        self._atomic_write(dest, text)

        # Rebuild snapshot cleanly preserving real records and topping up if needed
        cur = self.snapshot()
        merged: dict[int, SatRecord] = {}
        for r in cur.records:
            if r.prov == PROV_REAL:
                merged[r.satnum] = r
            elif r.prov == PROV_IMPORTED and not replace_imports:
                merged[r.satnum] = r
        for r in recs:
            merged[r.satnum] = r

        statuses = {
            k: v
            for k, v in cur.sources.items()
            if k not in ("sim_shell", "user_imports")
        }
        imp_total = sum(1 for r in merged.values() if r.prov == PROV_IMPORTED)
        statuses["user_imports"] = {
            "label": "User Imports",
            "mode": "IMPORTED",
            "added": imp_total,
            "cache_age_min": None,
        }
        if (
            self.config.enable_shell_backfill
            and self.config.target_catalog_size > len(merged)
        ):
            shells = generate_synthetic_shells(
                self.config.target_catalog_size - len(merged), set(merged.keys())
            )
            for r in shells:
                merged[r.satnum] = r
            statuses["sim_shell"] = {
                "label": "Keplerian Shells",
                "mode": "SIM_BACKFILL",
                "added": len(shells),
                "cache_age_min": None,
            }

        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        snap = self._build_snapshot(merged, statuses, now_iso)
        with self._lock:
            self._snapshot = snap

        return {
            "status": "imported",
            "format": fmt,
            "filename": safe_base,
            "parsed": len(recs),
            "version": snap.version,
            "total": len(snap.records),
            "real_count": snap.real_count,
            "imported_count": snap.imported_count,
            "sim_count": snap.sim_count,
        }

    def clear_imports(self) -> dict[str, Any]:
        for p in self.config.imports_dir.iterdir():
            if p.is_file():
                p.unlink(missing_ok=True)
        return self.sync(force=False)

    def snapshot(self) -> CatalogSnapshot:
        with self._lock:
            return self._snapshot

    def is_syncing(self) -> bool:
        with self._lock:
            return self._syncing


# ---------------------------------------------------------------------------
# Vectorized NumPy + SGP4 Astrodynamics Engine
# ---------------------------------------------------------------------------
def gmst_radians(jd: float, fr: float) -> float:
    """IAU 1982 GMST approximation in radians (UT1≈UTC)."""
    d = (jd - 2451545.0) + fr
    t = d / 36525.0
    gmst_deg = (
        280.46061837
        + 360.98564736629 * d
        + 0.000387933 * t * t
        - (t * t * t) / 38710000.0
    ) % 360.0
    return math.radians(gmst_deg)


def solar_unit_vector_eci(jd_full: float) -> np.ndarray:
    d = jd_full - 2451545.0
    g = math.radians((357.529 + 0.98560028 * d) % 360.0)
    q = (280.459 + 0.98564736 * d) % 360.0
    lam = math.radians((q + 1.915 * math.sin(g) + 0.020 * math.sin(2.0 * g)) % 360.0)
    eps = math.radians(23.439 - 0.00000036 * d)
    vec = np.array(
        [math.cos(lam), math.cos(eps) * math.sin(lam), math.sin(eps) * math.sin(lam)],
        dtype=np.float64,
    )
    return vec / np.linalg.norm(vec)


def observer_ecef_basis(lat_deg: float, lon_deg: float, elev_m: float):
    lat = math.radians(lat_deg)
    lon = math.radians(lon_deg)
    sin_lat, cos_lat = math.sin(lat), math.cos(lat)
    sin_lon, cos_lon = math.sin(lon), math.cos(lon)
    h_km = elev_m / 1000.0
    n_rad = R_EARTH_EQ_KM / math.sqrt(1.0 - WGS84_E2 * sin_lat * sin_lat)
    ox = (n_rad + h_km) * cos_lat * cos_lon
    oy = (n_rad + h_km) * cos_lat * sin_lon
    oz = (n_rad * (1.0 - WGS84_E2) + h_km) * sin_lat
    return (ox, oy, oz, sin_lat, cos_lat, sin_lon, cos_lon)


class VectorOrbitalEngine:
    STRIDE = 11  # float32 layout: [lat, lon, alt, vel, az, el, rng, rr, dop, sig, flags]

    def __init__(self, config: AppConfig, repo: CatalogRepository, ts) -> None:
        self.config = config
        self.repo = repo
        self.ts = ts
        self._obs_lock = threading.RLock()
        self._observer = ObserverState(
            lat=config.default_lat,
            lon=config.default_lon,
            elev_m=config.default_elev_m,
            min_el=config.default_min_el,
        )
        self._frame_lock = threading.RLock()
        self._latest_packet: dict[str, Any] | None = None
        self._latest_matrix: np.ndarray | None = None
        self._latest_version: int = 0

    def get_observer(self) -> ObserverState:
        with self._obs_lock:
            return ObserverState(**self._observer.to_dict())

    def update_observer(
        self, lat: float, lon: float, elev_m: float, min_el: float, carrier_mhz: float
    ) -> ObserverState:
        with self._obs_lock:
            self._observer = ObserverState(
                lat=lat,
                lon=lon,
                elev_m=elev_m,
                min_el=min_el,
                carrier_mhz=carrier_mhz,
            )
            return ObserverState(**self._observer.to_dict())

    def compute_frame(self) -> dict[str, Any]:
        t_start = time.perf_counter()
        snap = self.repo.snapshot()
        n = len(snap.records)
        obs = self.get_observer()
        now_dt = datetime.now(timezone.utc)
        jd, fr = jday(
            now_dt.year,
            now_dt.month,
            now_dt.day,
            now_dt.hour,
            now_dt.minute,
            now_dt.second + now_dt.microsecond * 1e-6,
        )

        if n == 0 or snap.sat_array is None:
            empty_buf = np.zeros((0, self.STRIDE), dtype=np.float32)
            pkt = {
                "version": snap.version,
                "ts": now_dt.strftime("%H:%M:%S UTC"),
                "count": 0,
                "stride": self.STRIDE,
                "visible_count": 0,
                "real_count": 0,
                "imported_count": 0,
                "sim_count": 0,
                "compute_ms": 0.0,
                "buf": empty_buf.tobytes(),
            }
            with self._frame_lock:
                self._latest_packet = pkt
                self._latest_matrix = empty_buf
                self._latest_version = snap.version
            return pkt

        # 1. Batch C++ SGP4 propagation for all N spacecraft simultaneously
        err, r_teme_3d, v_teme_3d = snap.sat_array.sgp4(
            np.array([jd], dtype=np.float64), np.array([fr], dtype=np.float64)
        )
        e_vec = err[:, 0]
        r_teme = r_teme_3d[:, 0, :]  # (N, 3) km
        v_teme = v_teme_3d[:, 0, :]  # (N, 3) km/s

        valid = (
            (e_vec == 0)
            & np.all(np.isfinite(r_teme), axis=1)
            & np.all(np.isfinite(v_teme), axis=1)
        )

        rx = np.where(valid, r_teme[:, 0], R_EARTH_EQ_KM + 500.0)
        ry = np.where(valid, r_teme[:, 1], 0.0)
        rz = np.where(valid, r_teme[:, 2], 0.0)
        vx = np.where(valid, v_teme[:, 0], 0.0)
        vy = np.where(valid, v_teme[:, 1], 0.0)
        vz = np.where(valid, v_teme[:, 2], 0.0)

        # 2. TEME -> ECEF rotation + Coriolis velocity correction
        theta = gmst_radians(jd, fr)
        cos_t, sin_t = math.cos(theta), math.sin(theta)
        ex = cos_t * rx + sin_t * ry
        ey = -sin_t * rx + cos_t * ry
        ez = rz

        v_rot_x = cos_t * vx + sin_t * vy
        v_rot_y = -sin_t * vx + cos_t * vy
        vex = v_rot_x + OMEGA_EARTH_RAD_S * ey
        vey = v_rot_y - OMEGA_EARTH_RAD_S * ex
        vez = vz

        vel_km_s = np.sqrt(vx * vx + vy * vy + vz * vz)

        # 3. Vectorized Bowring WGS-84 geodetic (lat, lon, alt_km)
        p = np.hypot(ex, ey)
        lon_deg = np.degrees(np.arctan2(ey, ex))
        bow_th = np.arctan2(ez * R_EARTH_EQ_KM, np.maximum(p, 1e-12) * WGS84_B_KM)
        sin_bt = np.sin(bow_th)
        cos_bt = np.cos(bow_th)
        lat_rad = np.arctan2(
            ez + WGS84_EP2 * WGS84_B_KM * (sin_bt ** 3),
            np.maximum(p - WGS84_E2 * R_EARTH_EQ_KM * (cos_bt ** 3), 1e-12),
        )
        sin_lat_g = np.sin(lat_rad)
        cos_lat_g = np.cos(lat_rad)
        n_curv = R_EARTH_EQ_KM / np.sqrt(1.0 - WGS84_E2 * sin_lat_g * sin_lat_g)
        alt_km = np.where(
            np.abs(cos_lat_g) > 1e-5,
            p / np.maximum(np.abs(cos_lat_g), 1e-5) - n_curv,
            np.abs(ez) / np.maximum(np.abs(sin_lat_g), 1e-5) - n_curv * (1.0 - WGS84_E2),
        )
        lat_deg = np.degrees(lat_rad)

        # 4. Vectorized Topocentric ENU, range, range-rate, Doppler, FSPL
        ox, oy, oz, s_lat, c_lat, s_lon, c_lon = observer_ecef_basis(
            obs.lat, obs.lon, obs.elev_m
        )
        dx, dy, dz = ex - ox, ey - oy, ez - oz
        rng_km = np.maximum(np.sqrt(dx * dx + dy * dy + dz * dz), 1e-6)
        east = -s_lon * dx + c_lon * dy
        north = -s_lat * c_lon * dx - s_lat * s_lon * dy + c_lat * dz
        up = c_lat * c_lon * dx + c_lat * s_lon * dy + s_lat * dz

        el_deg = np.degrees(np.arcsin(np.clip(up / rng_km, -1.0, 1.0)))
        az_deg = np.degrees(np.arctan2(east, north)) % 360.0
        rr_km_s = (dx * vex + dy * vey + dz * vez) / rng_km
        dop_khz = -(obs.carrier_mhz * 1000.0) * (rr_km_s / SPEED_OF_LIGHT_KM_S)

        fspl = (
            20.0 * np.log10(np.maximum(rng_km, 1.0))
            + 20.0 * np.log10(max(1.0, obs.carrier_mhz))
            + 32.4478
        )
        atm_loss = np.where(
            el_deg > 0.0,
            0.15 / np.sin(np.radians(np.maximum(el_deg, 5.0))),
            6.0,
        )
        sig_dbm = 45.0 - fspl - atm_loss

        # 5. Cylindrical Earth shadow illumination check
        sun_hat = solar_unit_vector_eci(jd + fr)
        proj = rx * sun_hat[0] + ry * sun_hat[1] + rz * sun_hat[2]
        r_sq = rx * rx + ry * ry + rz * rz
        perp_sq = r_sq - proj * proj
        sunlit = ~((proj < 0.0) & (perp_sq < (R_EARTH_EQ_KM * R_EARTH_EQ_KM)))

        above = valid & (el_deg >= obs.min_el)
        visible_count = int(np.sum(above))

        # Bitmask stored as exact small integer inside float32
        # bit0(1)=vis, bit1(2)=sunlit, bit2(4)=valid, bit3(8)=sim, bit4(16)=imported
        prov_arr = np.fromiter((r.prov for r in snap.records), dtype=np.uint8, count=n)
        flags = (
            above.astype(np.uint8)
            | (sunlit.astype(np.uint8) << 1)
            | (valid.astype(np.uint8) << 2)
            | ((prov_arr == PROV_SIM).astype(np.uint8) << 3)
            | ((prov_arr == PROV_IMPORTED).astype(np.uint8) << 4)
        ).astype(np.float32)

        mat = np.empty((n, self.STRIDE), dtype=np.float32)
        mat[:, 0] = lat_deg.astype(np.float32)
        mat[:, 1] = lon_deg.astype(np.float32)
        mat[:, 2] = alt_km.astype(np.float32)
        mat[:, 3] = vel_km_s.astype(np.float32)
        mat[:, 4] = az_deg.astype(np.float32)
        mat[:, 5] = el_deg.astype(np.float32)
        mat[:, 6] = rng_km.astype(np.float32)
        mat[:, 7] = rr_km_s.astype(np.float32)
        mat[:, 8] = dop_khz.astype(np.float32)
        mat[:, 9] = sig_dbm.astype(np.float32)
        mat[:, 10] = flags

        compute_ms = round((time.perf_counter() - t_start) * 1000.0, 2)
        pkt = {
            "version": snap.version,
            "ts": now_dt.strftime("%H:%M:%S UTC"),
            "count": n,
            "stride": self.STRIDE,
            "visible_count": visible_count,
            "real_count": snap.real_count,
            "imported_count": snap.imported_count,
            "sim_count": snap.sim_count,
            "compute_ms": compute_ms,
            "buf": mat.tobytes(),
        }
        with self._frame_lock:
            self._latest_packet = pkt
            self._latest_matrix = mat
            self._latest_version = snap.version
        return pkt

    def latest(self) -> tuple[dict[str, Any] | None, np.ndarray | None, int]:
        with self._frame_lock:
            return (self._latest_packet, self._latest_matrix, self._latest_version)

    def compute_orbit_track(self, satnum: int, steps: int = 160) -> dict[str, Any] | None:
        snap = self.repo.snapshot()
        rec = snap.by_id.get(satnum)
        if rec is None:
            return None
        sat_sf = EarthSatellite.from_satrec(rec.satrec, self.ts)
        sat_sf.name = rec.name
        obs_sf = self.get_observer().to_skyfield()
        t0 = self.ts.now()
        span_min = max(15.0, min(rec.period_min, 1440.0))
        times = self.ts.tt_jd(np.linspace(t0.tt, t0.tt + span_min / 1440.0, steps))

        geo = sat_sf.at(times)
        sub = wgs84.subpoint_of(geo) if hasattr(wgs84, "subpoint_of") else wgs84.subpoint(geo)
        alt_arr, az_arr, _ = (sat_sf - obs_sf).at(times).altaz()

        points = []
        for i in range(steps):
            lat = float(sub.latitude.degrees[i])
            lon = float(sub.longitude.degrees[i])
            alt = float(sub.elevation.km[i])
            el = float(alt_arr.degrees[i])
            az = float(az_arr.degrees[i])
            if all(math.isfinite(v) for v in (lat, lon, alt, el, az)):
                points.append(
                    {
                        "lat": round(lat, 3),
                        "lon": round(lon, 3),
                        "alt": round(alt, 1),
                        "el": round(el, 2),
                        "az": round(az, 2),
                    }
                )
        return {
            "id": rec.satnum,
            "name": rec.name,
            "period_min": rec.period_min,
            "span_min": round(span_min, 1),
            "points": points,
        }

    def compute_passes(self, satnum: int, hours: int = 24) -> dict[str, Any] | None:
        snap = self.repo.snapshot()
        rec = snap.by_id.get(satnum)
        if rec is None:
            return None
        sat_sf = EarthSatellite.from_satrec(rec.satrec, self.ts)
        obs = self.get_observer()
        obs_sf = obs.to_skyfield()
        t0 = self.ts.now()
        t1 = self.ts.tt_jd(t0.tt + hours / 24.0)
        min_el = max(5.0, obs.min_el)

        try:
            times, events = sat_sf.find_events(obs_sf, t0, t1, altitude_degrees=min_el)
        except Exception:
            return {
                "id": rec.satnum,
                "name": rec.name,
                "passes": [],
                "note": "Stationary or unsupported orbit geometry.",
            }

        passes: list[dict[str, Any]] = []
        current: dict[str, Any] = {}
        for t, ev in zip(times, events):
            alt_deg, az_deg, _ = (sat_sf - obs_sf).at(t).altaz()
            utc_str = t.utc_strftime("%Y-%m-%d %H:%M:%S")
            if ev == 0:
                current = {
                    "aos_utc": utc_str,
                    "aos_az": round(float(az_deg.degrees), 1),
                    "aos_jd": float(t.tt),
                }
            elif ev == 1 and current:
                current["max_utc"] = utc_str
                current["max_el"] = round(float(alt_deg.degrees), 1)
                current["max_az"] = round(float(az_deg.degrees), 1)
            elif ev == 2 and current:
                current["los_utc"] = utc_str
                current["los_az"] = round(float(az_deg.degrees), 1)
                current["duration_sec"] = round((float(t.tt) - current["aos_jd"]) * 86400.0)
                current.pop("aos_jd", None)
                if "max_el" in current:
                    passes.append(current)
                current = {}
            if len(passes) >= 8:
                break

        return {
            "id": rec.satnum,
            "name": rec.name,
            "min_el": min_el,
            "hours": hours,
            "passes": passes,
        }


# ---------------------------------------------------------------------------
# Broadcaster & Flask Application
# ---------------------------------------------------------------------------
socketio = SocketIO(
    cors_allowed_origins="*",
    async_mode="threading",
    max_http_buffer_size=16 * 1024 * 1024,
)


class TelemetryBroadcaster:
    def __init__(self, config: AppConfig, engine: VectorOrbitalEngine, sock: SocketIO):
        self.config = config
        self.engine = engine
        self.sock = sock
        self._stop = threading.Event()
        self._started = False
        self._lock = threading.Lock()
        self._clients = 0

    def start(self) -> None:
        with self._lock:
            if self._started:
                return
            self._started = True
        self.sock.start_background_task(self._loop)

    def connected(self) -> None:
        with self._lock:
            self._clients += 1

    def disconnected(self) -> None:
        with self._lock:
            self._clients = max(0, self._clients - 1)

    def client_count(self) -> int:
        with self._lock:
            return self._clients

    def _loop(self) -> None:
        logger.info(
            "Binary broadcaster active (interval=%.2fs, SGP4 C++=%s).",
            self.config.broadcast_interval_sec,
            accelerated,
        )
        while not self._stop.is_set():
            t0 = time.monotonic()
            try:
                pkt = self.engine.compute_frame()
                if self.client_count() > 0:
                    self.sock.emit("telemetry_bin", pkt)
            except Exception as exc:
                logger.exception("Broadcast cycle error: %s", exc)
            wait_s = max(0.25, self.config.broadcast_interval_sec - (time.monotonic() - t0))
            self._stop.wait(wait_s)


INDEX_SHELL_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
  <title>21K Spherical Orbital Console</title>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/socket.io/4.8.4/socket.io.min.js"></script>
</head>
<body data-obs-lat="{lat}" data-obs-lon="{lon}" data-obs-elev="{elev_m}" data-obs-min-el="{min_el}" data-obs-freq="{carrier_mhz}" data-target-size="{target_size}">
  <script src="/client.js"></script>
</body>
</html>
"""


def create_app(config: AppConfig | None = None, start_worker: bool = True) -> Flask:
    cfg = config or AppConfig()
    app = Flask(__name__)
    app.config["SECRET_KEY"] = cfg.secret_key
    app.config["MAX_CONTENT_LENGTH"] = cfg.max_upload_bytes
    if cfg.ephemeral_secret:
        logger.info("Using ephemeral SECRET_KEY (set SECRET_KEY env var for persistence).")

    ts = load.timescale()
    repo = CatalogRepository(cfg)
    repo.sync(force=False)

    engine = VectorOrbitalEngine(cfg, repo, ts)
    broadcaster = TelemetryBroadcaster(cfg, engine, socketio)
    start_time = time.monotonic()

    app.extensions["config"] = cfg
    app.extensions["repo"] = repo
    app.extensions["engine"] = engine
    app.extensions["broadcaster"] = broadcaster

    socketio.init_app(app)

    @app.after_request
    def security_headers(resp: Response) -> Response:
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "DENY"
        resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return resp

    @app.route("/")
    def index() -> Response:
        obs = engine.get_observer()
        return Response(
            INDEX_SHELL_HTML.format(
                lat=obs.lat,
                lon=obs.lon,
                elev_m=obs.elev_m,
                min_el=obs.min_el,
                carrier_mhz=obs.carrier_mhz,
                target_size=cfg.target_catalog_size,
            ),
            mimetype="text/html",
        )

    @app.route("/client.js")
    def serve_client_js() -> Response:
        resp = send_from_directory(
            BASE_DIR, "client.js", mimetype="application/javascript", max_age=0
        )
        resp.headers["Cache-Control"] = "no-store"
        return resp

    api = Blueprint("api_v1", __name__, url_prefix="/api/v1")

    @api.route("/health")
    def health():
        snap = repo.snapshot()
        pkt, _mat, _ver = engine.latest()
        return jsonify(
            {
                "status": "ok",
                "uptime_sec": round(time.monotonic() - start_time, 1),
                "catalog_version": snap.version,
                "catalog_total": len(snap.records),
                "real_count": snap.real_count,
                "imported_count": snap.imported_count,
                "sim_count": snap.sim_count,
                "last_compute_ms": pkt["compute_ms"] if pkt else None,
                "sgp4_cpp_accelerated": bool(accelerated),
                "syncing": repo.is_syncing(),
                "clients": broadcaster.client_count(),
                "last_sync_utc": snap.last_sync_utc,
                "sources": snap.sources,
            }
        )

    @api.route("/catalog/meta")
    def catalog_meta():
        snap = repo.snapshot()
        enc = request.headers.get("Accept-Encoding", "")
        if "gzip" in enc.lower():
            resp = Response(snap.meta_gzip_bytes, mimetype="application/json")
            resp.headers["Content-Encoding"] = "gzip"
            resp.headers["Vary"] = "Accept-Encoding"
        else:
            resp = Response(snap.meta_json_bytes, mimetype="application/json")
        resp.headers["Cache-Control"] = "no-store"
        return resp

    @api.route("/catalog/import", methods=["POST"])
    def catalog_import():
        replace_imports = request.form.get("replace", "").lower() in ("1", "true")
        text = ""
        filename = "uploaded.tle"

        if "file" in request.files and request.files["file"].filename:
            f = request.files["file"]
            filename = f.filename
            text = f.read().decode("utf-8", errors="replace")
        elif request.is_json:
            payload = request.get_json(silent=True) or {}
            replace_imports = bool(payload.get("replace", False))
            filename = str(payload.get("filename") or "pasted.tle")
            raw_data = payload.get("content")
            if isinstance(raw_data, (list, dict)):
                text = json.dumps(raw_data)
                if not filename.lower().endswith(".json"):
                    filename += ".json"
            else:
                text = str(raw_data or "")
        else:
            text = request.form.get("content", "")
            filename = str(request.form.get("filename") or "pasted.tle")

        if not text.strip():
            return jsonify({"error": "No TLE, OMM JSON, or CSV payload provided."}), 400

        try:
            res = repo.import_text(text, filename, replace_imports=replace_imports)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 400

        pkt = engine.compute_frame()
        socketio.emit("catalog_updated", res)
        socketio.emit("telemetry_bin", pkt)
        return jsonify(res)

    @api.route("/catalog/imports/clear", methods=["POST"])
    def catalog_clear_imports():
        res = repo.clear_imports()
        pkt = engine.compute_frame()
        socketio.emit("catalog_updated", res)
        socketio.emit("telemetry_bin", pkt)
        return jsonify(res)

    @api.route("/sources/sync", methods=["POST"])
    def sync_sources():
        if repo.is_syncing():
            return jsonify({"status": "already_syncing"}), 202

        def _bg():
            res = repo.sync(force=True)
            pkt = engine.compute_frame()
            socketio.emit("catalog_updated", res)
            socketio.emit("telemetry_bin", pkt)

        socketio.start_background_task(_bg)
        return jsonify({"status": "started"}), 202

    @api.route("/observer", methods=["GET", "POST"])
    def observer_endpoint():
        if request.method == "GET":
            return jsonify(engine.get_observer().to_dict())
        payload = request.get_json(silent=True) or {}
        cur = engine.get_observer()
        try:
            lat = float(payload.get("lat", cur.lat))
            lon = float(payload.get("lon", cur.lon))
            elev_m = float(payload.get("elev_m", cur.elev_m))
            min_el = float(payload.get("min_el", cur.min_el))
            carrier_mhz = float(payload.get("carrier_mhz", cur.carrier_mhz))
        except (TypeError, ValueError):
            return jsonify({"error": "All observer fields must be numeric."}), 400

        if not all(math.isfinite(v) for v in (lat, lon, elev_m, min_el, carrier_mhz)):
            return jsonify({"error": "Observer values must be finite numbers."}), 400
        if not (-90.0 <= lat <= 90.0):
            return jsonify({"error": "Latitude must be between -90 and 90."}), 400
        if not (-180.0 <= lon <= 180.0):
            return jsonify({"error": "Longitude must be between -180 and 180."}), 400
        if not (-500.0 <= elev_m <= 9000.0):
            return jsonify({"error": "Elevation must be between -500 and 9000 m."}), 400
        if not (0.0 <= min_el <= 89.0):
            return jsonify({"error": "Minimum elevation must be between 0 and 89 deg."}), 400
        if not (10.0 <= carrier_mhz <= 100000.0):
            return jsonify({"error": "Carrier frequency must be between 10 and 100000 MHz."}), 400

        updated = engine.update_observer(lat, lon, elev_m, min_el, carrier_mhz)
        pkt = engine.compute_frame()
        socketio.emit("telemetry_bin", pkt)
        return jsonify({"status": "updated", "observer": updated.to_dict()})

    @api.route("/satellites")
    def list_satellites():
        snap = repo.snapshot()
        _pkt, mat, mat_ver = engine.latest()
        if mat is None or mat_ver != snap.version:
            return jsonify({"count": 0, "assets": []})
        q = request.args.get("q", "").strip().lower()
        vis_only = request.args.get("visible_only", "").lower() in ("1", "true")
        real_only = request.args.get("real_only", "").lower() in ("1", "true")
        grp = request.args.get("grp", "").strip().upper()
        try:
            offset = max(0, int(request.args.get("offset", "0")))
            limit = min(5000, max(1, int(request.args.get("limit", "250"))))
        except ValueError:
            return jsonify({"error": "offset/limit must be integers."}), 400

        out = []
        matched = 0
        for i, rec in enumerate(snap.records):
            flags = int(mat[i, 10])
            vis = bool(flags & 1)
            if vis_only and not vis:
                continue
            if real_only and rec.prov == PROV_SIM:
                continue
            if grp and rec.grp != grp:
                continue
            if q and q not in rec.name.lower() and q not in str(rec.satnum):
                continue
            if matched >= offset and len(out) < limit:
                out.append(
                    {
                        "id": rec.satnum,
                        "name": rec.name,
                        "grp": rec.grp,
                        "reg": rec.reg,
                        "src": rec.src,
                        "prov": PROV_LABELS[rec.prov],
                        "lat": round(float(mat[i, 0]), 4),
                        "lon": round(float(mat[i, 1]), 4),
                        "alt": round(float(mat[i, 2]), 1),
                        "vel": round(float(mat[i, 3]), 3),
                        "az": round(float(mat[i, 4]), 2),
                        "el": round(float(mat[i, 5]), 2),
                        "rng": round(float(mat[i, 6]), 1),
                        "rr": round(float(mat[i, 7]), 3),
                        "dop": round(float(mat[i, 8]), 3),
                        "sig": round(float(mat[i, 9]), 2),
                        "sun": bool(flags & 2),
                        "vis": vis,
                    }
                )
            matched += 1
        return jsonify({"version": snap.version, "total_matched": matched, "assets": out})

    @api.route("/satellites/<int:satnum>/orbit")
    def satellite_orbit(satnum: int):
        track = engine.compute_orbit_track(satnum)
        if track is None:
            return jsonify({"error": "Satellite not found."}), 404
        return jsonify(track)

    @api.route("/satellites/<int:satnum>/passes")
    def satellite_passes(satnum: int):
        try:
            hours = min(72, max(1, int(request.args.get("hours", "24"))))
        except ValueError:
            return jsonify({"error": "hours must be an integer."}), 400
        data = engine.compute_passes(satnum, hours=hours)
        if data is None:
            return jsonify({"error": "Satellite not found."}), 404
        return jsonify(data)

    @api.route("/export.csv")
    def export_csv():
        snap = repo.snapshot()
        _pkt, mat, mat_ver = engine.latest()
        include_sim = request.args.get("real_only", "").lower() not in ("1", "true")

        def generate():
            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(
                [
                    "id", "name", "grp", "reg", "src", "prov", "cospar", "yr",
                    "lat", "lon", "alt_km", "vel_km_s", "az_deg", "el_deg",
                    "rng_km", "rr_km_s", "dop_khz", "sig_dbm", "sunlit", "vis",
                    "inc_deg", "ecc", "period_min", "perigee_km", "apogee_km",
                ]
            )
            yield buf.getvalue()
            buf.seek(0)
            buf.truncate(0)

            ready = mat is not None and mat_ver == snap.version
            for i, r in enumerate(snap.records):
                if not include_sim and r.prov == PROV_SIM:
                    continue
                if ready:
                    flags = int(mat[i, 10])
                    writer.writerow(
                        [
                            r.satnum, r.name, r.grp, r.reg, r.src, PROV_LABELS[r.prov],
                            r.cospar, r.launch_year,
                            f"{mat[i, 0]:.4f}", f"{mat[i, 1]:.4f}", f"{mat[i, 2]:.1f}",
                            f"{mat[i, 3]:.3f}", f"{mat[i, 4]:.2f}", f"{mat[i, 5]:.2f}",
                            f"{mat[i, 6]:.1f}", f"{mat[i, 7]:.3f}", f"{mat[i, 8]:.3f}",
                            f"{mat[i, 9]:.2f}", int(bool(flags & 2)), int(bool(flags & 1)),
                            r.inc_deg, r.ecc, r.period_min, r.perigee_km, r.apogee_km,
                        ]
                    )
                else:
                    writer.writerow(
                        [
                            r.satnum, r.name, r.grp, r.reg, r.src, PROV_LABELS[r.prov],
                            r.cospar, r.launch_year, "", "", "", "", "", "", "", "",
                            "", "", "", "", r.inc_deg, r.ecc, r.period_min,
                            r.perigee_km, r.apogee_km,
                        ]
                    )
                if (i & 511) == 511:
                    yield buf.getvalue()
                    buf.seek(0)
                    buf.truncate(0)
            tail = buf.getvalue()
            if tail:
                yield tail

        return Response(
            generate(),
            mimetype="text/csv",
            headers={"Content-Disposition": 'attachment; filename="orbital_catalog_21k.csv"'},
        )

    app.register_blueprint(api)

    @socketio.on("connect")
    def on_connect():
        broadcaster.connected()
        pkt, _mat, _ver = engine.latest()
        if pkt is not None:
            socketio.emit("telemetry_bin", pkt, to=request.sid)

    @socketio.on("disconnect")
    def on_disconnect():
        broadcaster.disconnected()

    if start_worker:
        broadcaster.start()

    return app


app = create_app(start_worker=True)

if __name__ == "__main__":
    cfg: AppConfig = app.extensions["config"]
    logger.info("Serving 21K Orbital Sphere Console at http://%s:%d", cfg.host, cfg.port)
    socketio.run(
        app,
        host=cfg.host,
        port=cfg.port,
        debug=False,
        allow_unsafe_werkzeug=True,
    )

