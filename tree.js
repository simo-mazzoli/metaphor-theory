// Vista "Albero teorico": tre colonne (correnti → studi → proposizioni) con focus sulla selezione.
(function () {
  const T = window.TREE;
  const STANCE = {
    sup: { c: "#00a389", label: "sostiene" },
    att: { c: "#e0314b", label: "contesta" },
    qual: { c: "#8a8fb0", label: "sfuma / discute" }
  };
  const wById = new Map(base.map(w => [w.id, w]));
  const root = $("tcols"), lines = $("tlines"), tp = $("treePanel");
  const search = $("tsearch"), showAll = $("tall"), resetT = $("treset");

  // ---- modello ----
  T.currents.forEach(c => { c.works = c.works.filter(id => wById.has(id)).sort((a, b) => wById.get(a).year - wById.get(b).year); });
  const curOf = {};
  T.currents.forEach(c => c.works.forEach(id => { curOf[id] = c; }));
  const curById = new Map(T.currents.map(c => [c.id, c]));
  const propById = new Map(T.props.map(p => [p.id, p]));
  const edges = [];
  T.props.forEach(p => ["sup", "att", "qual"].forEach(k => {
    p[k] = (p[k] || []).filter(id => wById.has(id));
    p[k].forEach(id => edges.push({ p: p.id, w: id, k }));
  }));
  const propsOf = {};
  edges.forEach(e => (propsOf[e.w] = propsOf[e.w] || []).push(e));
  const txt = {};
  base.forEach(w => { txt[w.id] = (w.author + " " + w.title + " " + (w.summary || "")).toLowerCase(); });
  T.props.forEach(p => { txt[p.id] = (p.short + " " + p.text).toLowerCase(); });

  // ---- costruzione ----
  function build() {
    $("listC").innerHTML = T.currents.map(c =>
      `<button class="rc" data-c="${c.id}" style="--k:${c.color}"><i></i><span>${esc(c.name)}</span><small>${c.works.length}</small></button>`).join("");
    $("listW").innerHTML = T.currents.map(c => `
      <div class="grp" data-g="${c.id}" style="--k:${c.color}">
        <div class="gh"><i></i>${esc(c.name)}</div>
        ${c.works.map(id => { const w = wById.get(id);
          return `<button class="rw${propsOf[id] ? "" : " none"}" data-w="${id}"><b>${esc(short(w))}</b><span>${esc(w.title)}</span><em class="badge"></em></button>`; }).join("")}
      </div>`).join("");
    $("listP").innerHTML = T.themes.map(th => `
      <div class="thm" data-th="${th.id}">
        <div class="gh">${esc(th.name)}</div>
        ${T.props.filter(p => p.theme === th.id).map(p => `
          <button class="rp ${p.att.length ? "contested" : "free"}" data-p="${p.id}">
            <span class="ring"></span>
            <span class="ptxt"><b>${esc(p.short)}</b>
              <span class="cnt"><u class="s">+${p.sup.length}</u>${p.att.length ? ` <u class="a">−${p.att.length}</u>` : ""}${p.qual.length ? ` <u class="q">~${p.qual.length}</u>` : ""}</span>
              <em class="badge"></em>
              <span class="ptext">${esc(p.text)}</span></span>
          </button>`).join("")}
      </div>`).join("");
  }

  // ---- selezione ----
  let sel = null;
  const same = (a, b) => a && b && a.t === b.t && a.id === b.id;
  function related() {
    const ws = new Set(), ps = new Set(), cs = new Set(), es = new Set();
    if (!sel) return { ws, ps, cs, es };
    if (sel.t === "p") {
      ps.add(sel.id);
      edges.forEach((e, i) => { if (e.p === sel.id) { ws.add(e.w); es.add(i); cs.add(curOf[e.w].id); } });
    } else if (sel.t === "w") {
      ws.add(sel.id); cs.add(curOf[sel.id].id);
      edges.forEach((e, i) => { if (e.w === sel.id) { ps.add(e.p); es.add(i); } });
    } else {
      cs.add(sel.id);
      curById.get(sel.id).works.forEach(id => ws.add(id));
      edges.forEach((e, i) => { if (ws.has(e.w)) { ps.add(e.p); es.add(i); } });
    }
    return { ws, ps, cs, es };
  }

  function apply() {
    const r = related();
    const term = search.value.trim().toLowerCase();
    const focus = !!sel, all = showAll.checked;
    root.classList.toggle("focus", focus);
    const decide = (id, rel) => {
      const match = !term || txt[id].includes(term);
      const hide = !match || (focus && !all && !rel);
      return { hide, dim: focus && all && !rel };
    };
    root.querySelectorAll(".rw").forEach(b => {
      const id = b.dataset.w, d = decide(id, r.ws.has(id));
      b.classList.toggle("hide", d.hide); b.classList.toggle("dim", d.dim);
      b.classList.toggle("on", r.ws.has(id)); b.classList.toggle("sel", sel?.t === "w" && sel.id === id);
      const bd = b.querySelector(".badge");
      const e = sel?.t === "p" ? edges.find(x => x.p === sel.id && x.w === id) : null;
      bd.textContent = e ? STANCE[e.k].label : ""; bd.style.setProperty("--b", e ? STANCE[e.k].c : "transparent");
    });
    root.querySelectorAll(".rp").forEach(b => {
      const id = b.dataset.p, d = decide(id, r.ps.has(id));
      b.classList.toggle("hide", d.hide); b.classList.toggle("dim", d.dim);
      b.classList.toggle("on", r.ps.has(id)); b.classList.toggle("sel", sel?.t === "p" && sel.id === id);
      b.classList.toggle("open", focus && r.ps.has(id));
      const bd = b.querySelector(".badge");
      const e = sel?.t === "w" ? edges.find(x => x.w === sel.id && x.p === id) : null;
      bd.textContent = e ? STANCE[e.k].label : ""; bd.style.setProperty("--b", e ? STANCE[e.k].c : "transparent");
    });
    root.querySelectorAll(".rc").forEach(b => {
      const on = r.cs.has(b.dataset.c);
      b.classList.toggle("on", on); b.classList.toggle("dim", focus && !on);
      b.classList.toggle("sel", sel?.t === "c" && sel.id === b.dataset.c);
    });
    root.querySelectorAll(".grp,.thm").forEach(g => g.classList.toggle("hide", !g.querySelector("button:not(.hide)")));
    resetT.hidden = !(sel || term);
    renderPanel();
    requestAnimationFrame(drawLines);
  }

  function drawLines() {
    lines.innerHTML = "";
    if (!sel || window.innerWidth < 900 || !document.body.classList.contains("view-tree")) return;
    const rc = root.getBoundingClientRect();
    lines.setAttribute("width", root.clientWidth);
    lines.setAttribute("height", root.scrollHeight);
    const r = related();
    const pos = (elm, side) => {
      const b = elm.getBoundingClientRect();
      return [(side === "r" ? b.right : b.left) - rc.left, b.top + b.height / 2 - rc.top];
    };
    const vis = elm => elm && !elm.classList.contains("hide") && elm.offsetParent !== null;
    const curve = (a, b, col, w, dash, op) => {
      const dx = Math.max(30, (b[0] - a[0]) * 0.5);
      return `<path d="M${a[0]} ${a[1]}C${a[0] + dx} ${a[1]} ${b[0] - dx} ${b[1]} ${b[0]} ${b[1]}" fill="none" stroke="${col}" stroke-width="${w}" ${dash ? 'stroke-dasharray="4 3"' : ""} opacity="${op}" stroke-linecap="round"/>`;
    };
    let out = "";
    r.ws.forEach(id => {
      const w = root.querySelector(`.rw[data-w="${id}"]`), c = root.querySelector(`.rc[data-c="${curOf[id].id}"]`);
      if (vis(w) && c) out += curve(pos(c, "r"), pos(w, "l"), curOf[id].color, 1.4, false, .45);
    });
    edges.forEach((e, i) => {
      if (!r.es.has(i)) return;
      const w = root.querySelector(`.rw[data-w="${e.w}"]`), p = root.querySelector(`.rp[data-p="${e.p}"]`);
      if (vis(w) && vis(p)) out += curve(pos(w, "r"), pos(p, "l"), STANCE[e.k].c, 2, e.k === "qual", .9);
    });
    lines.innerHTML = out;
  }

  function renderPanel() {
    if (!sel) { tp.innerHTML = `<p class="muted">Seleziona una proposizione, uno studio o una corrente per vedere i collegamenti. Le proposizioni sono
      formulate qui in modo sintetico; le posizioni (sostiene / contesta / sfuma) sono una lettura interpretativa.</p>`; return; }
    if (sel.t === "w") {
      const w = wById.get(sel.id);
      tp.innerHTML = `<div class="ph"><strong>${esc(short(w))}</strong> · ${esc(w.title)}<button class="pc" data-close aria-label="Chiudi">×</button></div>
        <p class="cite">${esc(citation(w))}</p>
        <p class="claim sm">${esc(w.summary)}</p>
        <div class="pbtns"><button data-tl="${esc(w.id)}">Mostra nella timeline</button></div>
        ${propsOf[sel.id] ? "" : `<p class="muted">Nessuna proposizione registrata per questo studio.</p>`}`;
    } else if (sel.t === "p") {
      const p = propById.get(sel.id);
      tp.innerHTML = `<div class="ph"><strong>Proposizione</strong> · ${esc(T.themes.find(t => t.id === p.theme).name)}<button class="pc" data-close aria-label="Chiudi">×</button></div>
        <p class="claim">${esc(p.text)}</p>
        <p class="muted">${p.sup.length} studi la sostengono${p.att.length ? `, ${p.att.length} la contestano` : ", nessuno fra quelli registrati la contesta"}${p.qual.length ? `, ${p.qual.length} la sfumano o la discutono` : ""}.</p>`;
    } else {
      const c = curById.get(sel.id);
      tp.innerHTML = `<div class="ph"><strong style="color:${c.color}">${esc(c.name)}</strong><button class="pc" data-close aria-label="Chiudi">×</button></div>
        <p class="claim sm">${esc(c.desc)}</p>`;
    }
  }

  root.addEventListener("click", e => {
    const b = e.target.closest("button[data-w],button[data-p],button[data-c]");
    if (!b) return;
    const t = b.dataset.w ? { t: "w", id: b.dataset.w } : b.dataset.p ? { t: "p", id: b.dataset.p } : { t: "c", id: b.dataset.c };
    sel = same(t, sel) ? null : t;
    apply();
    if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start" });
  });
  tp.addEventListener("click", e => {
    if (e.target.closest("[data-close]")) { sel = null; apply(); return; }
    const tl = e.target.closest("[data-tl]");
    if (tl) openInTimeline(tl.dataset.tl);
  });
  search.addEventListener("input", apply);
  showAll.addEventListener("change", apply);
  resetT.addEventListener("click", () => { sel = null; search.value = ""; apply(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("view-tree") && sel) { sel = null; apply(); }
  });
  window.addEventListener("resize", () => requestAnimationFrame(drawLines));

  // ---- cambio vista ----
  function setView(v, keep) {
    document.body.classList.toggle("view-tree", v === "tree");
    $("tab-timeline").classList.toggle("on", v !== "tree");
    $("tab-tree").classList.toggle("on", v === "tree");
    $("tab-timeline").setAttribute("aria-selected", v !== "tree");
    $("tab-tree").setAttribute("aria-selected", v === "tree");
    if (!keep) history.replaceState(null, "", v === "tree" ? "#albero" : location.pathname + location.search);
    if (v !== "tree") { applySelection(); updateViewport(); }
    else requestAnimationFrame(drawLines);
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
  apply();
  setView(location.hash === "#albero" ? "tree" : "timeline", true);
})();
