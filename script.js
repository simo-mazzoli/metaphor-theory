const STORE = "metaphor-theory-local-v1";
const base = window.WORKS.map((w, i) => ({ type: "paper", id: w.id || "w" + i, ...w }));
let local = [];
try { local = JSON.parse(localStorage.getItem(STORE) || "[]"); } catch (e) { local = []; }

const $ = id => document.getElementById(id);
const tl = $("timeline"), filters = $("filters"), search = $("search"), empty = $("empty");
const scroller = $("scroller"), form = $("addForm"), areaSel = $("f-area");
const statusSel = $("statusSel"), theorySel = $("theorySel"), authorSel = $("authorSel"), groupSel = $("groupSel"), resetBtn = $("reset");
const linksSvg = $("links"), panel = $("panel");
let active = null, activeTheory = "", activeAuthor = "", activeStatus = "", activeGroup = "", selected = null;

const REL = {
  develops: { c: "#6c5ce7", fwd: "develops", back: "developed by" },
  criticizes: { c: "#e0314b", fwd: "criticizes", back: "criticized by" },
  applies: { c: "#00a389", fwd: "applies / tests", back: "applied by" },
  engages: { c: "#e08a00", fwd: "engages with", back: "engaged by" }
};

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const safeUrl = u => /^https?:\/\//i.test(u || "") ? u : "";
const all = () => [...base, ...local].sort((a, b) => a.year - b.year);
const byId = id => all().find(w => w.id === id);
const tagList = () => [...new Set(all().flatMap(w => w.tags))].sort();
const color = t => `var(--c${tagList().indexOf(t) % 7})`;
const save = () => localStorage.setItem(STORE, JSON.stringify(local));
const PSTORE = "metaphor-theory-personal-v1";
let personal = {};
try { personal = JSON.parse(localStorage.getItem(PSTORE) || "{}") || {}; } catch (e) { personal = {}; }
const savePersonal = () => localStorage.setItem(PSTORE, JSON.stringify(personal));
const STATUS = { "da-leggere": "to read", "in-lettura": "reading", "letto": "read" };

// ---- groups (user collections, stored in this browser) ----
const GSTORE = "metaphor-theory-groups-v1";
let G = { list: [], assign: {} };
try {
  const g = JSON.parse(localStorage.getItem(GSTORE) || "null");
  if (g && Array.isArray(g.list)) G = { list: g.list, assign: g.assign && typeof g.assign === "object" ? g.assign : {} };
} catch (e) {}
const saveG = () => localStorage.setItem(GSTORE, JSON.stringify(G));
const gOf = id => (G.assign[id] || []).map(gid => G.list.find(g => g.id === gid)).filter(Boolean);
const ICON_X = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

