// Vista "Albero teorico": anello interno = correnti, anello medio = studi, anello esterno = proposizioni.
(function () {
  const T = window.TREE;
  const NS = "http://www.w3.org/2000/svg";
  const C = 760, R_HUB = 44, R_B0 = 54, R_B1 = 178, R_W = 252, R_P = 440;
  const STANCE = {
    sup: { c: "#00a389", label: "sostiene" },
    att: { c: "#e0314b", label: "contesta" },
    qual: { c: "#8a8fb0", label: "sfuma / discute" }
  };
  const tau = Math.PI * 2;
  const wById = new Map(base.map(w => [w.id, w]));
  const svg = document.getElementById("treeSvg");
  const tp = document.getElementById("treePanel");

  // ---- modello ----
  const curOf = {};
  T.currents.forEach(c => c.works = c.works.filter(id => wById.has(id)).sort((a, b) => wById.get(a).year - wById.get(b).year));
  T.currents.forEach(c => c.works.forEach(id => { curOf[id] = c; }));
  const curById = new Map(T.currents.map(c => [c.id, c]));
  const edges = [];
  T.props.forEach(p => ["sup", "att", "qual"].forEach(k => (p[k] = (p[k] || []).filter(id => wById.has(id))).forEach(id => edges.push({ p: p.id, w: id, k }))));
  const propById = new Map(T.props.map(p => [p.id, p]));
  const propsOf = {};
  edges.forEach(e => (propsOf[e.w] = propsOf[e.w] || []).push(e));

  // ---- geometria ----
  const pt = (r, a) => [C + r * Math.cos(a), C + r * Math.sin(a)];
  const f = n => n.toFixed(1);
  const GAP = 0.8;
  const N = T.currents.reduce((s, c) => s + c.works.length, 0);
  const unit = tau / (N + GAP * T.currents.length);
  let acc = -Math.PI / 2;
  const angW = {};
  T.currents.forEach(c => {
    c.a0 = acc;
    c.a1 = acc + (c.works.length + GAP) * unit;
    c.works.forEach((id, i) => { angW[id] = c.a0 + (GAP / 2 + i + 0.5) * unit; });
    c.am = (c.a0 + c.a1) / 2;
    acc = c.a1;
  });
  // angolo delle proposizioni = media circolare degli studi collegati, poi distanza minima
  T.props.forEach(p => {
    const ids = [...p.sup, ...p.att, ...p.qual];
    const sx = ids.reduce((s, id) => s + Math.cos(angW[id]), 0), sy = ids.reduce((s, id) => s + Math.sin(angW[id]), 0);
    p.a = Math.atan2(sy, sx);
  });
  (function spread() {
    const L = [...T.props].sort((a, b) => a.a - b.a);
    const minGap = tau / L.length * 0.9;
    for (let it = 0; it < 400; it++) {
      for (let i = 0; i < L.length; i++) {
        const j = (i + 1) % L.length;
        let d = L[j].a - L[i].a; if (j === 0) d += tau;
        if (d < minGap) { const push = (minGap - d) / 2; L[i].a -= push; L[j].a += push; }
      }
    }
  })();

  const el = (name, attrs, parent) => {
    const e = document.createElementNS(NS, name);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    (parent || svg).appendChild(e);
    return e;
  };
  const sector = (r0, r1, a0, a1) => {
    const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
    const big = a1 - a0 > Math.PI ? 1 : 0;
    return `M${f(x0)} ${f(y0)}A${r1} ${r1} 0 ${big} 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${r0} ${r0} 0 ${big} 0 ${f(x3)} ${f(y3)}Z`;
  };
  const radialText = (parent, a, r, anchorFlip) => {
    const deg = a * 180 / Math.PI;
    const left = Math.cos(a) < 0;
    const [x, y] = pt(r, a);
    const t = el("text", { transform: `translate(${f(x)} ${f(y)}) rotate(${f(left ? deg + 180 : deg)})`, "text-anchor": left ? "end" : "start" }, parent);
    return t;
  };
  const wrap = (s, n) => {
    const w = s.split(" "), out = [""];
    w.forEach(x => { const l = out[out.length - 1]; if (l && (l + " " + x).length > n) out.push(x); else out[out.length - 1] = l ? l + " " + x : x; });
    return out;
  };

  // ---- disegno ----
  function build() {
    svg.innerHTML = "";
    const gB = el("g", { class: "t-bands" });
    const gL = el("g", { class: "t-links" });
    const gE = el("g", { class: "t-edges" });
    const gW = el("g", { class: "t-works" });
    const gP = el("g", { class: "t-props" });

    // mozzo centrale
    el("circle", { cx: C, cy: C, r: R_HUB, fill: "#14162b" }, gB);
    const hub = el("text", { x: C, y: C, "text-anchor": "middle", "dominant-baseline": "middle", class: "t-hub" }, gB);
    hub.textContent = "Metafora";

    T.currents.forEach(c => {
      const g = el("g", { class: "t-cur", "data-c": c.id, style: `--k:${c.color}` }, gB);
      const pad = 0.006;
      el("path", { d: sector(R_B0, R_B1, c.a0 + pad, c.a1 - pad), fill: c.color }, g);
      const lines = wrap(c.name, 15);
      const t = radialText(g, c.am, (R_B0 + R_B1) / 2 - 2);
      t.setAttribute("text-anchor", "middle");
      const left = Math.cos(c.am) < 0;
      lines.forEach((ln, i) => {
        const ts = el("tspan", { x: 0, dy: i === 0 ? `${-(lines.length - 1) * 0.55 + 0.35}em` : "1.1em" }, t);
        ts.textContent = ln;
      });
      el("title", {}, g).textContent = c.name;
    });

    // rami corrente → studio
    T.currents.forEach(c => c.works.forEach(id => {
      const [x0, y0] = pt(R_B1, angW[id]), [x1, y1] = pt(R_W, angW[id]);
      el("line", { x1: f(x0), y1: f(y0), x2: f(x1), y2: f(y1), stroke: c.color, "stroke-width": 1.4, opacity: .55, class: "t-branch", "data-w": id }, gL);
    }));

    // archi studio → proposizione
    edges.forEach(e => {
      const p = propById.get(e.p), a = angW[e.w];
      const [x0, y0] = pt(R_W + 6, a), [x3, y3] = pt(R_P - 10, p.a);
      const rm = (R_W + R_P) / 2 + 20;
      const [x1, y1] = pt(rm, a), [x2, y2] = pt(rm, p.a);
      el("path", { d: `M${f(x0)} ${f(y0)}C${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)} ${f(x3)} ${f(y3)}`,
        fill: "none", stroke: STANCE[e.k].c, "stroke-width": e.k === "qual" ? 1.3 : 1.7, "stroke-dasharray": e.k === "qual" ? "4 3" : "none",
        class: "t-edge", "data-w": e.w, "data-p": e.p, "data-k": e.k }, gE);
    });

    // studi
    T.currents.forEach(c => c.works.forEach(id => {
      const w = wById.get(id), a = angW[id], [x, y] = pt(R_W, a);
      const g = el("g", { class: "t-work" + (propsOf[id] ? "" : " none"), "data-w": id, style: `--k:${c.color}` }, gW);
      el("circle", { cx: f(x), cy: f(y), r: 7, fill: c.color }, g);
      el("circle", { cx: f(x), cy: f(y), r: 13, fill: "transparent" }, g);
      const t = radialText(g, a, R_W + 14); t.setAttribute("class", "t-wlabel");
      t.textContent = short(w);
      el("title", {}, g).textContent = `${short(w)} · ${w.title}`;
    }));

    // proposizioni
    T.props.forEach(p => {
      const [x, y] = pt(R_P, p.a);
      const g = el("g", { class: "t-prop" + (p.att.length ? " contested" : " free"), "data-p": p.id }, gP);
      el("circle", { cx: f(x), cy: f(y), r: 9, class: "t-leaf" }, g);
      el("circle", { cx: f(x), cy: f(y), r: 18, fill: "transparent" }, g);
      const t = radialText(g, p.a, R_P + 17);
      t.setAttribute("class", "t-plabel");
      const s1 = el("tspan", {}, t); s1.textContent = p.short + " ";
      const s2 = el("tspan", { class: "t-cnt" }, t);
      const c1 = el("tspan", { fill: STANCE.sup.c }, s2); c1.textContent = "+" + p.sup.length;
      if (p.att.length) { const c2 = el("tspan", { fill: STANCE.att.c, dx: 4 }, s2); c2.textContent = "−" + p.att.length; }
      el("title", {}, g).textContent = p.text;
    });
  }

  // ---- selezione ----
  let pinned = null, hover = null;
  const same = (a, b) => a && b && a.t === b.t && a.id === b.id;
  function related(sel) {
    const ws = new Set(), ps = new Set(), es = new Set();
    if (!sel) return { ws, ps, es };
    if (sel.t === "p") {
      ps.add(sel.id);
      edges.forEach((e, i) => { if (e.p === sel.id) { ws.add(e.w); es.add(i); } });
    } else if (sel.t === "w") {
      ws.add(sel.id);
      edges.forEach((e, i) => { if (e.w === sel.id) { ps.add(e.p); es.add(i); } });
    } else {
      const c = curById.get(sel.id);
      c.works.forEach(id => ws.add(id));
      edges.forEach((e, i) => { if (ws.has(e.w)) { ps.add(e.p); es.add(i); } });
    }
    return { ws, ps, es };
  }
  function paint() {
    const sel = hover || pinned;
    const r = related(sel);
    svg.classList.toggle("focus", !!sel);
    const curId = sel && (sel.t === "c" ? sel.id : sel.t === "w" ? curOf[sel.id]?.id : null);
    svg.querySelectorAll(".t-work").forEach(g => g.classList.toggle("on", r.ws.has(g.dataset.w)));
    svg.querySelectorAll(".t-branch").forEach(l => l.classList.toggle("on", r.ws.has(l.dataset.w)));
    svg.querySelectorAll(".t-prop").forEach(g => g.classList.toggle("on", r.ps.has(g.dataset.p)));
    svg.querySelectorAll(".t-cur").forEach(g => g.classList.toggle("on", g.dataset.c === curId ||
      (sel && sel.t === "p" && T.currents.some(c => c.id === g.dataset.c && c.works.some(id => r.ws.has(id))))));
    const els = svg.querySelectorAll(".t-edge");
    els.forEach((e, i) => e.classList.toggle("on", r.es.has(i)));
  }

  function renderPanel() {
    const sel = pinned;
    if (!sel) { tp.innerHTML = `<p class="muted">Clicca una proposizione (anello esterno), uno studio (puntini) o una corrente (anello interno) per vedere come sono collegati.</p>`; return; }
    const btnW = id => `<button class="tl" data-w="${esc(id)}"><b>${esc(short(wById.get(id)))}</b> <span>${esc(wById.get(id).title)}</span></button>`;
    const btnP = (id, k) => `<button class="tl" data-p="${esc(id)}" style="--rc:${STANCE[k].c}"><b>${STANCE[k].label}</b> ${esc(propById.get(id).short)}</button>`;
    if (sel.t === "p") {
      const p = propById.get(sel.id);
      const sect = (k, title) => p[k].length ? `<h3 style="color:${STANCE[k].c}">${title} (${p[k].length})</h3><div class="tlist">${p[k].map(btnW).join("")}</div>` : "";
      tp.innerHTML = `<div class="ph"><strong>Proposizione</strong><button class="pc" data-close aria-label="Chiudi">×</button></div>
        <p class="claim">${esc(p.text)}</p>
        ${sect("sup", "Sostenuta da")}${sect("att", "Contestata da")}${sect("qual", "Sfumata / discussa da")}
        ${p.att.length ? "" : `<p class="muted">Nessuno studio fra quelli registrati la contesta.</p>`}`;
    } else if (sel.t === "w") {
      const w = wById.get(sel.id), es = propsOf[sel.id] || [];
      tp.innerHTML = `<div class="ph"><strong>${esc(short(w))}</strong> · ${esc(w.title)}<button class="pc" data-close aria-label="Chiudi">×</button></div>
        <p class="cite">${esc(citation(w))}</p>
        <div class="pbtns"><button data-tl="${esc(w.id)}">Mostra nella timeline</button></div>
        <h3>Corrente: ${esc(curOf[w.id].name)}</h3>
        <h3>Posizione rispetto alle proposizioni</h3>
        ${es.length ? `<div class="tlist">${es.map(e => btnP(e.p, e.k)).join("")}</div>` : `<p class="muted">Nessuna proposizione registrata per questo studio.</p>`}`;
    } else {
      const c = curById.get(sel.id);
      tp.innerHTML = `<div class="ph"><strong style="color:${c.color}">${esc(c.name)}</strong><button class="pc" data-close aria-label="Chiudi">×</button></div>
        <p class="claim">${esc(c.desc)}</p>
        <h3>Studi (${c.works.length})</h3><div class="tlist">${c.works.map(btnW).join("")}</div>`;
    }
  }

  const target = e => {
    const g = e.target.closest("[data-w],[data-p],[data-c]");
    if (!g || g.classList.contains("t-edge") || g.classList.contains("t-branch")) return null;
    return g.dataset.w ? { t: "w", id: g.dataset.w } : g.dataset.p ? { t: "p", id: g.dataset.p } : { t: "c", id: g.dataset.c };
  };
  svg.addEventListener("mouseover", e => { const t = target(e); if (!same(t, hover)) { hover = t; paint(); } });
  svg.addEventListener("mouseleave", () => { hover = null; paint(); });
  svg.addEventListener("click", e => {
    const t = target(e);
    pinned = same(t, pinned) ? null : t;
    renderPanel(); paint();
  });
  tp.addEventListener("click", e => {
    if (e.target.closest("[data-close]")) { pinned = null; renderPanel(); paint(); return; }
    const tl = e.target.closest("[data-tl]");
    if (tl) { openInTimeline(tl.dataset.tl); return; }
    const b = e.target.closest("[data-w],[data-p]");
    if (!b) return;
    pinned = b.dataset.w ? { t: "w", id: b.dataset.w } : { t: "p", id: b.dataset.p };
    renderPanel(); paint();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("view-tree") && pinned) { pinned = null; renderPanel(); paint(); }
  });

  // ---- cambio vista ----
  function setView(v, keep) {
    document.body.classList.toggle("view-tree", v === "tree");
    $("tab-timeline").classList.toggle("on", v !== "tree");
    $("tab-tree").classList.toggle("on", v === "tree");
    $("tab-timeline").setAttribute("aria-selected", v !== "tree");
    $("tab-tree").setAttribute("aria-selected", v === "tree");
    if (!keep) history.replaceState(null, "", v === "tree" ? "#albero" : location.pathname + location.search);
    if (v !== "tree") { applySelection(); updateViewport(); }
    else { const w = document.querySelector(".treewrap"); w.scrollLeft = (w.scrollWidth - w.clientWidth) / 2; }
  }
  function openInTimeline(id) {
    setView("timeline");
    if (!document.querySelector(`.item[data-id="${CSS.escape(id)}"]`)) resetBtn.click();
    selected = id;
    applySelection();
    centerOn(id);
    $("scroller").scrollIntoView({ block: "center", behavior: "smooth" });
  }
  $("tab-timeline").addEventListener("click", () => setView("timeline"));
  $("tab-tree").addEventListener("click", () => setView("tree"));
  window.addEventListener("hashchange", () => setView(location.hash === "#albero" ? "tree" : "timeline", true));

  build();
  renderPanel();
  setView(location.hash === "#albero" ? "tree" : "timeline", true);
})();
