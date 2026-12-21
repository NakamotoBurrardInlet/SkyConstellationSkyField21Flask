(() => {
  "use strict";

  // =========================================================================
  // 1. Styles & Complete Self-Injected UI (Strictly 2-File Project)
  // =========================================================================
  const CSS = `
    :root {
      --bg: #030308;
      --panel: rgba(7, 8, 19, 0.95);
      --surface: rgba(18, 22, 44, 0.74);
      --border: rgba(0, 229, 255, 0.24);
      --cyan: #00e5ff;
      --lime: #00ff88;
      --pink: #ff006e;
      --orange: #ff9500;
      --gold: #ffd000;
      --violet: #a855f7;
      --purple: #1f0a3c;
      --text: #e6f1ff;
      --muted: #849bb8;
      --font: "JetBrains Mono", "Fira Code", "Consolas", monospace;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; height: 100vh; width: 100vw; overflow: hidden;
      background: var(--bg); color: var(--text); font-family: var(--font); font-size: 12px;
      touch-action: none;
    }
    #topbar {
      height: 50px; display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 0 12px;
      background: linear-gradient(90deg, #060414, #0c0b24 55%, var(--purple));
      border-bottom: 1px solid var(--border); position: relative; z-index: 20;
    }
    .brand { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .brand h1 { margin: 0; font-size: 0.85rem; letter-spacing: 1.2px; color: var(--cyan); white-space: nowrap; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--orange); box-shadow: 0 0 8px var(--orange); flex-shrink: 0; }
    .dot.live { background: var(--lime); box-shadow: 0 0 10px var(--lime); }
    .dot.off { background: var(--pink); box-shadow: 0 0 10px var(--pink); }
    .badge { font-size: 0.58rem; padding: 2px 5px; border: 1px solid var(--border); border-radius: 3px; color: var(--muted); white-space: nowrap; }
    .mode-switch { display: flex; background: rgba(0,0,0,0.45); border: 1px solid var(--border); border-radius: 4px; overflow: hidden; flex-shrink: 0; }
    .mode-btn {
      border: none; background: transparent; color: var(--muted); font-family: var(--font);
      font-size: 0.63rem; padding: 5px 8px; cursor: pointer; letter-spacing: 0.4px;
    }
    .mode-btn.active { background: rgba(0,229,255,0.2); color: var(--cyan); }
    .top-stats { display: flex; gap: 11px; flex-shrink: 0; }
    .stat span { display: block; font-size: 0.53rem; color: var(--muted); }
    .stat strong { font-size: 0.74rem; color: var(--text); }
    .top-actions { display: flex; gap: 5px; flex-shrink: 0; }
    .action-btn {
      background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.16);
      color: var(--text); font-family: var(--font); font-size: 0.62rem;
      padding: 5px 8px; border-radius: 3px; cursor: pointer; text-decoration: none; transition: 0.15s; white-space: nowrap;
    }
    .action-btn:hover { border-color: var(--cyan); color: var(--cyan); }
    .action-btn.active { background: rgba(0,255,136,0.18); border-color: var(--lime); color: var(--lime); }
    .action-btn.accent { border-color: var(--cyan); color: var(--cyan); background: rgba(0,229,255,0.1); }
    .action-btn.pink { border-color: var(--pink); color: var(--pink); background: rgba(255,0,110,0.1); }

    #workspace { display: flex; height: calc(100vh - 50px); width: 100vw; }
    #viewport-wrap {
      flex: 1; position: relative; min-width: 0; overflow: hidden;
      background: radial-gradient(circle at 48% 48%, #100c2d 0%, #030308 72%);
    }
    #viewport { width: 100%; height: 100%; cursor: grab; user-select: none; }
    #viewport:active { cursor: grabbing; }
    #hud-station {
      position: absolute; top: 10px; left: 12px; padding: 5px 10px;
      background: rgba(5,6,16,0.82); border: 1px solid rgba(0,255,136,0.3);
      border-radius: 4px; font-size: 0.63rem; color: var(--lime); pointer-events: none;
    }
    #hud-perf {
      position: absolute; top: 10px; right: 12px; padding: 5px 9px;
      background: rgba(5,6,16,0.8); border: 1px solid rgba(0,229,255,0.22);
      border-radius: 4px; font-size: 0.6rem; color: var(--cyan); pointer-events: none;
    }
    #hud-hint {
      position: absolute; top: 38px; left: 12px; font-size: 0.58rem; color: var(--muted);
      background: rgba(5,6,16,0.62); padding: 3px 8px; border-radius: 3px; pointer-events: none;
    }
    #hud-legend {
      position: absolute; bottom: 12px; left: 12px; display: flex; flex-wrap: wrap; gap: 9px;
      padding: 6px 10px; background: rgba(5,6,16,0.84); border: 1px solid rgba(0,229,255,0.2);
      border-radius: 4px; font-size: 0.61rem; pointer-events: none;
    }
    .swatch { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; }
    .c-cyan { background: var(--cyan); }
    .c-gold { background: var(--gold); }
    .c-orange { background: var(--orange); }
    .c-pink { background: var(--pink); }
    .c-lime { background: var(--lime); }
    .c-violet { background: var(--violet); }
    .c-dim { background: #4a6380; }

    /* Interactive 360-degree Gimbal-Free D-Pad */
    #dpad {
      position: absolute; bottom: 48px; left: 12px; z-index: 15;
      display: grid; grid-template-columns: repeat(3, 30px); grid-template-rows: repeat(3, 30px);
      gap: 4px; padding: 6px;
      background: rgba(6,7,18,0.85); border: 1px solid rgba(0,229,255,0.28); border-radius: 6px;
      box-shadow: 0 0 18px rgba(0,229,255,0.12);
    }
    .pad-btn {
      background: rgba(0,229,255,0.08); border: 1px solid rgba(0,229,255,0.3);
      color: var(--cyan); font-family: var(--font); font-size: 0.78rem; font-weight: 700;
      border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; user-select: none;
    }
    .pad-btn:hover { background: rgba(0,229,255,0.25); color: #fff; }
    .pad-btn:active { background: var(--cyan); color: #000; }
    .pad-btn.lime { color: var(--lime); border-color: rgba(0,255,136,0.35); background: rgba(0,255,136,0.08); }
    .pad-btn.pink { color: var(--pink); border-color: rgba(255,0,110,0.35); background: rgba(255,0,110,0.08); }

    #tooltip {
      position: fixed; z-index: 200; min-width: 262px; padding: 10px 12px;
      background: rgba(5,6,16,0.97); border: 1px solid var(--pink); border-radius: 4px;
      box-shadow: 0 0 22px rgba(255,0,110,0.34); pointer-events: none; font-size: 0.67rem; line-height: 1.45;
    }
    .tt-head {
      font-weight: 700; color: var(--pink); border-bottom: 1px solid rgba(255,0,110,0.3);
      margin-bottom: 4px; padding-bottom: 3px; display: flex; justify-content: space-between; gap: 8px;
    }
    .tt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 10px; }

    #sidebar {
      width: 458px; min-width: 340px; display: flex; flex-direction: column;
      background: var(--panel); border-left: 1px solid var(--border); z-index: 15;
    }
    .controls-panel {
      padding: 9px 11px 8px; border-bottom: 1px dashed rgba(0,229,255,0.24);
      background: rgba(14,15,36,0.7);
    }
    .search-row { display: flex; gap: 5px; }
    #search-input, #sort-select, #jump-input {
      background: rgba(0,0,0,0.6); border: 1px solid rgba(0,229,255,0.26); color: var(--text);
      font-family: var(--font); font-size: 0.7rem; padding: 5px 7px; border-radius: 3px; outline: none;
    }
    #search-input { flex: 1; }
    #search-input:focus, #sort-select:focus, #jump-input:focus { border-color: var(--cyan); }
    .filter-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 7px; }
    .chip {
      background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.12);
      color: var(--muted); font-family: var(--font); font-size: 0.57rem; padding: 2px 6px; border-radius: 3px; cursor: pointer;
    }
    .chip:hover { color: var(--text); border-color: var(--cyan); }
    .chip.active { background: rgba(0,229,255,0.18); color: var(--cyan); border-color: var(--cyan); }
    .chip.sim-chip.active { background: rgba(168,85,247,0.22); color: #d8b4fe; border-color: var(--violet); }
    .source-strip { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; max-height: 44px; overflow-y: auto; }
    .src-pill { font-size: 0.53rem; padding: 1px 4px; border-radius: 2px; border: 1px solid rgba(255,255,255,0.13); color: var(--muted); }
    .src-pill.LIVE, .src-pill.IMPORTED { color: var(--lime); border-color: rgba(0,255,136,0.45); }
    .src-pill.CACHED, .src-pill.STALE { color: var(--gold); border-color: rgba(255,208,0,0.4); }
    .src-pill.SIM_BACKFILL { color: #d8b4fe; border-color: rgba(168,85,247,0.48); }
    .src-pill.FALLBACK { color: var(--orange); border-color: rgba(255,149,0,0.45); }
    .src-pill.ERR { color: var(--pink); border-color: rgba(255,0,110,0.45); }

    .list-meta { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 6px; font-size: 0.6rem; color: var(--muted); }
    .jump-wrap { display: flex; align-items: center; gap: 4px; }
    #jump-input { width: 66px; padding: 2px 5px; font-size: 0.6rem; }

    #virtual-scroll { flex: 1; overflow-y: auto; overflow-x: hidden; position: relative; padding: 0 7px; touch-action: pan-y; }
    #virtual-spacer { position: relative; width: 100%; }
    #virtual-content { position: absolute; left: 0; right: 0; top: 0; }
    .sat-row {
      height: 98px; padding: 7px 9px; margin-bottom: 6px; background: var(--surface);
      border: 1px solid rgba(255,255,255,0.06); border-left: 3px solid var(--cyan);
      border-radius: 3px; cursor: pointer; overflow: hidden; transition: background 0.1s, border-color 0.1s;
    }
    .sat-row:hover { background: rgba(0,229,255,0.1); border-color: var(--cyan); }
    .sat-row.selected { background: rgba(255,0,110,0.14); border-color: var(--pink); border-left-color: var(--pink); }
    .sat-row.vis { border-left-color: var(--lime); }
    .sat-row.grp-STATION { border-left-color: var(--pink); }
    .sat-row.grp-GNSS, .sat-row.reg-MEO { border-left-color: var(--gold); }
    .sat-row.reg-GEO, .sat-row.reg-HEO { border-left-color: var(--orange); }
    .sat-row.grp-DEBRIS { border-left-color: #ff4d4d; }
    .sat-row.grp-SIM_SHELL { border-left-color: var(--violet); }
    .sat-row-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px; gap: 5px; }
    .sat-title { font-weight: 700; font-size: 0.74rem; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sat-tags { display: flex; gap: 3px; flex-shrink: 0; }
    .tag { font-size: 0.54rem; padding: 1px 4px; border-radius: 2px; background: rgba(0,229,255,0.12); color: var(--cyan); }
    .tag.vis-tag { background: rgba(0,255,136,0.18); color: var(--lime); }
    .tag.sim-tag { background: rgba(168,85,247,0.24); color: #e9d5ff; }
    .tag.imp-tag { background: rgba(255,208,0,0.2); color: var(--gold); }
    .tag.shad-tag { background: rgba(120,120,180,0.2); color: #cbd5e1; }
    .sat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px 6px; font-size: 0.61rem; color: var(--muted); }
    .sat-foot {
      margin-top: 3px; display: flex; justify-content: space-between; font-size: 0.55rem;
      color: var(--muted); border-top: 1px dotted rgba(255,255,255,0.08); padding-top: 2px;
    }
    .cyan { color: var(--cyan); }
    .lime { color: var(--lime); }
    .pink { color: var(--pink); }
    .orange { color: var(--orange); }
    .gold { color: var(--gold); }
    .violet { color: #d8b4fe; }

    #inspector {
      max-height: 290px; overflow-y: auto; border-top: 2px solid var(--pink);
      background: rgba(11,7,24,0.98); padding: 9px 11px;
    }
    .inspector-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 6px; }
    .inspector-head h2 { margin: 0; font-size: 0.82rem; color: var(--pink); }
    .insp-sub { font-size: 0.58rem; color: var(--muted); }
    .insp-btns { display: flex; gap: 4px; flex-shrink: 0; }
    .mini-btn {
      background: rgba(255,255,255,0.06); border: 1px solid var(--border); color: var(--cyan);
      font-family: var(--font); font-size: 0.57rem; padding: 3px 6px; border-radius: 2px; cursor: pointer;
    }
    .mini-btn.close { color: var(--pink); border-color: rgba(255,0,110,0.4); }
    .inspector-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 8px; font-size: 0.62rem; }
    .inspector-grid div span { display: block; color: var(--muted); font-size: 0.53rem; }
    #pass-results { margin-top: 7px; padding-top: 6px; border-top: 1px dashed rgba(255,0,110,0.35); font-size: 0.6rem; }
    .pass-item { display: flex; justify-content: space-between; padding: 2px 0; border-bottom: 1px dotted rgba(255,255,255,0.06); }

    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.78);
      display: flex; align-items: center; justify-content: center; z-index: 300;
    }
    .modal-backdrop[hidden] { display: none; }
    .modal-card {
      width: 400px; max-width: 94vw; background: #0a0b1d; border: 1px solid var(--cyan); border-radius: 5px;
      padding: 14px; box-shadow: 0 0 32px rgba(0,229,255,0.28);
    }
    .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .modal-head h3 { margin: 0; font-size: 0.84rem; color: var(--cyan); }
    .modal-card label { display: block; margin-bottom: 7px; font-size: 0.63rem; color: var(--muted); }
    .modal-card input[type="number"], .modal-card input[type="file"], .modal-card textarea {
      width: 100%; margin-top: 3px; padding: 6px 8px; background: rgba(0,0,0,0.62);
      border: 1px solid var(--border); color: var(--text); font-family: var(--font); border-radius: 3px; font-size: 0.66rem;
    }
    .modal-card textarea { min-height: 110px; resize: vertical; }
    .dropzone {
      border: 1px dashed rgba(0,229,255,0.45); background: rgba(0,229,255,0.04);
      border-radius: 4px; padding: 10px; text-align: center; font-size: 0.63rem; color: var(--cyan); margin-bottom: 8px;
    }
    .dropzone.drag { background: rgba(0,255,136,0.14); border-color: var(--lime); color: var(--lime); }
    .modal-msg { font-size: 0.62rem; min-height: 16px; margin-top: 4px; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
    .check-row { display: flex; align-items: center; gap: 6px; font-size: 0.62rem; color: var(--text); margin-bottom: 6px; }

    #toast {
      position: fixed; bottom: 16px; right: 472px; z-index: 250; padding: 7px 12px;
      background: rgba(8,10,24,0.96); border: 1px solid var(--lime); border-radius: 4px;
      color: var(--lime); font-size: 0.64rem; box-shadow: 0 0 18px rgba(0,255,136,0.22);
    }

    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: rgba(0,0,0,0.3); }
    ::-webkit-scrollbar-thumb { background: rgba(0,229,255,0.36); border-radius: 3px; }
    ::-webkit-scrollbar-thumb:hover { background: var(--cyan); }
  `;
  const styleEl = document.createElement("style");
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  const bd = document.body.dataset;
  let observer = {
    lat: parseFloat(bd.obsLat) || 49.262,
    lon: parseFloat(bd.obsLon) || -123.0693,
    elev_m: parseFloat(bd.obsElev) || 42,
    min_el: parseFloat(bd.obsMinEl) || 0,
    carrier_mhz: parseFloat(bd.obsFreq) || 1575.42,
  };

  document.body.innerHTML = `
    <header id="topbar">
      <div class="brand">
        <span class="dot" id="conn-dot"></span>
        <h1>21K ORBITAL SPHERE</h1>
        <span class="badge" id="conn-label">INIT</span>
      </div>
      <div class="mode-switch" role="tablist">
        <button class="mode-btn active" data-mode="globe">GLOBE</button>
        <button class="mode-btn" data-mode="dome">SKY DOME</button>
      </div>
      <div class="top-stats">
        <div class="stat"><span>UTC</span><strong id="utc-clock">--:--:--</strong></div>
        <div class="stat"><span>CATALOG</span><strong id="stat-total">0</strong></div>
        <div class="stat"><span>REAL / SIM</span><strong id="stat-split">0 / 0</strong></div>
        <div class="stat"><span>PLOTTED</span><strong class="cyan" id="stat-plotted">0</strong></div>
        <div class="stat"><span>VISIBLE</span><strong class="lime" id="stat-visible">0</strong></div>
      </div>
      <div class="top-actions">
        <button class="action-btn active" id="btn-prov-toggle" title="Toggle synthetic 21K orbital shell backfill">21K FULL</button>
        <button class="action-btn pink" id="btn-import">IMPORT</button>
        <button class="action-btn" id="btn-autorotate">SPIN</button>
        <button class="action-btn" id="btn-pause">PAUSE</button>
        <button class="action-btn" id="btn-sync">SYNC</button>
        <a class="action-btn" id="btn-csv" href="/api/v1/export.csv" download>CSV</a>
        <button class="action-btn accent" id="btn-settings">STATION</button>
      </div>
    </header>

    <main id="workspace">
      <section id="viewport-wrap">
        <div id="viewport"></div>
        <div id="hud-station">
          STATION: <span id="station-readout">${observer.lat.toFixed(4)}°, ${observer.lon.toFixed(4)}°</span>
          | MASK: <span id="minel-readout">${observer.min_el}°</span>
          | <span id="freq-readout">${observer.carrier_mhz} MHz</span>
        </div>
        <div id="hud-perf">-- FPS | -- ms calc | -- KB bin</div>
        <div id="hud-hint">360° Drag (Up/Down/Over Poles/Left/Right) · Wheel/Pinch Zoom · WASD / Arrows · Click Sat</div>

        <div id="dpad" aria-label="Sphere Rotation Controls">
          <button class="pad-btn lime" id="pad-zoom-in" title="Zoom In (+)">+</button>
          <button class="pad-btn" data-rot="up" title="Rotate Up (W / ArrowUp)">▲</button>
          <button class="pad-btn lime" id="pad-zoom-out" title="Zoom Out (-)">−</button>
          <button class="pad-btn" data-rot="left" title="Rotate Left (A / ArrowLeft)">◄</button>
          <button class="pad-btn pink" id="pad-reset" title="Reset View (R)">⌖</button>
          <button class="pad-btn" data-rot="right" title="Rotate Right (D / ArrowRight)">►</button>
          <span></span>
          <button class="pad-btn" data-rot="down" title="Rotate Down (S / ArrowDown)">▼</button>
          <span></span>
        </div>

        <div id="hud-legend">
          <div><i class="swatch c-cyan"></i>LEO</div>
          <div><i class="swatch c-gold"></i>MEO/GNSS</div>
          <div><i class="swatch c-orange"></i>GEO/HEO</div>
          <div><i class="swatch c-pink"></i>STATION/LOCK</div>
          <div><i class="swatch c-lime"></i>VISIBLE/LINK</div>
          <div><i class="swatch c-dim"></i>DEBRIS</div>
          <div><i class="swatch c-violet"></i>SIM SHELL</div>
        </div>
        <div id="tooltip" hidden></div>
      </section>

      <aside id="sidebar">
        <div class="controls-panel">
          <div class="search-row">
            <input type="text" id="search-input" placeholder="Search name, NORAD ID, COSPAR, src..." autocomplete="off" />
            <select id="sort-select" title="Sort satellites">
              <option value="el">Sort: Elevation</option>
              <option value="rng">Sort: Range km</option>
              <option value="vel">Sort: Velocity</option>
              <option value="alt">Sort: Altitude</option>
              <option value="sig">Sort: Signal dBm</option>
              <option value="id">Sort: NORAD ID</option>
              <option value="name">Sort: Name</option>
            </select>
          </div>
          <div class="filter-chips" id="filter-chips">
            <button class="chip active" data-filter="ALL">ALL</button>
            <button class="chip" data-filter="REAL">REAL</button>
            <button class="chip" data-filter="IMPORTED">IMPORTED</button>
            <button class="chip" data-filter="VISIBLE">VISIBLE</button>
            <button class="chip" data-filter="STATION">STATION</button>
            <button class="chip" data-filter="STARLINK">STARLINK</button>
            <button class="chip" data-filter="ONEWEB">ONEWEB</button>
            <button class="chip" data-filter="KUIPER">KUIPER</button>
            <button class="chip" data-filter="GNSS">GNSS</button>
            <button class="chip" data-filter="WEATHER">WEATHER</button>
            <button class="chip" data-filter="DEBRIS">DEBRIS</button>
            <button class="chip" data-filter="AMSAT">AMSAT</button>
            <button class="chip sim-chip" data-filter="SIM">SIM</button>
            <button class="chip" data-filter="LEO">LEO</button>
            <button class="chip" data-filter="MEO">MEO</button>
            <button class="chip" data-filter="GEO">GEO</button>
            <button class="chip" data-filter="HEO">HEO</button>
          </div>
          <div class="source-strip" id="source-strip"></div>
          <div class="list-meta">
            <span>Showing <strong id="filtered-count">0</strong> objects</span>
            <span class="jump-wrap">
              Row: <input type="number" id="jump-input" min="1" placeholder="#1.." title="Jump to catalog row number" />
              <button class="mini-btn" id="btn-jump">GO</button>
            </span>
          </div>
        </div>

        <div id="virtual-scroll">
          <div id="virtual-spacer">
            <div id="virtual-content"></div>
          </div>
        </div>

        <section id="inspector" hidden>
          <div class="inspector-head">
            <div>
              <h2 id="insp-name">--</h2>
              <div class="insp-sub" id="insp-sub">--</div>
            </div>
            <div class="insp-btns">
              <button class="mini-btn" id="btn-focus">FOCUS</button>
              <button class="mini-btn" id="btn-passes">24H PASSES</button>
              <button class="mini-btn close" id="btn-close-insp">✕</button>
            </div>
          </div>
          <div class="inspector-grid" id="insp-grid"></div>
          <div id="pass-results" hidden></div>
        </section>
      </aside>
    </main>

    <!-- Import Catalog Modal -->
    <div id="import-modal" class="modal-backdrop" hidden>
      <div class="modal-card">
        <div class="modal-head">
          <h3>Import Orbital Catalog (TLE / OMM JSON / CSV)</h3>
          <button class="mini-btn close" id="btn-close-import">✕</button>
        </div>
        <div class="dropzone" id="import-dropzone">
          Drop .tle, .txt, .json (OMM), or .csv file here — or select below
        </div>
        <label>Upload File (up to 32 MB)
          <input type="file" id="import-file" accept=".tle,.txt,.json,.csv" />
        </label>
        <label>Or Paste Raw TLE / OMM JSON / CSV
          <textarea id="import-paste" placeholder="ISS (ZARYA)&#10;1 25544U ...&#10;2 25544 ..."></textarea>
        </label>
        <label class="check-row">
          <input type="checkbox" id="import-replace" />
          Replace previously imported custom files
        </label>
        <div class="modal-msg" id="import-msg"></div>
        <div class="modal-actions">
          <button type="button" class="action-btn pink" id="btn-clear-imports">CLEAR IMPORTS</button>
          <button type="button" class="action-btn accent" id="btn-submit-import">IMPORT INTO SPHERE</button>
        </div>
      </div>
    </div>

    <!-- Station Modal -->
    <div id="settings-modal" class="modal-backdrop" hidden>
      <div class="modal-card">
        <div class="modal-head">
          <h3>Ground Station &amp; RF Link Budget</h3>
          <button class="mini-btn close" id="btn-close-modal">✕</button>
        </div>
        <form id="observer-form">
          <label>Latitude (°N)
            <input type="number" step="0.0001" min="-90" max="90" id="inp-lat" value="${observer.lat}" required />
          </label>
          <label>Longitude (°E / negative West)
            <input type="number" step="0.0001" min="-180" max="180" id="inp-lon" value="${observer.lon}" required />
          </label>
          <label>Elevation (meters)
            <input type="number" step="1" min="-500" max="9000" id="inp-elev" value="${observer.elev_m}" required />
          </label>
          <label>Min Elevation Mask (°)
            <input type="number" step="0.5" min="0" max="89" id="inp-minel" value="${observer.min_el}" required />
          </label>
          <label>Carrier Frequency (MHz)
            <input type="number" step="0.01" min="10" max="100000" id="inp-freq" value="${observer.carrier_mhz}" required />
          </label>
          <div class="modal-msg pink" id="modal-err"></div>
          <div class="modal-actions">
            <button type="button" class="action-btn" id="btn-preset-ev">East Van</button>
            <button type="button" class="action-btn" id="btn-preset-van">Downtown Van</button>
            <button type="submit" class="action-btn accent">APPLY</button>
          </div>
        </form>
      </div>
    </div>
    <div id="toast" hidden></div>
  `;

  // =========================================================================
  // 2. Columnar State Store (Zero-Allocation Typed Arrays for 21K+ Objects)
  // =========================================================================
  const EARTH_R = 100;
  const DOME_R = 148;
  const MAX_RENDER_SATS = 32000;
  const ROW_STRIDE = 104;
  const STRIDE = 11; // [lat, lon, alt, vel, az, el, rng, rr, dop, sig, flags]
  const PROV_LABELS = ["REAL", "IMPORTED", "SIM"];
  const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

  const X_AXIS = new THREE.Vector3(1, 0, 0);
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const Z_AXIS = new THREE.Vector3(0, 0, 1);

  let catalog = {
    version: 0,
    count: 0,
    ids: new Int32Array(0),
    names: [],
    namesLower: [],
    srcs: [],
    grps: [],
    regs: [],
    provs: new Uint8Array(0),
    cospars: [],
    cosparsLower: [],
    yrs: [],
    incs: new Float32Array(0),
    eccs: new Float32Array(0),
    pers: new Float32Array(0),
    pgs: new Float32Array(0),
    apos: new Float32Array(0),
    idToIdx: new Map(),
  };
  let telemBuf = new Float32Array(0);
  let filteredIndices = new Int32Array(0);
  let plottedMap = new Int32Array(MAX_RENDER_SATS);
  let plottedCount = 0;

  let viewMode = "globe";
  let showSimShells = true;
  let paused = false;
  let autoSpin = false;
  let activeFilter = "ALL";
  let sortBy = "el";
  let searchQuery = "";
  let selectedIdx = -1;
  let selectedId = null;
  let lastOrbitData = null;
  let metaLoading = false;

  // Perf counters
  let fpsFrames = 0;
  let fpsLastT = performance.now();
  let curFps = 0;
  let lastCalcMs = 0;
  let lastPayloadKB = 0;

  // Unrestricted 360° Quaternion State
  let camDist = 335;
  let targetCamDist = 335;
  let velYaw = 0;
  let velPitch = 0;
  let slerpGoal = null;
  let isDragging = false;
  let dragStartX = 0, dragStartY = 0, lastX = 0, lastY = 0;
  let dragMoved = false;
  let pinchStartDist = 0;
  let heldKeys = new Set();
  let heldPadDir = null;
  let hoverActive = false;
  let pointerClient = { x: 0, y: 0 };
  let lastPickT = 0;
  let hoveredIdx = -1;
  let toastTimer = null;

  const _qYaw = new THREE.Quaternion();
  const _qPitch = new THREE.Quaternion();
  const _qDelta = new THREE.Quaternion();

  const elViewport = document.getElementById("viewport");
  const elTooltip = document.getElementById("tooltip");
  const elConnDot = document.getElementById("conn-dot");
  const elConnLabel = document.getElementById("conn-label");
  const elClock = document.getElementById("utc-clock");
  const elStatTotal = document.getElementById("stat-total");
  const elStatSplit = document.getElementById("stat-split");
  const elStatPlotted = document.getElementById("stat-plotted");
  const elStatVisible = document.getElementById("stat-visible");
  const elHudPerf = document.getElementById("hud-perf");
  const elSourceStrip = document.getElementById("source-strip");
  const elFilteredCount = document.getElementById("filtered-count");
  const elScroll = document.getElementById("virtual-scroll");
  const elSpacer = document.getElementById("virtual-spacer");
  const elContent = document.getElementById("virtual-content");
  const elInspector = document.getElementById("inspector");
  const elInspName = document.getElementById("insp-name");
  const elInspSub = document.getElementById("insp-sub");
  const elInspGrid = document.getElementById("insp-grid");
  const elPassResults = document.getElementById("pass-results");
  const elToast = document.getElementById("toast");

  let scene, camera, renderer, raycaster, pointer;
  let sphereRig, globeGroup, domeGroup, satPoints, satGeom, sweepLine;
  let stationPin, orbitLines, nadirLine, rfLine, targetRing;

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg, isErr = false) {
    elToast.textContent = msg;
    elToast.style.borderColor = isErr ? "#ff006e" : "#00ff88";
    elToast.style.color = isErr ? "#ff006e" : "#00ff88";
    elToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { elToast.hidden = true; }, 3800);
  }

  function compassDir(az) {
    return COMPASS[Math.floor((az + 22.5) / 45) % 8];
  }

  // Exact Three.js SphereGeometry UV-aligned ECEF coordinates
  function geoToXYZ(latDeg, lonDeg, altKm, outArr, off) {
    const phi = latDeg * 0.017453292519943295;
    const lam = lonDeg * 0.017453292519943295;
    const r = EARTH_R + Math.log10(1 + Math.max(0, altKm) / 400) * 56;
    const cPhi = Math.cos(phi);
    outArr[off] = r * cPhi * Math.cos(lam);
    outArr[off + 1] = r * Math.sin(phi);
    outArr[off + 2] = -r * cPhi * Math.sin(lam);
  }

  function geoToVec(latDeg, lonDeg, altKm) {
    const tmp = [0, 0, 0];
    geoToXYZ(latDeg, lonDeg, altKm, tmp, 0);
    return new THREE.Vector3(tmp[0], tmp[1], tmp[2]);
  }

  function altAzToXYZ(azDeg, elDeg, r, outArr, off) {
    const az = azDeg * 0.017453292519943295;
    const el = Math.max(0, elDeg) * 0.017453292519943295;
    const cEl = Math.cos(el);
    outArr[off] = r * cEl * Math.sin(az);
    outArr[off + 1] = r * Math.sin(el);
    outArr[off + 2] = -r * cEl * Math.cos(az);
  }

  function altAzToVec(azDeg, elDeg, r = DOME_R) {
    const tmp = [0, 0, 0];
    altAzToXYZ(azDeg, elDeg, r, tmp, 0);
    return new THREE.Vector3(tmp[0], tmp[1], tmp[2]);
  }

  function quaternionFacingLatLon(lat, lon) {
    const p = geoToVec(lat, lon, 0).normalize();
    const yaw = -Math.atan2(p.x, p.z);
    const pitch = Math.asin(THREE.MathUtils.clamp(p.y, -1, 1));
    const qY = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, yaw);
    const qX = new THREE.Quaternion().setFromAxisAngle(X_AXIS, pitch);
    return qX.multiply(qY);
  }

  function applySphereRotation(dYaw, dPitch) {
    _qYaw.setFromAxisAngle(Y_AXIS, dYaw);
    _qPitch.setFromAxisAngle(X_AXIS, dPitch);
    _qDelta.multiplyQuaternions(_qYaw, _qPitch);
    sphereRig.quaternion.premultiply(_qDelta).normalize();
  }

  function resetView() {
    slerpGoal = null;
    velYaw = 0;
    velPitch = 0;
    if (viewMode === "dome") {
      slerpGoal = new THREE.Quaternion().setFromAxisAngle(X_AXIS, THREE.MathUtils.degToRad(34));
      targetCamDist = 360;
    } else {
      slerpGoal = quaternionFacingLatLon(observer.lat, observer.lon);
      targetCamDist = 335;
    }
  }

  // =========================================================================
  // 3. Three.js 360° Interactive Sphere & GPU Point Cloud (21K+ @ 60 FPS)
  // =========================================================================
  function createGraticuleTexture() {
    const c = document.createElement("canvas");
    c.width = 2048; c.height = 1024;
    const ctx = c.getContext("2d");
    const bg = ctx.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, "#120c2c");
    bg.addColorStop(0.5, "#040814");
    bg.addColorStop(1, "#120c2c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.strokeStyle = "rgba(0, 229, 255, 0.22)";
    ctx.lineWidth = 1;
    for (let lon = -180; lon <= 180; lon += 15) {
      const x = ((lon + 180) / 360) * c.width;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, c.height); ctx.stroke();
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      const y = ((90 - lat) / 180) * c.height;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke();
    }
    const drawLat = (lat, color, dash = [], lw = 2) => {
      const y = ((90 - lat) / 180) * c.height;
      ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.setLineDash(dash);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke(); ctx.restore();
    };
    drawLat(0, "rgba(0,255,136,0.68)", [], 2.5);
    drawLat(23.44, "rgba(255,208,0,0.34)", [8, 6], 1.5);
    drawLat(-23.44, "rgba(255,208,0,0.34)", [8, 6], 1.5);
    drawLat(66.56, "rgba(255,0,110,0.35)", [4, 6], 1.5);
    drawLat(-66.56, "rgba(255,0,110,0.35)", [4, 6], 1.5);

    ctx.strokeStyle = "rgba(255,149,0,0.52)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(c.width / 2, 0); ctx.lineTo(c.width / 2, c.height); ctx.stroke();

    ctx.fillStyle = "rgba(0,229,255,0.62)"; ctx.font = "bold 16px monospace";
    for (let lon = -150; lon <= 150; lon += 30) {
      ctx.fillText(`${lon}°`, ((lon + 180) / 360) * c.width + 5, c.height / 2 - 8);
    }
    ctx.fillStyle = "rgba(0,255,136,0.55)";
    for (const lat of [-60, -30, 30, 60]) {
      ctx.fillText(`${lat > 0 ? "+" : ""}${lat}°`, c.width / 2 + 8, ((90 - lat) / 180) * c.height - 5);
    }
    return new THREE.CanvasTexture(c);
  }

  function makeLabelSprite(text, color = "#00ff88") {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = color; ctx.font = "bold 36px monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 32);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true })
    );
    sp.scale.set(24, 12, 1);
    return sp;
  }

  function initThree() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(46, elViewport.clientWidth / elViewport.clientHeight, 0.5, 4500);
    camera.position.set(0, 0, camDist);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(elViewport.clientWidth, elViewport.clientHeight);
    elViewport.appendChild(renderer.domElement);

    // Background Starfield
    const starCount = 2000;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 1300 + Math.random() * 900;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: 0x99ccff, size: 1.4, transparent: true, opacity: 0.62 })
      )
    );

    // Master Gimbal-Free Rotatable Rig
    sphereRig = new THREE.Group();
    sphereRig.quaternion.copy(quaternionFacingLatLon(observer.lat, observer.lon));
    scene.add(sphereRig);

    // Globe Group
    globeGroup = new THREE.Group();
    globeGroup.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(EARTH_R, 64, 48),
        new THREE.MeshBasicMaterial({ map: createGraticuleTexture() })
      )
    );
    globeGroup.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(EARTH_R * 1.009, 24, 18),
        new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true, transparent: true, opacity: 0.045 })
      )
    );
    const eqRing = new THREE.Mesh(
      new THREE.RingGeometry(EARTH_R * 1.15, EARTH_R * 1.158, 128),
      new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide, transparent: true, opacity: 0.18 })
    );
    eqRing.rotation.x = Math.PI / 2;
    globeGroup.add(eqRing);

    const geoRing = new THREE.Mesh(
      new THREE.RingGeometry(EARTH_R + Math.log10(1 + 35786 / 400) * 56 - 0.5, EARTH_R + Math.log10(1 + 35786 / 400) * 56 + 0.5, 160),
      new THREE.MeshBasicMaterial({ color: 0xff9500, side: THREE.DoubleSide, transparent: true, opacity: 0.22 })
    );
    geoRing.rotation.x = Math.PI / 2;
    globeGroup.add(geoRing);

    const atmosMat = new THREE.ShaderMaterial({
      uniforms: { glowColor: { value: new THREE.Color(0x00e5ff) } },
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 glowColor;
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
          gl_FragColor = vec4(glowColor, clamp(intensity, 0.0, 0.6));
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    globeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.13, 48, 36), atmosMat));

    const nPole = makeLabelSprite("N+", "#00e5ff"); nPole.position.set(0, EARTH_R + 12, 0);
    const sPole = makeLabelSprite("S-", "#ff006e"); sPole.position.set(0, -(EARTH_R + 12), 0);
    globeGroup.add(nPole, sPole);

    stationPin = new THREE.Group();
    stationPin.add(
      new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 14), new THREE.MeshBasicMaterial({ color: 0x00ff88 })),
      new THREE.Mesh(
        new THREE.RingGeometry(3.2, 4.3, 32),
        new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      )
    );
    positionStationPin();
    globeGroup.add(stationPin);
    sphereRig.add(globeGroup);

    // Sky Dome Group
    domeGroup = new THREE.Group();
    domeGroup.visible = false;
    domeGroup.position.set(0, -DOME_R * 0.28, 0);
    domeGroup.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(DOME_R, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true, transparent: true, opacity: 0.12 })
      )
    );
    [0, 30, 60].forEach((elDeg) => {
      const rRing = DOME_R * Math.cos(THREE.MathUtils.degToRad(elDeg));
      const yRing = DOME_R * Math.sin(THREE.MathUtils.degToRad(elDeg));
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(rRing - 0.6, rRing + 0.6, 96),
        new THREE.MeshBasicMaterial({
          color: elDeg === 0 ? 0x00ff88 : 0x00e5ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: elDeg === 0 ? 0.65 : 0.28,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = yRing;
      domeGroup.add(ring);
    });
    const spokeMat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.28 });
    [0, 45, 90, 135].forEach((deg) => {
      domeGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([altAzToVec(deg, 0, DOME_R), altAzToVec(deg + 180, 0, DOME_R)]),
          spokeMat
        )
      );
    });
    [["N", 0], ["E", 90], ["S", 180], ["W", 270]].forEach(([txt, az]) => {
      const sp = makeLabelSprite(txt, txt === "N" ? "#ff006e" : "#00ff88");
      sp.position.copy(altAzToVec(az, 0, DOME_R + 18));
      domeGroup.add(sp);
    });
    sweepLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0, 0.5, -DOME_R)]),
      new THREE.LineBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.8 })
    );
    domeGroup.add(sweepLine);
    sphereRig.add(domeGroup);

    // GPU Point Cloud pre-allocated for 32,000 objects
    satGeom = new THREE.BufferGeometry();
    satGeom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_RENDER_SATS * 3), 3));
    satGeom.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_RENDER_SATS * 3), 3));
    satGeom.setAttribute("size", new THREE.BufferAttribute(new Float32Array(MAX_RENDER_SATS), 1));
    satGeom.setDrawRange(0, 0);

    const satMat = new THREE.ShaderMaterial({
      uniforms: { pixelRatio: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        uniform float pixelRatio;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(size * pixelRatio * (320.0 / max(1.0, -mv.z)), 2.2, 24.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = smoothstep(0.5, 0.08, d);
          gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.35), pow(core, 1.45) * 0.9);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    satPoints = new THREE.Points(satGeom, satMat);
    sphereRig.add(satPoints);

    // Selection Overlays
    orbitLines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xff006e, transparent: true, opacity: 0.92 })
    );
    nadirLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.58 })
    );
    rfLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.88 })
    );
    targetRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.4, 32),
      new THREE.MeshBasicMaterial({ color: 0xff006e, side: THREE.DoubleSide })
    );
    targetRing.visible = false;
    sphereRig.add(orbitLines, nadirLine, rfLine, targetRing);

    raycaster = new THREE.Raycaster();
    raycaster.params.Points.threshold = 4.0;
    pointer = new THREE.Vector2(-10, -10);

    bindViewportInteractions();

    new ResizeObserver(() => {
      if (!elViewport.clientWidth || !elViewport.clientHeight) return;
      camera.aspect = elViewport.clientWidth / elViewport.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(elViewport.clientWidth, elViewport.clientHeight);
    }).observe(elViewport);

    animate();
  }

  function positionStationPin() {
    if (!stationPin) return;
    const p = geoToVec(observer.lat, observer.lon, 0);
    stationPin.position.copy(p);
    stationPin.quaternion.setFromUnitVectors(Z_AXIS, p.clone().normalize());
  }

  function alignOverlaysOffset() {
    const offY = viewMode === "dome" ? -DOME_R * 0.28 : 0;
    satPoints.position.set(0, offY, 0);
    orbitLines.position.set(0, offY, 0);
    nadirLine.position.set(0, offY, 0);
    rfLine.position.set(0, offY, 0);
  }

  // =========================================================================
  // 4. Unrestricted 360° Input Controls (Mouse, Touch, Keyboard, D-Pad)
  // =========================================================================
  function bindViewportInteractions() {
    elViewport.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      isDragging = true; dragMoved = false; slerpGoal = null;
      dragStartX = lastX = e.clientX;
      dragStartY = lastY = e.clientY;
    });
    window.addEventListener("mousemove", (e) => {
      const rect = elViewport.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        pointerClient.x = e.clientX; pointerClient.y = e.clientY;
        hoverActive = true;
      } else {
        hoverActive = false; elTooltip.hidden = true;
      }
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      if (Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 4) dragMoved = true;
      const scale = 0.0055 * (camDist / 335);
      velYaw = dx * scale; velPitch = dy * scale;
      applySphereRotation(velYaw, velPitch);
    });
    window.addEventListener("mouseup", () => {
      if (isDragging && !dragMoved) {
        const hitIdx = pickSatelliteIndex();
        if (hitIdx >= 0) selectCatalogIndex(hitIdx, false);
      }
      isDragging = false;
    });

    elViewport.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        targetCamDist = THREE.MathUtils.clamp(targetCamDist + e.deltaY * 0.25, 128, 920);
      },
      { passive: false }
    );

    elViewport.addEventListener(
      "touchstart",
      (e) => {
        slerpGoal = null;
        if (e.touches.length === 1) {
          isDragging = true; dragMoved = false;
          dragStartX = lastX = e.touches[0].clientX;
          dragStartY = lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
          isDragging = false;
          pinchStartDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      },
      { passive: true }
    );
    elViewport.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length === 1 && isDragging) {
          const t = e.touches[0];
          const dx = t.clientX - lastX;
          const dy = t.clientY - lastY;
          lastX = t.clientX; lastY = t.clientY;
          if (Math.hypot(t.clientX - dragStartX, t.clientY - dragStartY) > 6) dragMoved = true;
          const scale = 0.006 * (camDist / 335);
          velYaw = dx * scale; velPitch = dy * scale;
          applySphereRotation(velYaw, velPitch);
        } else if (e.touches.length === 2 && pinchStartDist > 0) {
          const d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          targetCamDist = THREE.MathUtils.clamp(targetCamDist * (pinchStartDist / d), 128, 920);
          pinchStartDist = d;
        }
      },
      { passive: true }
    );
    elViewport.addEventListener("touchend", () => { isDragging = false; pinchStartDist = 0; });

    document.querySelectorAll("[data-rot]").forEach((btn) => {
      const start = (ev) => { ev.preventDefault(); slerpGoal = null; heldPadDir = btn.dataset.rot; };
      const stop = () => { heldPadDir = null; };
      btn.addEventListener("mousedown", start);
      btn.addEventListener("touchstart", start, { passive: false });
      window.addEventListener("mouseup", stop);
      window.addEventListener("touchend", stop);
    });
    document.getElementById("pad-zoom-in").addEventListener("click", () => {
      targetCamDist = THREE.MathUtils.clamp(targetCamDist - 45, 128, 920);
    });
    document.getElementById("pad-zoom-out").addEventListener("click", () => {
      targetCamDist = THREE.MathUtils.clamp(targetCamDist + 45, 128, 920);
    });
    document.getElementById("pad-reset").addEventListener("click", resetView);

    window.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "Escape") {
        document.getElementById("settings-modal").hidden = true;
        document.getElementById("import-modal").hidden = true;
        clearSelection();
        return;
      }
      if (e.key === "r" || e.key === "R") { resetView(); return; }
      if (e.key === " ") { e.preventDefault(); document.getElementById("btn-pause").click(); return; }
      if (e.key === "+" || e.key === "=") { targetCamDist = THREE.MathUtils.clamp(targetCamDist - 32, 128, 920); return; }
      if (e.key === "-" || e.key === "_") { targetCamDist = THREE.MathUtils.clamp(targetCamDist + 32, 128, 920); return; }
      heldKeys.add(e.key.toLowerCase());
    });
    window.addEventListener("keyup", (e) => heldKeys.delete(e.key.toLowerCase()));
  }

  // =========================================================================
  // 5. Point Cloud Update, Raycasting & Render Loop
  // =========================================================================
  function pickSatelliteIndex() {
    if (plottedCount === 0) return -1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(satPoints);
    if (!hits.length) return -1;
    const vIdx = hits[0].index;
    return vIdx < plottedCount ? plottedMap[vIdx] : -1;
  }

  function updatePointsBuffer() {
    const pos = satGeom.attributes.position.array;
    const col = satGeom.attributes.color.array;
    const siz = satGeom.attributes.size.array;
    const isDome = viewMode === "dome";

    const fLen = filteredIndices.length;
    const ready = telemBuf.length >= catalog.count * STRIDE;
    let outIdx = 0;

    if (ready) {
      for (let i = 0; i < fLen && outIdx < MAX_RENDER_SATS; i++) {
        const ci = filteredIndices[i];
        const base = ci * STRIDE;
        const flags = telemBuf[base + 10] | 0;
        if ((flags & 4) === 0) continue; // invalid SGP4
        const vis = (flags & 1) !== 0;
        if (isDome && !vis) continue;

        const v3 = outIdx * 3;
        if (isDome) {
          altAzToXYZ(telemBuf[base + 4], telemBuf[base + 5], DOME_R, pos, v3);
        } else {
          geoToXYZ(telemBuf[base], telemBuf[base + 1], telemBuf[base + 2], pos, v3);
        }

        const grp = catalog.grps[ci];
        const reg = catalog.regs[ci];
        const prov = catalog.provs[ci];
        let r = 0.0, g = 0.9, b = 1.0, s = 3.2;

        if (ci === selectedIdx) { r = 1.0; g = 0.0; b = 0.43; s = 14.0; }
        else if (grp === "STATION") { r = 1.0; g = 0.0; b = 0.43; s = 10.5; }
        else if (grp === "DEBRIS") { r = 0.56; g = 0.65; b = 0.78; s = vis ? 3.8 : 2.3; }
        else if (prov === 2) { r = 0.66; g = 0.33; b = 0.97; s = vis ? 4.2 : 2.5; }
        else if (grp === "GNSS" || reg === "MEO") { r = 1.0; g = 0.82; b = 0.0; s = vis ? 6.0 : 4.2; }
        else if (reg === "GEO" || reg === "HEO") { r = 1.0; g = 0.58; b = 0.0; s = vis ? 5.6 : 4.0; }
        else if (vis) { r = 0.0; g = 1.0; b = 0.53; s = 5.4; }

        col[v3] = r; col[v3 + 1] = g; col[v3 + 2] = b;
        siz[outIdx] = s;
        plottedMap[outIdx] = ci;
        outIdx++;
      }
    }

    plottedCount = outIdx;
    satGeom.setDrawRange(0, outIdx);
    satGeom.attributes.position.needsUpdate = true;
    satGeom.attributes.color.needsUpdate = true;
    satGeom.attributes.size.needsUpdate = true;
    elStatPlotted.textContent = outIdx.toLocaleString();

    updateSelectionOverlays();
  }

  function updateSelectionOverlays() {
    if (selectedIdx < 0 || selectedIdx >= catalog.count || telemBuf.length < catalog.count * STRIDE) {
      targetRing.visible = false;
      nadirLine.geometry.setFromPoints([]);
      rfLine.geometry.setFromPoints([]);
      orbitLines.geometry.setFromPoints([]);
      return;
    }
    const base = selectedIdx * STRIDE;
    const vis = ((telemBuf[base + 10] | 0) & 1) !== 0;
    if (viewMode === "dome" && !vis) {
      targetRing.visible = false;
      nadirLine.geometry.setFromPoints([]);
      rfLine.geometry.setFromPoints([]);
      orbitLines.geometry.setFromPoints([]);
      return;
    }

    const offY = viewMode === "dome" ? -DOME_R * 0.28 : 0;
    const lat = telemBuf[base], lon = telemBuf[base + 1], alt = telemBuf[base + 2];
    const az = telemBuf[base + 4], el = telemBuf[base + 5];
    const pos = viewMode === "dome" ? altAzToVec(az, el, DOME_R) : geoToVec(lat, lon, alt);

    targetRing.position.set(pos.x, pos.y + offY, pos.z);
    targetRing.visible = true;

    if (viewMode === "globe") {
      nadirLine.geometry.setFromPoints([pos, geoToVec(lat, lon, 0)]);
      rfLine.material.color.setHex(vis ? 0x00ff88 : 0xff3366);
      rfLine.geometry.setFromPoints([geoToVec(observer.lat, observer.lon, 0), pos]);
    } else {
      nadirLine.geometry.setFromPoints([]);
      rfLine.material.color.setHex(0x00ff88);
      rfLine.geometry.setFromPoints([new THREE.Vector3(0, 0, 0), pos]);
    }

    if (lastOrbitData && lastOrbitData.id === selectedId && lastOrbitData.points.length > 1) {
      const segs = [];
      const pts = lastOrbitData.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i], p2 = pts[i + 1];
        if (viewMode === "dome") {
          if (p1.el >= 0 && p2.el >= 0) {
            segs.push(altAzToVec(p1.az, p1.el, DOME_R), altAzToVec(p2.az, p2.el, DOME_R));
          }
        } else {
          segs.push(geoToVec(p1.lat, p1.lon, p1.alt), geoToVec(p2.lat, p2.lon, p2.alt));
        }
      }
      orbitLines.geometry.setFromPoints(segs);
    } else {
      orbitLines.geometry.setFromPoints([]);
    }
  }

  function renderTooltip(ci) {
    const base = ci * STRIDE;
    const lat = telemBuf[base], lon = telemBuf[base + 1], alt = telemBuf[base + 2];
    const vel = telemBuf[base + 3], az = telemBuf[base + 4], el = telemBuf[base + 5];
    const rng = telemBuf[base + 6], rr = telemBuf[base + 7], dop = telemBuf[base + 8], sig = telemBuf[base + 9];
    const flags = telemBuf[base + 10] | 0;
    const sunlit = (flags & 2) !== 0;
    const prov = PROV_LABELS[catalog.provs[ci]] || "REAL";

    elTooltip.style.left = Math.min(pointerClient.x + 16, window.innerWidth - 280) + "px";
    elTooltip.style.top = Math.min(pointerClient.y + 16, window.innerHeight - 210) + "px";
    elTooltip.innerHTML = `
      <div class="tt-head">
        <span>${escapeHtml(catalog.names[ci])}</span>
        <span>#${catalog.ids[ci]}</span>
      </div>
      <div class="tt-grid">
        <div>LAT: <b class="cyan">${lat.toFixed(3)}°</b></div>
        <div>LON: <b class="cyan">${lon.toFixed(3)}°</b></div>
        <div>ALT: <b class="lime">${alt.toFixed(1)} km</b></div>
        <div>VEL: <b class="gold">${vel.toFixed(3)} km/s</b></div>
        <div>AZ/EL: <b>${az.toFixed(1)}° ${compassDir(az)} / ${el.toFixed(1)}°</b></div>
        <div>SLANT: <b class="orange">${rng.toFixed(1)} km</b></div>
        <div>DOPPLER: <b class="gold">${dop > 0 ? "+" : ""}${dop.toFixed(2)} kHz</b></div>
        <div>SIG: <b class="pink">${sig.toFixed(1)} dBm</b></div>
        <div>GROUP: <b>${escapeHtml(catalog.grps[ci])}</b></div>
        <div>PROV: <b class="${prov === "SIM" ? "violet" : "lime"}">${prov}</b></div>
      </div>
      <div style="margin-top:4px;font-size:0.59rem;color:#9fb4d1;">
        ${rr < 0 ? "▲ APPROACHING" : "▼ RECEDING"} (${rr.toFixed(3)} km/s) · ${sunlit ? "☀ SUNLIT" : "◐ UMBRA"} · ${escapeHtml(catalog.srcs[ci])}
      </div>
    `;
    elTooltip.hidden = false;
  }

  function animate(nowMs) {
    requestAnimationFrame(animate);

    fpsFrames++;
    if (nowMs - fpsLastT >= 750) {
      curFps = Math.round((fpsFrames * 1000) / (nowMs - fpsLastT));
      fpsFrames = 0; fpsLastT = nowMs;
      elHudPerf.textContent = `${curFps} FPS | ${lastCalcMs} ms calc | ${lastPayloadKB} KB bin`;
    }

    camDist += (targetCamDist - camDist) * 0.14;
    camera.position.set(0, 0, camDist);

    const step = 0.024;
    if (heldKeys.has("arrowleft") || heldKeys.has("a") || heldPadDir === "left") { slerpGoal = null; applySphereRotation(step, 0); }
    if (heldKeys.has("arrowright") || heldKeys.has("d") || heldPadDir === "right") { slerpGoal = null; applySphereRotation(-step, 0); }
    if (heldKeys.has("arrowup") || heldKeys.has("w") || heldPadDir === "up") { slerpGoal = null; applySphereRotation(0, step); }
    if (heldKeys.has("arrowdown") || heldKeys.has("s") || heldPadDir === "down") { slerpGoal = null; applySphereRotation(0, -step); }

    if (slerpGoal) {
      sphereRig.quaternion.slerp(slerpGoal, 0.1);
      if (sphereRig.quaternion.angleTo(slerpGoal) < 0.002) slerpGoal = null;
    } else if (!isDragging) {
      if (Math.abs(velYaw) > 0.0001 || Math.abs(velPitch) > 0.0001) {
        applySphereRotation(velYaw, velPitch);
        velYaw *= 0.92; velPitch *= 0.92;
      } else if (autoSpin) {
        applySphereRotation(0.0028, 0.0006);
      }
    }

    if (viewMode === "dome" && sweepLine) sweepLine.rotation.y -= 0.015;
    if (targetRing.visible) targetRing.lookAt(camera.position);

    // Throttled raycasting over 21K points keeps hover silky-smooth at 60 FPS
    if (hoverActive && !isDragging && nowMs - lastPickT > 65) {
      lastPickT = nowMs;
      hoveredIdx = pickSatelliteIndex();
      if (hoveredIdx >= 0) {
        renderTooltip(hoveredIdx);
        elViewport.style.cursor = "pointer";
      } else {
        elTooltip.hidden = true;
        elViewport.style.cursor = "grab";
      }
    }

    renderer.render(scene, camera);
  }

  // =========================================================================
  // 6. Fast Int32Array Filtering, Sorting & 21,000-Row Virtual Scroller
  // =========================================================================
  function applyFilterAndSort() {
    const n = catalog.count;
    if (n === 0) {
      filteredIndices = new Int32Array(0);
      elFilteredCount.textContent = "0";
      elSpacer.style.height = "0px";
      renderVirtualSlice();
      updatePointsBuffer();
      return;
    }

    const q = searchQuery.trim().toLowerCase();
    const ready = telemBuf.length >= n * STRIDE;
    const temp = new Int32Array(n);
    let m = 0;

    for (let i = 0; i < n; i++) {
      const prov = catalog.provs[i];
      if (!showSimShells && prov === 2) continue;

      if (activeFilter === "REAL" && prov !== 0) continue;
      else if (activeFilter === "IMPORTED" && prov !== 1) continue;
      else if (activeFilter === "SIM" && prov !== 2) continue;
      else if (activeFilter === "VISIBLE") {
        if (!ready || ((telemBuf[i * STRIDE + 10] | 0) & 1) === 0) continue;
      } else if (activeFilter === "LEO") {
        const reg = catalog.regs[i];
        if (reg !== "LEO" && reg !== "VLEO") continue;
      } else if (activeFilter === "MEO" || activeFilter === "GEO" || activeFilter === "HEO") {
        if (catalog.regs[i] !== activeFilter) continue;
      } else if (activeFilter !== "ALL") {
        if (catalog.grps[i] !== activeFilter) continue;
      }

      if (q) {
        const idStr = String(catalog.ids[i]);
        if (
          !catalog.namesLower[i].includes(q) &&
          !idStr.includes(q) &&
          !catalog.cosparsLower[i].includes(q) &&
          !catalog.srcs[i].toLowerCase().includes(q)
        ) {
          continue;
        }
      }
      temp[m++] = i;
    }

    const out = temp.subarray(0, m);
    if (sortBy === "name") {
      out.sort((a, b) => (catalog.names[a] < catalog.names[b] ? -1 : catalog.names[a] > catalog.names[b] ? 1 : 0));
    } else if (sortBy === "id") {
      out.sort((a, b) => catalog.ids[a] - catalog.ids[b]);
    } else if (ready) {
      const colMap = { el: 5, rng: 6, vel: 3, alt: 2, sig: 9 };
      const col = colMap[sortBy] ?? 5;
      if (sortBy === "rng") {
        out.sort((a, b) => telemBuf[a * STRIDE + col] - telemBuf[b * STRIDE + col]);
      } else {
        out.sort((a, b) => telemBuf[b * STRIDE + col] - telemBuf[a * STRIDE + col]);
      }
    }

    filteredIndices = out;
    elFilteredCount.textContent = m.toLocaleString();
    elSpacer.style.height = m * ROW_STRIDE + "px";

    renderVirtualSlice();
    updatePointsBuffer();
    if (selectedIdx >= 0) renderInspector();
  }

  function renderVirtualSlice() {
    const viewH = elScroll.clientHeight || 500;
    const scrollTop = elScroll.scrollTop;
    const start = Math.max(0, Math.floor(scrollTop / ROW_STRIDE) - 3);
    const end = Math.min(filteredIndices.length, Math.ceil((scrollTop + viewH) / ROW_STRIDE) + 3);
    const ready = telemBuf.length >= catalog.count * STRIDE;

    let html = "";
    for (let k = start; k < end; k++) {
      const ci = filteredIndices[k];
      const base = ci * STRIDE;
      const lat = ready ? telemBuf[base].toFixed(2) : "--";
      const lon = ready ? telemBuf[base + 1].toFixed(2) : "--";
      const alt = ready ? telemBuf[base + 2].toFixed(1) : "--";
      const vel = ready ? telemBuf[base + 3].toFixed(2) : "--";
      const az = ready ? telemBuf[base + 4].toFixed(1) : "--";
      const el = ready ? telemBuf[base + 5].toFixed(1) : "--";
      const rng = ready ? telemBuf[base + 6].toFixed(0) : "--";
      const dop = ready ? telemBuf[base + 8].toFixed(1) : "--";
      const sig = ready ? telemBuf[base + 9].toFixed(1) : "--";
      const flags = ready ? (telemBuf[base + 10] | 0) : 0;
      const vis = (flags & 1) !== 0;
      const sunlit = (flags & 2) !== 0;
      const prov = catalog.provs[ci];

      const cls = [
        "sat-row",
        vis ? "vis" : "",
        `grp-${catalog.grps[ci]}`,
        `reg-${catalog.regs[ci]}`,
        ci === selectedIdx ? "selected" : "",
      ].join(" ");

      html += `
        <div class="${cls}" data-ci="${ci}">
          <div class="sat-row-head">
            <span class="sat-title">${escapeHtml(catalog.names[ci])}</span>
            <span class="sat-tags">
              ${vis ? '<span class="tag vis-tag">VIS</span>' : ""}
              ${prov === 2 ? '<span class="tag sim-tag">SIM</span>' : ""}
              ${prov === 1 ? '<span class="tag imp-tag">IMP</span>' : ""}
              ${!sunlit && ready ? '<span class="tag shad-tag">UMBRA</span>' : ""}
              <span class="tag">${escapeHtml(catalog.regs[ci])}</span>
              <span class="tag">#${catalog.ids[ci]}</span>
            </span>
          </div>
          <div class="sat-grid">
            <div>LAT <b class="cyan">${lat}°</b></div>
            <div>LON <b class="cyan">${lon}°</b></div>
            <div>ALT <b class="lime">${alt}km</b></div>
            <div>AZ <b>${az}° ${ready ? compassDir(telemBuf[base + 4]) : ""}</b></div>
            <div>EL <b class="${vis ? "lime" : "orange"}">${el}°</b></div>
            <div>VEL <b class="gold">${vel}km/s</b></div>
            <div>RNG <b class="orange">${rng}km</b></div>
            <div>DOP <b class="gold">${dop}kHz</b></div>
            <div>SIG <b class="pink">${sig}dBm</b></div>
          </div>
          <div class="sat-foot">
            <span>${k + 1}/${filteredIndices.length} · ${escapeHtml(catalog.grps[ci])} · ${escapeHtml(catalog.srcs[ci])}</span>
            <span>${escapeHtml(catalog.cospars[ci])} · T=${catalog.pers[ci]}m</span>
          </div>
        </div>
      `;
    }
    elContent.style.transform = `translateY(${start * ROW_STRIDE}px)`;
    elContent.innerHTML = html;
  }

  // =========================================================================
  // 7. Inspector, Metadata Fetch, Imports & UI Wiring
  // =========================================================================
  function clearSelection() {
    selectedIdx = -1;
    selectedId = null;
    lastOrbitData = null;
    elInspector.hidden = true;
    renderVirtualSlice();
    updatePointsBuffer();
  }

  async function selectCatalogIndex(ci, focusSphere = true) {
    if (ci < 0 || ci >= catalog.count) return;
    selectedIdx = ci;
    selectedId = catalog.ids[ci];
    elPassResults.hidden = true;
    elPassResults.innerHTML = "";
    renderVirtualSlice();
    renderInspector();

    try {
      const resp = await fetch(`/api/v1/satellites/${selectedId}/orbit`);
      lastOrbitData = resp.ok ? await resp.json() : null;
    } catch (_) {
      lastOrbitData = null;
    }
    updatePointsBuffer();
    if (focusSphere) focusSelected();
  }

  function focusSelected() {
    if (selectedIdx < 0 || telemBuf.length < catalog.count * STRIDE) return;
    const base = selectedIdx * STRIDE;
    const lat = telemBuf[base], lon = telemBuf[base + 1], az = telemBuf[base + 4];
    const vis = ((telemBuf[base + 10] | 0) & 1) !== 0;
    if (viewMode === "globe") {
      slerpGoal = quaternionFacingLatLon(lat, lon);
      targetCamDist = 305;
    } else if (vis) {
      const qY = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -THREE.MathUtils.degToRad(az));
      const qX = new THREE.Quaternion().setFromAxisAngle(X_AXIS, THREE.MathUtils.degToRad(26));
      slerpGoal = qX.multiply(qY);
      targetCamDist = 330;
    }
  }

  function renderInspector() {
    if (selectedIdx < 0 || selectedIdx >= catalog.count || telemBuf.length < catalog.count * STRIDE) {
      elInspector.hidden = true;
      return;
    }
    const ci = selectedIdx;
    const base = ci * STRIDE;
    const flags = telemBuf[base + 10] | 0;
    const prov = PROV_LABELS[catalog.provs[ci]] || "REAL";
    elInspector.hidden = false;
    elInspName.textContent = catalog.names[ci];
    elInspSub.textContent =
      `NORAD #${catalog.ids[ci]} · ${catalog.cospars[ci]} (${catalog.yrs[ci]}) · ${catalog.grps[ci]}/${catalog.regs[ci]} · ${prov} · ${catalog.srcs[ci]}`;
    elInspGrid.innerHTML = `
      <div><span>LAT / LON</span><b class="cyan">${telemBuf[base].toFixed(4)}°, ${telemBuf[base + 1].toFixed(4)}°</b></div>
      <div><span>ALTITUDE</span><b class="lime">${telemBuf[base + 2].toFixed(1)} km</b></div>
      <div><span>VELOCITY</span><b class="gold">${telemBuf[base + 3].toFixed(3)} km/s</b></div>
      <div><span>AZIMUTH / EL</span><b>${telemBuf[base + 4].toFixed(1)}° ${compassDir(telemBuf[base + 4])} / ${telemBuf[base + 5].toFixed(1)}°</b></div>
      <div><span>SLANT RANGE</span><b class="orange">${telemBuf[base + 6].toFixed(1)} km</b></div>
      <div><span>RANGE RATE</span><b>${telemBuf[base + 7].toFixed(3)} km/s</b></div>
      <div><span>DOPPLER</span><b class="gold">${telemBuf[base + 8] > 0 ? "+" : ""}${telemBuf[base + 8].toFixed(2)} kHz</b></div>
      <div><span>LINK POWER</span><b class="pink">${telemBuf[base + 9].toFixed(2)} dBm</b></div>
      <div><span>ILLUMINATION</span><b>${(flags & 2) ? "SUNLIT" : "ECLIPSED"}</b></div>
      <div><span>INCLINATION</span><b>${catalog.incs[ci].toFixed(2)}°</b></div>
      <div><span>APOGEE / PERIGEE</span><b>${catalog.apos[ci].toFixed(1)} / ${catalog.pgs[ci].toFixed(1)} km</b></div>
      <div><span>PERIOD / ECC</span><b>${catalog.pers[ci].toFixed(2)}m / ${catalog.eccs[ci].toFixed(6)}</b></div>
    `;
  }

  async function loadPasses() {
    if (!selectedId) return;
    elPassResults.hidden = false;
    elPassResults.innerHTML = "Computing 24-hour overhead passes...";
    try {
      const resp = await fetch(`/api/v1/satellites/${selectedId}/passes?hours=24`);
      const data = await resp.json();
      if (!data.passes || !data.passes.length) {
        elPassResults.innerHTML = `<span class="orange">${escapeHtml(data.note || "No passes above mask in next 24h.")}</span>`;
        return;
      }
      elPassResults.innerHTML =
        `<div style="color:var(--lime);margin-bottom:3px;">NEXT PASSES (min ${data.min_el}° el, UTC):</div>` +
        data.passes
          .map(
            (p) =>
              `<div class="pass-item"><span>${escapeHtml(p.aos_utc)}</span><b class="gold">MAX ${p.max_el}°</b><span>${p.duration_sec}s</span></div>`
          )
          .join("");
    } catch (_) {
      elPassResults.innerHTML = `<span class="pink">Pass prediction request failed.</span>`;
    }
  }

  function renderSources(sources) {
    if (!sources) return;
    elSourceStrip.innerHTML = Object.values(sources)
      .map((s) => {
        const cls = s.mode === "LIVE" || s.mode === "IMPORTED" ? s.mode
          : s.mode.startsWith("CACHED") || s.mode.startsWith("STALE") ? "CACHED"
          : s.mode === "SIM_BACKFILL" ? "SIM_BACKFILL"
          : s.mode === "FALLBACK" ? "FALLBACK"
          : "ERR";
        return `<span class="src-pill ${cls}" title="${escapeHtml(s.label)}">${escapeHtml(s.label)}: ${escapeHtml(s.mode)} (${s.added})</span>`;
      })
      .join("");
  }

  async function fetchCatalogMeta() {
    if (metaLoading) return;
    metaLoading = true;
    try {
      const resp = await fetch("/api/v1/catalog/meta", { cache: "no-store" });
      const data = await resp.json();
      const idToIdx = new Map();
      const ids = Int32Array.from(data.ids);
      const namesLower = new Array(data.count);
      const cosparsLower = new Array(data.count);
      for (let i = 0; i < data.count; i++) {
        idToIdx.set(ids[i], i);
        namesLower[i] = data.names[i].toLowerCase();
        cosparsLower[i] = data.cospars[i].toLowerCase();
      }
      catalog = {
        version: data.version,
        count: data.count,
        ids,
        names: data.names,
        namesLower,
        srcs: data.srcs,
        grps: data.grps,
        regs: data.regs,
        provs: Uint8Array.from(data.provs),
        cospars: data.cospars,
        cosparsLower,
        yrs: data.yrs,
        incs: Float32Array.from(data.incs),
        eccs: Float32Array.from(data.eccs),
        pers: Float32Array.from(data.pers),
        pgs: Float32Array.from(data.pgs),
        apos: Float32Array.from(data.apos),
        idToIdx,
      };
      if (selectedId !== null) {
        selectedIdx = idToIdx.has(selectedId) ? idToIdx.get(selectedId) : -1;
        if (selectedIdx < 0) clearSelection();
      }
      elStatTotal.textContent = data.count.toLocaleString();
      elStatSplit.textContent = `${(data.real_count + data.imported_count).toLocaleString()} / ${data.sim_count.toLocaleString()}`;
      renderSources(data.sources);
      applyFilterAndSort();
    } catch (err) {
      showToast("Failed loading catalog metadata.", true);
    } finally {
      metaLoading = false;
    }
  }

  // Controls
  elScroll.addEventListener("scroll", () => renderVirtualSlice(), { passive: true });
  elContent.addEventListener("click", (e) => {
    const row = e.target.closest(".sat-row");
    if (!row) return;
    selectCatalogIndex(parseInt(row.dataset.ci, 10), true);
  });

  let searchTimer = null;
  document.getElementById("search-input").addEventListener("input", (e) => {
    searchQuery = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { elScroll.scrollTop = 0; applyFilterAndSort(); }, 80);
  });
  document.getElementById("sort-select").addEventListener("change", (e) => {
    sortBy = e.target.value;
    elScroll.scrollTop = 0;
    applyFilterAndSort();
  });
  document.getElementById("filter-chips").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    elScroll.scrollTop = 0;
    applyFilterAndSort();
  });
  document.getElementById("btn-jump").addEventListener("click", () => {
    const raw = parseInt(document.getElementById("jump-input").value, 10);
    if (!Number.isFinite(raw) || raw < 1) return;
    const idx = Math.min(filteredIndices.length - 1, raw - 1);
    elScroll.scrollTop = idx * ROW_STRIDE;
    renderVirtualSlice();
  });

  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      viewMode = btn.dataset.mode;
      globeGroup.visible = viewMode === "globe";
      domeGroup.visible = viewMode === "dome";
      alignOverlaysOffset();
      resetView();
      updatePointsBuffer();
    });
  });

  document.getElementById("btn-prov-toggle").addEventListener("click", (e) => {
    showSimShells = !showSimShells;
    e.currentTarget.textContent = showSimShells ? "21K FULL" : "REAL ONLY";
    e.currentTarget.classList.toggle("active", showSimShells);
    document.getElementById("btn-csv").href = showSimShells ? "/api/v1/export.csv" : "/api/v1/export.csv?real_only=1";
    applyFilterAndSort();
  });
  document.getElementById("btn-autorotate").addEventListener("click", (e) => {
    autoSpin = !autoSpin;
    e.currentTarget.classList.toggle("active", autoSpin);
  });
  document.getElementById("btn-pause").addEventListener("click", (e) => {
    paused = !paused;
    e.currentTarget.textContent = paused ? "RESUME" : "PAUSE";
    e.currentTarget.classList.toggle("active", paused);
  });
  document.getElementById("btn-sync").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.textContent = "SYNC...";
    btn.disabled = true;
    try {
      await fetch("/api/v1/sources/sync", { method: "POST" });
      showToast("Catalog sync started in background.");
    } catch (_) {
      btn.textContent = "SYNC"; btn.disabled = false;
    }
  });
  document.getElementById("btn-focus").addEventListener("click", focusSelected);
  document.getElementById("btn-passes").addEventListener("click", loadPasses);
  document.getElementById("btn-close-insp").addEventListener("click", clearSelection);

  // Import Modal (Drag/Drop + File + Paste)
  const elImportModal = document.getElementById("import-modal");
  const elImportFile = document.getElementById("import-file");
  const elImportPaste = document.getElementById("import-paste");
  const elImportMsg = document.getElementById("import-msg");
  const elDropzone = document.getElementById("import-dropzone");
  let droppedFile = null;

  document.getElementById("btn-import").addEventListener("click", () => {
    elImportMsg.textContent = "";
    droppedFile = null;
    elImportModal.hidden = false;
  });
  document.getElementById("btn-close-import").addEventListener("click", () => {
    elImportModal.hidden = true;
  });
  ["dragenter", "dragover"].forEach((ev) => {
    elDropzone.addEventListener(ev, (e) => { e.preventDefault(); elDropzone.classList.add("drag"); });
  });
  ["dragleave", "drop"].forEach((ev) => {
    elDropzone.addEventListener(ev, (e) => { e.preventDefault(); elDropzone.classList.remove("drag"); });
  });
  elDropzone.addEventListener("drop", (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (f) {
      droppedFile = f;
      elDropzone.textContent = `Ready to import: ${f.name} (${(f.size / 1024).toFixed(1)} KB)`;
    }
  });
  document.getElementById("btn-submit-import").addEventListener("click", async () => {
    const file = droppedFile || elImportFile.files?.[0];
    const paste = elImportPaste.value.trim();
    const replace = document.getElementById("import-replace").checked;
    elImportMsg.style.color = "#00e5ff";
    elImportMsg.textContent = "Parsing and building SGP4 SatrecArray...";

    try {
      let resp;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        if (replace) fd.append("replace", "1");
        resp = await fetch("/api/v1/catalog/import", { method: "POST", body: fd });
      } else if (paste) {
        const isJson = paste.startsWith("[") || paste.startsWith("{");
        resp = await fetch("/api/v1/catalog/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: isJson ? "pasted.json" : "pasted.tle",
            content: paste,
            replace,
          }),
        });
      } else {
        elImportMsg.style.color = "#ff006e";
        elImportMsg.textContent = "Select a file or paste orbital records first.";
        return;
      }
      const data = await resp.json();
      if (!resp.ok) {
        elImportMsg.style.color = "#ff006e";
        elImportMsg.textContent = data.error || "Import failed.";
        return;
      }
      elImportMsg.style.color = "#00ff88";
      elImportMsg.textContent = `Imported ${data.parsed} (${data.format}). Total catalog: ${data.total.toLocaleString()}.`;
      elImportPaste.value = "";
      elImportFile.value = "";
      droppedFile = null;
      await fetchCatalogMeta();
      setTimeout(() => { elImportModal.hidden = true; }, 900);
    } catch (_) {
      elImportMsg.style.color = "#ff006e";
      elImportMsg.textContent = "Network error during import.";
    }
  });
  document.getElementById("btn-clear-imports").addEventListener("click", async () => {
    try {
      await fetch("/api/v1/catalog/imports/clear", { method: "POST" });
      showToast("Custom imports cleared.");
      elImportModal.hidden = true;
    } catch (_) {
      showToast("Failed clearing imports.", true);
    }
  });

  // Ground Station Modal
  const elModal = document.getElementById("settings-modal");
  const elModalErr = document.getElementById("modal-err");
  document.getElementById("btn-settings").addEventListener("click", () => {
    document.getElementById("inp-lat").value = observer.lat;
    document.getElementById("inp-lon").value = observer.lon;
    document.getElementById("inp-elev").value = observer.elev_m;
    document.getElementById("inp-minel").value = observer.min_el;
    document.getElementById("inp-freq").value = observer.carrier_mhz;
    elModalErr.textContent = "";
    elModal.hidden = false;
  });
  document.getElementById("btn-close-modal").addEventListener("click", () => { elModal.hidden = true; });
  document.getElementById("btn-preset-ev").addEventListener("click", () => {
    document.getElementById("inp-lat").value = 49.262;
    document.getElementById("inp-lon").value = -123.0693;
    document.getElementById("inp-elev").value = 42;
  });
  document.getElementById("btn-preset-van").addEventListener("click", () => {
    document.getElementById("inp-lat").value = 49.2827;
    document.getElementById("inp-lon").value = -123.1207;
    document.getElementById("inp-elev").value = 20;
  });
  document.getElementById("observer-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    elModalErr.textContent = "";
    const payload = {
      lat: parseFloat(document.getElementById("inp-lat").value),
      lon: parseFloat(document.getElementById("inp-lon").value),
      elev_m: parseFloat(document.getElementById("inp-elev").value),
      min_el: parseFloat(document.getElementById("inp-minel").value),
      carrier_mhz: parseFloat(document.getElementById("inp-freq").value),
    };
    try {
      const resp = await fetch("/api/v1/observer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) { elModalErr.textContent = data.error || "Invalid values."; return; }
      observer = data.observer;
      positionStationPin();
      document.getElementById("station-readout").textContent = `${observer.lat.toFixed(4)}°, ${observer.lon.toFixed(4)}°`;
      document.getElementById("minel-readout").textContent = `${observer.min_el}°`;
      document.getElementById("freq-readout").textContent = `${observer.carrier_mhz} MHz`;
      elModal.hidden = true;
      resetView();
    } catch (_) {
      elModalErr.textContent = "Network error updating station.";
    }
  });

  // =========================================================================
  // 8. Socket.IO Binary Telemetry Stream
  // =========================================================================
  const socket = io({ reconnectionDelay: 1000, reconnectionDelayMax: 5000 });
  socket.on("connect", () => {
    elConnDot.className = "dot live";
    elConnLabel.textContent = "LIVE";
    fetchCatalogMeta();
  });
  socket.on("disconnect", () => {
    elConnDot.className = "dot off";
    elConnLabel.textContent = "OFFLINE";
  });
  socket.on("catalog_updated", (info) => {
    const btn = document.getElementById("btn-sync");
    btn.textContent = "SYNC"; btn.disabled = false;
    if (info?.total) {
      showToast(`Catalog v${info.version} ready: ${info.total.toLocaleString()} objects (${info.real_count} real, ${info.sim_count} sim)`);
    }
    fetchCatalogMeta();
  });
  socket.on("telemetry_bin", (pkt) => {
    if (paused || !pkt || !pkt.buf) return;
    if (pkt.version !== catalog.version) {
      fetchCatalogMeta();
      return;
    }

    // Alignment-safe Float32Array decode (prevents RangeError on chunked ArrayBufferViews)
    let f32;
    if (pkt.buf instanceof ArrayBuffer) {
      f32 = new Float32Array(pkt.buf);
      lastPayloadKB = (pkt.buf.byteLength / 1024).toFixed(0);
    } else if (ArrayBuffer.isView(pkt.buf)) {
      const sliced = pkt.buf.buffer.slice(pkt.buf.byteOffset, pkt.buf.byteOffset + pkt.buf.byteLength);
      f32 = new Float32Array(sliced);
      lastPayloadKB = (pkt.buf.byteLength / 1024).toFixed(0);
    } else {
      return;
    }

    telemBuf = f32;
    lastCalcMs = pkt.compute_ms ?? 0;
    elClock.textContent = pkt.ts || "--:--:--";
    elStatVisible.textContent = (pkt.visible_count ?? 0).toLocaleString();
    applyFilterAndSort();
  });

  initThree();
})();