// ---- citazioni e BibTeX ----
const MULTI = ["Beigman Klebanov", "Van Petten"];
function splitName(n) {
  if (/ Group$/.test(n)) return { corp: n };
  let jr = "";
  n = n.replace(/\s+(Jr\.?)$/, (_, j) => { jr = j; return ""; });
  for (const m of MULTI) if (n.endsWith(" " + m)) return { fam: m, giv: n.slice(0, -m.length - 1), jr };
  const t = n.split(/\s+/);
  return t.length === 1 ? { fam: t[0], giv: "", jr } : { fam: t.pop(), giv: t.join(" "), jr };
}
const bibName = n => {
  const x = splitName(n);
  return x.corp ? `{${x.corp}}` : [x.fam, x.jr, x.giv].filter(Boolean).join(", ");
};
const isEditor = w => /\(eds?\.\)/.test(w.author || "");
const hasEtAl = w => /\bet al\.?/.test(w.author || "");
const bibtexEsc = t => String(t ?? "").replace(/([&%$#_])/g, "\\$1");

function bibtex(w) {
  const b = w.bib || { t: "misc" };
  const names = authorNames(w).map(bibName);
  if (names.length && hasEtAl(w)) names.push("others");
  const f = [];
  const add = (k, v) => v && f.push(`  ${k} = {${bibtexEsc(v)}}`);
  if (names.length) f.push(`  ${isEditor(w) ? "editor" : "author"} = {${names.join(" and ")}}`);
  add("title", w.title);
  f.push(`  year = {${w.year}}`);
  const pages = (b.pp || "").replace("–", "--");
  if (b.t === "article") { add("journal", b.cont); add("volume", b.vol); add("number", b.iss); add("pages", pages); }
  if (b.t === "incollection" || b.t === "inproceedings") { add("booktitle", b.cont); add("editor", b.ed); add("pages", pages); add("publisher", b.pub); }
  if (b.t === "book") { if (b.ed && !isEditor(w)) add("editor", b.ed); add("publisher", b.pub); add("series", b.series); }
  if (b.t === "misc") add("note", b.note || w.source);
  add("doi", b.doi);
  if (w.type === "nota") add("note", w.summary);
  const type = { article: "article", incollection: "incollection", inproceedings: "inproceedings", book: "book" }[b.t] || "misc";
  return `@${type}{${w.id},\n${f.join(",\n")}\n}`;
}

function citation(w) {
  const b = w.bib || {};
  const au = authorNames(w).join(", ").replace(/, ([^,]+)$/, " & $1") + (hasEtAl(w) ? " et al." : "") + (isEditor(w) ? (/\(eds\./.test(w.author) ? " (eds.)" : " (ed.)") : "");
  let v = "";
  if (b.t === "article") v = `${b.cont}${b.vol ? ", " + b.vol : ""}${b.iss ? "(" + b.iss + ")" : ""}${b.pp ? ", " + b.pp : ""}`;
  else if (b.t === "incollection" || b.t === "inproceedings")
    v = `In ${b.ed ? b.ed + (/ and /.test(b.ed) ? " (eds.), " : " (ed.), ") : ""}${b.cont}${b.pp ? " (pp. " + b.pp + ")" : ""}${b.pub ? ". " + b.pub : ""}`;
  else if (b.t === "book") v = b.pub || w.source || "";
  else v = b.note || w.source || "";
  const t = /[.?!]$/.test(w.title) ? w.title : w.title + ".";
  return `${au ? au + " " : ""}(${w.year}). ${t} ${v}${v && !/[.?!]$/.test(v) ? "." : ""}${b.doi ? " https://doi.org/" + b.doi : ""}`.replace(/\s+/g, " ").trim();
}

async function copyText(text, btn) {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copied!"; }
  catch { prompt("Copy the text:", text); }
  setTimeout(() => { btn.textContent = old; }, 1500);
}

const short = w => {
  const n = authorNames(w).map(x => x.replace(/\s+Jr\.?$/, "").split(" ").pop());
  const who = !n.length ? "Note" : n.length === 1 ? (/et al\.?/.test(w.author) ? n[0] + " et al." : n[0]) : n.length === 2 ? n.join(" & ") : n[0] + " et al.";
  return `${who} ${w.year < 0 ? -w.year + " BCE" : w.year}`;
};

const authorNames = w => w.type === "nota" || !w.author ? [] :
  w.author.replace(/\(eds?\.\)/g, "").replace(/\s+et al\.?/g, "")
    .split(/\s*(?:,|&)\s*/).map(x => x.trim()).filter(Boolean);
const surname = n => n.replace(/\s+Jr\.?$/, "").split(/\s+/).pop();

// relazioni: uscenti (w.rel) ed entranti (altre voci che puntano a w)
function relations(id) {
  const out = [], inc = [];
  const items = all();
  const me = items.find(w => w.id === id);
  (me?.rel || []).forEach(([to, type]) => { const t = items.find(w => w.id === to); if (t) out.push({ w: t, type }); });
  items.forEach(w => (w.rel || []).forEach(([to, type]) => { if (to === id) inc.push({ w, type }); }));
  return { out, inc };
}

// ---------- filters ----------
function renderFilters() {
  const tags = tagList();
  if (active && !tags.includes(active)) active = null;
  filters.innerHTML = [`<button class="chip${!active ? " on" : ""}" data-tag="">All</button>`,
    ...tags.map(t => `<button class="chip${t === active ? " on" : ""}" style="--c:${color(t)}" data-tag="${esc(t)}">${esc(t)}</button>`)
  ].join("");
  renderSelects();
  renderGroups();
  const cur = areaSel.value;
  areaSel.innerHTML = tags.map(t => `<option>${esc(t)}</option>`).join("") + `<option value="__new">Other area…</option>`;
  if (cur) areaSel.value = cur;
}

function renderSelects() {
  const th = {}, au = {};
  all().forEach(w => {
    if (w.theory) th[w.theory] = (th[w.theory] || 0) + 1;
    authorNames(w).forEach(n => au[n] = (au[n] || 0) + 1);
  });
  const ths = Object.keys(th).sort((a, b) => a.localeCompare(b, "en"));
  const aus = Object.keys(au).sort((a, b) => surname(a).localeCompare(surname(b), "en") || a.localeCompare(b, "en"));
  if (activeTheory && !th[activeTheory]) activeTheory = "";
  if (activeAuthor && !au[activeAuthor]) activeAuthor = "";
  theorySel.innerHTML = `<option value="">All theories</option>` +
    ths.map(t => `<option value="${esc(t)}">${esc(t)} (${th[t]})</option>`).join("");
  authorSel.innerHTML = `<option value="">All authors</option>` +
    aus.map(n => `<option value="${esc(n)}">${esc(n)} (${au[n]})</option>`).join("");
  theorySel.value = activeTheory;
  authorSel.value = activeAuthor;
  $("theoryList").innerHTML = ths.map(t => `<option value="${esc(t)}">`).join("");
}

const matches = (w, q) =>
  (!active || w.tags.includes(active)) &&
  (!activeTheory || w.theory === activeTheory) &&
  (!activeAuthor || authorNames(w).includes(activeAuthor)) &&
  (!activeGroup || (activeGroup === "__none" ? !gOf(w.id).length : (G.assign[w.id] || []).includes(activeGroup))) &&
  (!activeStatus || (personal[w.id]?.status || "") === activeStatus) &&
  (!q || (w.author + " " + w.title + " " + (w.summary || "")).toLowerCase().includes(q));

// ---------- groups: filter + manager ----------
function renderGroups() {
  const cnt = {};
  const items = all();
  items.forEach(w => (G.assign[w.id] || []).forEach(g => { cnt[g] = (cnt[g] || 0) + 1; }));
  const none = items.filter(w => !(G.assign[w.id] || []).length).length;
  if (activeGroup && activeGroup !== "__none" && !G.list.some(g => g.id === activeGroup)) activeGroup = "";
  groupSel.innerHTML = `<option value="">All groups</option>` +
    G.list.map(g => `<option value="${esc(g.id)}">${esc(g.name)} (${cnt[g.id] || 0})</option>`).join("") +
    (G.list.length ? `<option value="__none">Not in any group (${none})</option>` : "");
  groupSel.value = activeGroup;
  $("groupMgr").innerHTML = G.list.length
    ? G.list.map(g => `<div class="grow" style="--g:var(--c${g.ci})"><i></i><input data-gren="${esc(g.id)}" value="${esc(g.name)}" aria-label="Group name">
        <span class="muted">${cnt[g.id] || 0}</span><button type="button" class="gdel" data-gdel="${esc(g.id)}" aria-label="Delete group">${ICON_X}</button></div>`).join("")
    : `<p class="muted">No groups yet. Open a work and create one under “Groups”.</p>`;
}

// ---------- timeline: vertical, winding line ----------
const BAND = 112, PAD = 62;       // BAND = distance between two rows (= 2 x U-turn radius)
let dirty = false, hovered = null, lastW = 0, hoverT = 0;

// Boustrophedon: left→right, U-turn, right→left, U-turn… ; badges alternate above/below the line.
function geometry(n) {
  const W = Math.max(280, tl.clientWidth || 800);
  const target = W < 640 ? 66 : W < 900 ? 86 : 100;
  const perRow = Math.max(2, Math.floor((W + 4) / target) - 1);
  const cw = (W + 4) / (perRow + 1);              // column pitch
  const xL = cw - 2, xR = W - cw + 2, R = BAND / 2;
  const rows = Math.max(1, Math.ceil(n / perRow));
  const H = PAD * 2 + (rows - 1) * BAND;
  const pos = i => {
    const r = Math.floor(i / perRow), k = i % perRow, dir = r % 2 ? -1 : 1;
    return { x: dir > 0 ? xL + k * cw : xR - k * cw, y: PAD + r * BAND, r };
  };
  let d = `M${xL.toFixed(1)} ${PAD}`;
  for (let r = 0; r < rows; r++) {
    const y = PAD + r * BAND, dir = r % 2 ? -1 : 1, last = r === rows - 1;
    if (last) {
      const cnt = n - r * perRow || perRow;
      const xe = dir > 0 ? xL + (cnt - 1) * cw : xR - (cnt - 1) * cw;
      d += `L${xe.toFixed(1)} ${y}`;
    } else {
      const xe = dir > 0 ? xR : xL;
      d += `L${xe.toFixed(1)} ${y}A${R} ${R} 0 0 ${dir > 0 ? 1 : 0} ${xe.toFixed(1)} ${y + BAND}`;
    }
  }
  return { W, H, pos, bw: Math.round(2 * cw - 34), d };
}

function render() {
  const q = search.value.trim().toLowerCase();
  const list = all().filter(w => matches(w, q));
  if (selected && !list.some(w => w.id === selected)) selected = null;
  const g = geometry(list.length);
  lastW = tl.clientWidth;
  hovered = null;
  tl.style.height = g.H + "px";
  linksSvg.setAttribute("width", g.W);
  linksSvg.setAttribute("height", g.H);
  linksSvg.innerHTML = `<path d="${g.d}"/>`;
  tl.querySelectorAll(".vi").forEach(n => n.remove());
  tl.classList.remove("focus");
  tl.insertAdjacentHTML("beforeend", list.map((w, i) => {
    const { x, y } = g.pos(i);
    const isNote = w.type === "nota";
    const who = isNote ? "Note" : short(w).replace(/\s+(\d+(\sBCE)?)$/, "");
    const st = personal[w.id]?.status;
    const mark = (st === "letto" ? "✓" : st === "in-lettura" ? "◐" : st === "da-leggere" ? "○" : "") + (personal[w.id]?.note ? "✎" : "");
    return `<li class="vi ${i % 2 ? "b" : "a"}${isNote ? " note" : ""}" data-id="${esc(w.id)}" style="--c:${color(w.tags[0])};top:${y}px;left:${x.toFixed(1)}px;--bw:${g.bw}px">
      <i class="vdot"></i>
      <button type="button" class="vb" title="${esc(short(w) + " — " + w.title)}">
        <span class="l1"><b class="vyr">${esc(w.label || w.year)}</b><span class="vau">${esc(who)}</span>${gOf(w.id).map(gr => `<em class="vg" style="--g:var(--c${gr.ci})" title="${esc(gr.name)}"></em>`).join("")}${mark ? `<em class="vs">${mark}</em>` : ""}</span>
        <span class="vt">${esc(w.title)}</span>
      </button></li>`;
  }).join(""));
  empty.hidden = list.length > 0;
  resetBtn.hidden = !(active || activeTheory || activeAuthor || activeStatus || activeGroup || q);
  applySelection();
}

// hover: highlight related works
function setHover(it) {
  tl.querySelectorAll(".rel,.hov").forEach(n => n.classList.remove("rel", "hov"));
  tl.classList.toggle("focus", !!it);
  if (!it) return;
  it.classList.add("hov");
  const r = relations(it.dataset.id);
  [...r.out, ...r.inc].forEach(x => tl.querySelector(`.vi[data-id="${CSS.escape(x.w.id)}"]`)?.classList.add("rel"));
}
tl.addEventListener("pointerover", e => {
  if (e.pointerType === "touch") return;
  const it = e.target.closest && e.target.closest(".vi");
  clearTimeout(hoverT);
  if (it === hovered) return;
  if (it) { hovered = it; setHover(it); }
  else hoverT = setTimeout(() => { hovered = null; setHover(null); }, 90);   // small grace so crossing a gap doesn't flash
});
tl.addEventListener("pointerleave", () => { clearTimeout(hoverT); hovered = null; setHover(null); });

// ---------- popup with the work's details ----------
function select(id) { selected = id; applySelection(); }
function centerOn(id) {
  const el = tl.querySelector(`.vi[data-id="${CSS.escape(id)}"]`);
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2, behavior: "smooth" });
}
const visibleIds = () => new Set([...tl.querySelectorAll(".vi")].map(i => i.dataset.id));

function applySelection() {
  tl.querySelectorAll(".sel").forEach(n => n.classList.remove("sel"));
  if (!selected) { if (panel.open) panel.close(); return; }
  tl.querySelector(`.vi[data-id="${CSS.escape(selected)}"]`)?.classList.add("sel");
  refreshPanel();
  if (!panel.open) panel.showModal();
}
const refreshPanel = () => selected && renderPanel(relations(selected), visibleIds());

function renderPanel(r, visible) {
  const me = byId(selected);
  const p = personal[selected] || {};
  const isNote = me.type === "nota";
  const url = safeUrl(me.link);
  const mine = new Set(G.assign[selected] || []);
  const row = (x, label) => `<button class="pl" data-go="${esc(x.w.id)}" style="--rc:${REL[x.type]?.c || "#999"}">
      <b>${label}</b> ${esc(short(x.w))} <span>${esc(x.w.title.length > 60 ? x.w.title.slice(0, 58) + "…" : x.w.title)}</span>${visible.has(x.w.id) ? "" : " <i>(filtered out)</i>"}</button>`;
  const lines = [
    ...r.out.map(x => row(x, "→ " + REL[x.type].fwd)),
    ...r.inc.map(x => row(x, "← " + REL[x.type].back))
  ];
  const t = color(me.tags[0]);
  panel.innerHTML = `<div class="dlg">
    <button class="pc" aria-label="Close">${ICON_X}</button>
    <p class="author">${isNote ? "Note" : esc(me.author)}${p.status ? ` <span class="st st-${esc(p.status)}">${STATUS[p.status] || ""}</span>` : ""}${me.local ? ' <span class="mine">yours</span>' : ""}</p>
    ${me.theory ? `<p class="theory" style="--t:${t}">◆ ${esc(me.theory)}</p>` : ""}
    <h2 class="dtitle" style="--t:${t}">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(me.title)}</a>` : esc(me.title)}</h2>
    ${isNote && me.author ? `<p class="source">${esc(me.author)}</p>` : ""}
    ${me.source ? `<p class="source">${esc(me.source)}</p>` : ""}
    <p class="dsum">${esc(me.summary)}</p>
    <p class="tags">${me.tags.map(x => `<span style="--t:${color(x)}">${esc(x)}</span>`).join("")}</p>

    <h3>Groups</h3>
    ${G.list.length ? `<div class="gchips">${G.list.map(g => `<label class="gchip" style="--g:var(--c${g.ci})"><input type="checkbox" data-grp="${esc(g.id)}"${mine.has(g.id) ? " checked" : ""}><span>${esc(g.name)}</span></label>`).join("")}</div>` : ""}
    <form id="gnew" class="gnew" autocomplete="off"><input id="gnew-name" maxlength="60" placeholder="${G.list.length ? "New group…" : "Create your first group…"}" aria-label="New group name"><button type="submit">Add &amp; assign</button></form>

    <div class="pgrid">
      <div>
        <h3>Citation</h3>
        <p class="cite">${esc(citation(me))}</p>
        <div class="pbtns">
          <button data-act="cite">Copy citation</button>
          <button data-act="bib">Copy BibTeX</button>
          ${url ? `<a class="btnlink" href="${esc(url)}" target="_blank" rel="noopener">Open DOI ↗</a>` : ""}
        </div>
      </div>
      <div>
        <h3>Your notes <span class="muted">(this browser only)</span></h3>
        <select id="p-status" aria-label="Reading status">
          <option value="">Reading status…</option>
          ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${p.status === k ? " selected" : ""}>${v}</option>`).join("")}
        </select>
        <textarea id="p-note" rows="3" placeholder="Personal notes on this work…">${esc(p.note || "")}</textarea>
      </div>
    </div>
    <h3>Links</h3>
    ${lines.length ? `<div class="plist">${lines.join("")}</div>` :
      `<p class="muted">No links recorded for this entry.</p>`}
    <p class="legend">${Object.values(REL).map(x => `<span><i style="background:${x.c}"></i>${x.fwd}</span>`).join("")}</p>
    ${me.local ? `<button type="button" class="danger" data-del>Delete this entry</button>` : ""}
  </div>`;
}

function afterGroupChange() {
  saveG(); renderGroups();
  if (activeGroup) { dirty = true; refreshPanel(); } else render();
}

tl.addEventListener("click", e => {
  const it = e.target.closest(".vi");
  if (it) select(it.dataset.id);
});
panel.addEventListener("close", () => {
  selected = null;
  tl.querySelectorAll(".sel").forEach(n => n.classList.remove("sel"));
  if (dirty) { dirty = false; render(); }
});
panel.addEventListener("click", e => {
  if (e.target === panel) { panel.close(); return; }       // click on the backdrop
  const act = e.target.closest("[data-act]");
  if (act && selected) { const w = byId(selected); copyText(act.dataset.act === "bib" ? bibtex(w) : citation(w), act); return; }
  if (e.target.closest(".pc")) { panel.close(); return; }
  if (e.target.closest("[data-del]") && selected) {
    if (!confirm("Delete this entry?")) return;
    const id = selected;
    local = local.filter(x => x.id !== id);
    delete G.assign[id];
    save(); saveG();
    dirty = true; panel.close();
    renderFilters(); updateCount();
    return;
  }
  const g = e.target.closest("[data-go]");
  if (!g) return;
  const id = g.dataset.go;
  if (!tl.querySelector(`.vi[data-id="${CSS.escape(id)}"]`)) { // voce nascosta dai filtri
    active = null; activeTheory = ""; activeAuthor = ""; activeStatus = ""; activeGroup = ""; statusSel.value = ""; search.value = "";
    selected = id; renderFilters(); render();
  } else { selected = id; applySelection(); }
  centerOn(id);
});
panel.addEventListener("change", e => {
  if (e.target.dataset.grp && selected) {
    const cur = new Set(G.assign[selected] || []);
    e.target.checked ? cur.add(e.target.dataset.grp) : cur.delete(e.target.dataset.grp);
    if (cur.size) G.assign[selected] = [...cur]; else delete G.assign[selected];
    afterGroupChange();
    return;
  }
  if (e.target.id === "p-note" && selected) { render(); return; }
  if (e.target.id !== "p-status" || !selected) return;
  personal[selected] = { ...(personal[selected] || {}), status: e.target.value };
  if (!personal[selected].status && !personal[selected].note) delete personal[selected];
  savePersonal(); render();
});
panel.addEventListener("input", e => {
  if (e.target.id !== "p-note" || !selected) return;
  personal[selected] = { ...(personal[selected] || {}), note: e.target.value };
  if (!personal[selected].status && !personal[selected].note) delete personal[selected];
  savePersonal();
});
panel.addEventListener("submit", e => {
  if (e.target.id !== "gnew") return;
  e.preventDefault();
  const name = $("gnew-name").value.trim().slice(0, 60);
  if (!name || !selected) return;
  let g = G.list.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (!g) { g = { id: "g" + Date.now().toString(36), name, ci: G.list.length % 7 }; G.list.push(g); }
  G.assign[selected] = [...new Set([...(G.assign[selected] || []), g.id])];
  afterGroupChange();
});
// group manager (Data panel)
$("groupMgr").addEventListener("change", e => {
  const g = G.list.find(x => x.id === e.target.dataset.gren), v = e.target.value.trim().slice(0, 60);
  if (!g || !v) { renderGroups(); return; }
  g.name = v; saveG(); renderGroups(); render();
});
$("groupMgr").addEventListener("click", e => {
  const b = e.target.closest("[data-gdel]");
  if (!b) return;
  const g = G.list.find(x => x.id === b.dataset.gdel);
  if (!g || !confirm(`Delete the group “${g.name}”? The works themselves stay on the timeline.`)) return;
  G.list = G.list.filter(x => x.id !== g.id);
  Object.keys(G.assign).forEach(k => { G.assign[k] = G.assign[k].filter(x => x !== g.id); if (!G.assign[k].length) delete G.assign[k]; });
  if (activeGroup === g.id) activeGroup = "";
  saveG(); renderGroups(); render();
});

let rt;
window.addEventListener("resize", () => {
  clearTimeout(rt);
  rt = setTimeout(() => { if (tl.clientWidth && tl.clientWidth !== lastW) render(); }, 120);
});

// ---------- controlli ----------
filters.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  active = b.dataset.tag || null;
  renderFilters(); render();
});
search.addEventListener("input", () => render());
theorySel.addEventListener("change", () => { activeTheory = theorySel.value; render(); });
authorSel.addEventListener("change", () => { activeAuthor = authorSel.value; render(); });
statusSel.addEventListener("change", () => { activeStatus = statusSel.value; render(); });
groupSel.addEventListener("change", () => { activeGroup = groupSel.value; render(); });
resetBtn.addEventListener("click", () => {
  active = null; activeTheory = ""; activeAuthor = ""; activeStatus = ""; activeGroup = ""; statusSel.value = ""; search.value = "";
  renderFilters(); render();
});

// ---------- form ----------
const newArea = $("f-newarea");
areaSel.addEventListener("change", () => { newArea.hidden = areaSel.value !== "__new"; });
const typeSel = $("f-type");
typeSel.addEventListener("change", () => {
  const note = typeSel.value === "nota";
  $("l-author").firstChild.textContent = note ? "Reference (opt.) " : "Author ";
  $("f-author").required = !note;
  $("l-summary").firstChild.textContent = note ? "Note text " : "Summary ";
});
form.addEventListener("submit", e => {
  e.preventDefault();
  const v = id => $(id).value.trim();
  const year = parseInt(v("f-year"), 10);
  if (Number.isNaN(year)) return;
  let area = areaSel.value === "__new" ? v("f-newarea") : areaSel.value;
  if (!area) area = "Misc";
  local.push({
    id: "l" + Date.now(), local: true, type: v("f-type"), year,
    label: year < 0 ? `${-year} BCE` : "",
    author: v("f-author"), title: v("f-title"), source: v("f-source"),
    summary: v("f-summary"), tags: [area], link: safeUrl(v("f-link")),
    ...(v("f-theory") ? { theory: v("f-theory") } : {})
  });
  save();
  form.reset(); newArea.hidden = true;
  renderFilters(); render(); updateCount();
  $("addPanel").open = false;
});

// ---------- esporta ----------
const exportBtn = $("export");
function updateCount() {
  $("count").textContent = local.length ? `${local.length} of your entries` : "no entries of your own";
  exportBtn.disabled = !local.length;
}
exportBtn.addEventListener("click", async () => {
  const js = local.map(({ local: _l, ...w }) => "  " + JSON.stringify(w) + ",").join("\n");
  try { await navigator.clipboard.writeText(js); exportBtn.textContent = "Copied!"; }
  catch { prompt("Copy these lines into data.js:", js); }
  setTimeout(() => exportBtn.textContent = "Copy for data.js", 1800);
});

// ---------- dati: backup, import, BibTeX ----------
const download = (name, text, type) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$("bibAll").addEventListener("click", () => {
  const q = search.value.trim().toLowerCase();
  const list = all().filter(w => matches(w, q) && w.type !== "nota");
  download("metaphor-theory.bib", list.map(bibtex).join("\n\n") + "\n", "text/plain");
  $("bibCount").textContent = `${list.length} entries exported`;
});
$("backup").addEventListener("click", () => {
  download("metaphor-theory-backup.json", JSON.stringify({ v: 2, local, personal, groups: G }, null, 1), "application/json");
});
const cleanEntry = x => {
  if (!x || typeof x !== "object" || typeof x.title !== "string" || !Number.isFinite(+x.year) || !Array.isArray(x.tags)) return null;
  const str = v => typeof v === "string" ? v.slice(0, 2000) : "";
  const tags = x.tags.map(str).filter(Boolean).slice(0, 4);
  return { id: str(x.id) || "l" + Date.now() + Math.random().toString(36).slice(2, 6), local: true,
    type: x.type === "nota" ? "nota" : "paper", year: +x.year, label: str(x.label), author: str(x.author), title: str(x.title),
    source: str(x.source), summary: str(x.summary), tags: tags.length ? tags : ["Misc"],
    link: safeUrl(str(x.link)), ...(x.theory ? { theory: str(x.theory) } : {}) };
};
$("restore").addEventListener("change", async e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    const add = (d.local || []).map(cleanEntry).filter(Boolean);
    const ids = new Set(local.map(x => x.id));
    let n = 0;
    add.forEach(x => { if (!ids.has(x.id) && !base.some(b => b.id === x.id)) { local.push(x); n++; } });
    Object.entries(d.personal || {}).forEach(([k, v]) => {
      if (!v || typeof v !== "object") return;
      const e = { status: STATUS[v.status] ? v.status : "", note: typeof v.note === "string" ? v.note.slice(0, 5000) : "" };
      if (e.status || e.note) personal[k] = e;
    });
    if (d.groups && Array.isArray(d.groups.list)) {
      const map = {};
      d.groups.list.forEach(g => {
        if (!g || typeof g.name !== "string" || !g.name.trim()) return;
        const name = g.name.trim().slice(0, 60);
        let x = G.list.find(y => y.name.toLowerCase() === name.toLowerCase());
        if (!x) { x = { id: "g" + Date.now().toString(36) + G.list.length, name, ci: G.list.length % 7 }; G.list.push(x); }
        map[g.id] = x.id;
      });
      Object.entries(d.groups.assign || {}).forEach(([wid, gs]) => {
        if (!Array.isArray(gs)) return;
        const cur = new Set(G.assign[wid] || []);
        gs.forEach(gid => { if (map[gid]) cur.add(map[gid]); });
        if (cur.size) G.assign[wid] = [...cur];
      });
      saveG();
    }
    save(); savePersonal(); renderFilters(); render(); updateCount();
    alert(`Imported ${n} new entries and your personal notes.`);
  } catch { alert("Invalid file."); }
});

// ---------- proposta al repository (issue GitHub precompilata) ----------
$("propose").addEventListener("click", () => {
  if (!form.reportValidity()) return;
  const v = id => $(id).value.trim();
  const year = parseInt(v("f-year"), 10);
  const area = areaSel.value === "__new" ? (v("f-newarea") || "Misc") : areaSel.value;
  const entry = { year, author: v("f-author"), title: v("f-title"), source: v("f-source"),
    ...(v("f-theory") ? { theory: v("f-theory") } : {}), tags: [area], summary: v("f-summary"), link: safeUrl(v("f-link")) };
  if (v("f-type") === "nota") entry.type = "nota";
  const body = "Proposed new entry for the timeline (to paste into `data.js`):\n\n```js\n  " + JSON.stringify(entry) + ",\n```\n";
  const url = "https://github.com/simo-mazzoli/metaphor-theory/issues/new?title=" +
    encodeURIComponent("New entry: " + entry.title.slice(0, 80)) + "&body=" + encodeURIComponent(body);
  window.open(url, "_blank", "noopener");
});

renderFilters();
render();
updateCount();
