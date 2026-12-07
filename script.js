const STORE = "metaphor-theory-local-v1";
const base = window.WORKS.map((w, i) => ({ type: "paper", id: w.id || "w" + i, ...w }));
let local = [];
try { local = JSON.parse(localStorage.getItem(STORE) || "[]"); } catch (e) { local = []; }

const $ = id => document.getElementById(id);
const tl = $("timeline"), filters = $("filters"), search = $("search"), empty = $("empty");
const scroller = $("scroller"), form = $("addForm"), areaSel = $("f-area");
const statusSel = $("statusSel"), theorySel = $("theorySel"), authorSel = $("authorSel"), resetBtn = $("reset");
const linksSvg = $("links"), panel = $("panel"), mini = $("minimap");
let active = null, activeTheory = "", activeAuthor = "", activeStatus = "", selected = null;

const REL = {
  sviluppa: { c: "#6c5ce7", fwd: "sviluppa", back: "sviluppato da" },
  critica: { c: "#e0314b", fwd: "critica", back: "criticato da" },
  applica: { c: "#00a389", fwd: "applica / verifica", back: "applicato da" },
  dialoga: { c: "#e08a00", fwd: "dialoga con", back: "in dialogo con" }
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
const STATUS = { "da-leggere": "da leggere", "in-lettura": "in lettura", "letto": "letto" };

// ---- citazioni e BibTeX ----
const MULTI = ["Beigman Klebanov"];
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
const isEditor = w => /\(a cura di\)/.test(w.author || "");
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
  const au = authorNames(w).join(", ").replace(/, ([^,]+)$/, " & $1") + (hasEtAl(w) ? " et al." : "") + (isEditor(w) ? " (a cura di)" : "");
  let v = "";
  if (b.t === "article") v = `${b.cont}${b.vol ? ", " + b.vol : ""}${b.iss ? "(" + b.iss + ")" : ""}${b.pp ? ", " + b.pp : ""}`;
  else if (b.t === "incollection" || b.t === "inproceedings")
    v = `In ${b.ed ? b.ed + " (a cura di), " : ""}${b.cont}${b.pp ? " (pp. " + b.pp + ")" : ""}${b.pub ? ". " + b.pub : ""}`;
  else if (b.t === "book") v = b.pub || w.source || "";
  else v = b.note || w.source || "";
  const t = /[.?!]$/.test(w.title) ? w.title : w.title + ".";
  return `${au ? au + " " : ""}(${w.year}). ${t} ${v}${v && !/[.?!]$/.test(v) ? "." : ""}${b.doi ? " https://doi.org/" + b.doi : ""}`.replace(/\s+/g, " ").trim();
}

async function copyText(text, btn) {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copiato!"; }
  catch { prompt("Copia il testo:", text); }
  setTimeout(() => { btn.textContent = old; }, 1500);
}

const short = w => {
  const n = authorNames(w).map(x => x.replace(/\s+Jr\.?$/, "").split(" ").pop());
  const who = !n.length ? "Nota" : n.length === 1 ? (/et al\.?/.test(w.author) ? n[0] + " et al." : n[0]) : n.length === 2 ? n.join(" & ") : n[0] + " et al.";
  return `${who} ${w.year}`;
};

const authorNames = w => w.type === "nota" || !w.author ? [] :
  w.author.replace(/\(a cura di\)/g, "").replace(/\s+et al\.?/g, "")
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

// ---------- filtri ----------
function renderFilters() {
  const tags = tagList();
  if (active && !tags.includes(active)) active = null;
  filters.innerHTML = [`<button class="chip${!active ? " on" : ""}" data-tag="">Tutti</button>`,
    ...tags.map(t => `<button class="chip${t === active ? " on" : ""}" style="--c:${color(t)}" data-tag="${esc(t)}">${esc(t)}</button>`)
  ].join("");
  renderSelects();
  const cur = areaSel.value;
  areaSel.innerHTML = tags.map(t => `<option>${esc(t)}</option>`).join("") + `<option value="__new">Altra area…</option>`;
  if (cur) areaSel.value = cur;
}

function renderSelects() {
  const th = {}, au = {};
  all().forEach(w => {
    if (w.theory) th[w.theory] = (th[w.theory] || 0) + 1;
    authorNames(w).forEach(n => au[n] = (au[n] || 0) + 1);
  });
  const ths = Object.keys(th).sort((a, b) => a.localeCompare(b, "it"));
  const aus = Object.keys(au).sort((a, b) => surname(a).localeCompare(surname(b), "it") || a.localeCompare(b, "it"));
  if (activeTheory && !th[activeTheory]) activeTheory = "";
  if (activeAuthor && !au[activeAuthor]) activeAuthor = "";
  theorySel.innerHTML = `<option value="">Tutte le teorie</option>` +
    ths.map(t => `<option value="${esc(t)}">${esc(t)} (${th[t]})</option>`).join("");
  authorSel.innerHTML = `<option value="">Tutti gli autori</option>` +
    aus.map(n => `<option value="${esc(n)}">${esc(n)} (${au[n]})</option>`).join("");
  theorySel.value = activeTheory;
  authorSel.value = activeAuthor;
  $("theoryList").innerHTML = ths.map(t => `<option value="${esc(t)}">`).join("");
}

const matches = (w, q) =>
  (!active || w.tags.includes(active)) &&
  (!activeTheory || w.theory === activeTheory) &&
  (!activeAuthor || authorNames(w).includes(activeAuthor)) &&
  (!activeStatus || (personal[w.id]?.status || "") === activeStatus) &&
  (!q || (w.author + " " + w.title + " " + (w.summary || "")).toLowerCase().includes(q));

// ---------- timeline ----------
function render(keepScroll) {
  const q = search.value.trim().toLowerCase();
  const left = scroller.scrollLeft;
  const list = all().filter(w => matches(w, q));
  if (selected && !list.some(w => w.id === selected)) selected = null;
  tl.querySelectorAll(".item").forEach(n => n.remove());
  tl.insertAdjacentHTML("beforeend", list.map(w => {
    const url = safeUrl(w.link);
    const isNote = w.type === "nota";
    const r = relations(w.id);
    const nrel = r.out.length + r.inc.length;
    return `
    <li class="item${isNote ? " note" : ""}" data-id="${esc(w.id)}" style="--c:${color(w.tags[0])}">
      <article class="card" tabindex="0">
        ${w.local ? `<button class="del" data-id="${esc(w.id)}" title="Elimina" aria-label="Elimina">×</button>` : ""}
        <p class="author">${isNote ? "Nota" : esc(w.author)}${personal[w.id]?.status ? ` <span class="st st-${esc(personal[w.id].status)}">${STATUS[personal[w.id].status] || ""}</span>` : ""}${personal[w.id]?.note ? ' <span class="st st-nota" title="Hai una nota personale">✎</span>' : ""}${w.local ? ' <span class="mine">tuo</span>' : ""}</p>
        ${w.theory ? `<p class="theory" style="--t:${color(w.tags[0])}">◆ ${esc(w.theory)}</p>` : ""}
        <h2>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(w.title)}</a>` : esc(w.title)}</h2>
        ${isNote && w.author ? `<p class="source">${esc(w.author)}</p>` : ""}
        ${w.source ? `<p class="source">${esc(w.source)}</p>` : ""}
        <p>${esc(w.summary)}</p>
        <p class="tags">${w.tags.map(t => `<span style="--t:${color(t)}">${esc(t)}</span>`).join("")}${nrel ? `<span class="nrel" style="--t:var(--ink)" title="Collegamenti con altre opere">⇄ ${nrel}</span>` : ""}</p>
      </article>
      <div class="dot"><span class="year">${esc(w.label || w.year)}</span></div>
    </li>`;
  }).join(""));
  empty.hidden = list.length > 0;
  resetBtn.hidden = !(active || activeTheory || activeAuthor || activeStatus || q);
  scroller.scrollLeft = keepScroll ? left : 0;
  renderMini(list);
  applySelection();
}

// ---------- selezione e frecce ----------
function select(id, scrollTo) {
  selected = selected === id && !scrollTo ? null : id;
  applySelection();
  if (selected && scrollTo) centerOn(selected);
}
function centerOn(id) {
  const el = tl.querySelector(`.item[data-id="${CSS.escape(id)}"]`);
  if (el) scroller.scrollTo({ left: el.offsetLeft - (scroller.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
}

function applySelection() {
  const items = [...tl.querySelectorAll(".item")];
  items.forEach(i => i.classList.remove("sel", "rel"));
  linksSvg.innerHTML = "";
  tl.classList.toggle("focus", !!selected);
  if (!selected) { panel.hidden = true; return; }
  const r = relations(selected);
  const visible = new Set(items.map(i => i.dataset.id));
  items.find(i => i.dataset.id === selected)?.classList.add("sel");
  [...r.out, ...r.inc].forEach(x => tl.querySelector(`.item[data-id="${CSS.escape(x.w.id)}"]`)?.classList.add("rel"));
  renderPanel(r, visible);
  requestAnimationFrame(() => drawLinks(r));
}

function renderPanel(r, visible) {
  const me = byId(selected);
  const p = personal[selected] || {};
  const row = (x, label) => `<button class="pl" data-go="${esc(x.w.id)}" style="--rc:${REL[x.type]?.c || "#999"}">
      <b>${label}</b> ${esc(short(x.w))} <span>${esc(x.w.title.length > 60 ? x.w.title.slice(0, 58) + "…" : x.w.title)}</span>${visible.has(x.w.id) ? "" : " <i>(filtrata)</i>"}</button>`;
  const lines = [
    ...r.out.map(x => row(x, "→ " + REL[x.type].fwd)),
    ...r.inc.map(x => row(x, "← " + REL[x.type].back))
  ];
  const url = safeUrl(me.link);
  panel.hidden = false;
  panel.innerHTML = `
    <div class="ph"><strong>${esc(short(me))}</strong> · ${esc(me.title)}
      <button class="pc" aria-label="Chiudi">×</button></div>
    <div class="pgrid">
      <div>
        <h3>Citazione</h3>
        <p class="cite">${esc(citation(me))}</p>
        <div class="pbtns">
          <button data-act="cite">Copia citazione</button>
          <button data-act="bib">Copia BibTeX</button>
          ${url ? `<a class="btnlink" href="${esc(url)}" target="_blank" rel="noopener">Apri DOI ↗</a>` : ""}
        </div>
      </div>
      <div>
        <h3>Le tue note <span class="muted">(solo in questo browser)</span></h3>
        <select id="p-status" aria-label="Stato di lettura">
          <option value="">Stato di lettura…</option>
          ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${p.status === k ? " selected" : ""}>${v}</option>`).join("")}
        </select>
        <textarea id="p-note" rows="3" placeholder="Appunti personali su questo lavoro…">${esc(p.note || "")}</textarea>
      </div>
    </div>
    <h3>Collegamenti</h3>
    ${lines.length ? `<div class="plist">${lines.join("")}</div>` :
      `<p class="muted">Nessun collegamento registrato per questa voce.</p>`}
    <p class="legend">${Object.values(REL).map(x => `<span><i style="background:${x.c}"></i>${x.fwd}</span>`).join("")}</p>`;
}

function drawLinks(r) {
  const tr = tl.getBoundingClientRect();
  linksSvg.setAttribute("width", tl.scrollWidth);
  linksSvg.setAttribute("height", tl.offsetHeight);
  const pt = id => {
    const it = tl.querySelector(`.item[data-id="${CSS.escape(id)}"]`);
    if (!it) return null;
    const card = it.querySelector(".card").getBoundingClientRect();
    const dot = it.querySelector(".year").getBoundingClientRect();
    const above = card.bottom <= dot.top;
    return { x: card.left + card.width / 2 - tr.left, y: (above ? card.bottom : card.top) - tr.top,
      axis: dot.top + dot.height / 2 - tr.top };
  };
  const a0 = pt(selected);
  if (!a0) return;
  const edges = [...r.out.map(x => ({ from: selected, to: x.w.id, type: x.type })),
    ...r.inc.map(x => ({ from: x.w.id, to: selected, type: x.type }))];
  let defs = "", paths = "";
  Object.entries(REL).forEach(([k, v]) => {
    defs += `<marker id="ah-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${v.c}"/></marker>`;
  });
  edges.forEach((e, i) => {
    const a = pt(e.from), b = pt(e.to);
    if (!a || !b) return;
    const lane = a.axis + (((i % 5) - 2) * 4);
    paths += `<path d="M${a.x} ${a.y} L${a.x} ${lane} L${b.x} ${lane} L${b.x} ${b.y}" fill="none" stroke="${REL[e.type].c}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" marker-end="url(#ah-${e.type})" opacity=".9"/>`;
  });
  linksSvg.innerHTML = `<defs>${defs}</defs>${paths}`;
}

tl.addEventListener("click", e => {
  const d = e.target.closest(".del");
  if (d) {
    if (!confirm("Eliminare questa voce?")) return;
    local = local.filter(x => x.id !== d.dataset.id);
    if (selected === d.dataset.id) selected = null;
    save(); renderFilters(); render(true); updateCount();
    return;
  }
  if (e.target.closest("a")) return;
  const it = e.target.closest(".item");
  if (it && !scrollerMoved) select(it.dataset.id);
});
tl.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("card")) {
    e.preventDefault(); select(e.target.closest(".item").dataset.id);
  }
});
panel.addEventListener("change", e => {
  if (e.target.id === "p-note" && selected) { render(true); return; }
  if (e.target.id !== "p-status" || !selected) return;
  personal[selected] = { ...(personal[selected] || {}), status: e.target.value };
  if (!personal[selected].status && !personal[selected].note) delete personal[selected];
  savePersonal(); render(true);
});
panel.addEventListener("input", e => {
  if (e.target.id !== "p-note" || !selected) return;
  personal[selected] = { ...(personal[selected] || {}), note: e.target.value };
  if (!personal[selected].status && !personal[selected].note) delete personal[selected];
  savePersonal();
});
panel.addEventListener("click", e => {
  const act = e.target.closest("[data-act]");
  if (act && selected) { const w = byId(selected); copyText(act.dataset.act === "bib" ? bibtex(w) : citation(w), act); return; }
  if (e.target.closest(".pc")) { selected = null; applySelection(); return; }
  const g = e.target.closest("[data-go]");
  if (!g) return;
  const id = g.dataset.go;
  if (!tl.querySelector(`.item[data-id="${CSS.escape(id)}"]`)) { // voce nascosta dai filtri
    active = null; activeTheory = ""; activeAuthor = ""; activeStatus = ""; statusSel.value = ""; search.value = "";
    renderFilters(); render(true);
  }
  selected = id; applySelection(); centerOn(id);
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && selected) { selected = null; applySelection(); } });
window.addEventListener("resize", () => { if (selected) applySelection(); updateViewport(); });

// ---------- minimappa proporzionale ----------
// scala non lineare: antichità e prima modernità compresse, 1900–oggi in scala lineare
const Y0 = -400, Y1 = new Date().getFullYear() + 1;
const pos = y => {
  if (y < 1700) return 0.12 * (y - Y0) / (1700 - Y0);
  if (y < 1900) return 0.12 + 0.10 * (y - 1700) / 200;
  return 0.22 + 0.78 * (y - 1900) / (Y1 - 1900);
};
const unpos = p => {
  if (p < 0.12) return Y0 + (p / 0.12) * (1700 - Y0);
  if (p < 0.22) return 1700 + ((p - 0.12) / 0.10) * 200;
  return 1900 + ((p - 0.22) / 0.78) * (Y1 - 1900);
};
function renderMini(list) {
  const shown = new Set(list.map(w => w.id));
  const ticks = [[-335, "IV a.C."], [1725, "1725"], [1900, "1900"], [1950, "1950"], [2000, "2000"]];
  mini.innerHTML = `<div class="mrail"></div>` +
    ticks.map(([y, t]) => `<span class="mtick" style="left:${pos(y) * 100}%">${t}</span>`).join("") +
    all().map(w => `<i class="md${shown.has(w.id) ? "" : " off"}" data-id="${esc(w.id)}" data-year="${w.year}" title="${esc(short(w))}" style="left:${pos(w.year) * 100}%;background:${color(w.tags[0])}"></i>`).join("") +
    `<div class="mview" id="mview"></div>`;
  updateViewport();
}
function updateViewport() {
  const v = $("mview");
  if (!v) return;
  const sr = scroller.getBoundingClientRect();
  const vis = [...tl.querySelectorAll(".item")].filter(i => {
    const r = i.getBoundingClientRect();
    return r.right > sr.left + 20 && r.left < sr.right - 20;
  }).map(i => +byId(i.dataset.id).year);
  if (!vis.length) { v.style.display = "none"; return; }
  v.style.display = "";
  const a = pos(Math.min(...vis)), b = pos(Math.max(...vis));
  v.style.left = `calc(${a * 100}% - 8px)`;
  v.style.width = `calc(${(b - a) * 100}% + 16px)`;
}
function jumpMini(clientX) {
  const r = mini.getBoundingClientRect();
  const y = unpos(Math.min(1, Math.max(0, (clientX - r.left) / r.width)));
  const items = [...tl.querySelectorAll(".item")];
  if (!items.length) return;
  let best = items[0], d = Infinity;
  items.forEach(i => { const dd = Math.abs(byId(i.dataset.id).year - y); if (dd < d) { d = dd; best = i; } });
  scroller.scrollTo({ left: best.offsetLeft - 40, behavior: "auto" });
}
let miniDown = false;
mini.addEventListener("pointerdown", e => { miniDown = true; mini.setPointerCapture(e.pointerId); jumpMini(e.clientX); });
mini.addEventListener("pointermove", e => { if (miniDown) jumpMini(e.clientX); });
mini.addEventListener("pointerup", () => { miniDown = false; });
scroller.addEventListener("scroll", updateViewport, { passive: true });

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
resetBtn.addEventListener("click", () => {
  active = null; activeTheory = ""; activeAuthor = ""; activeStatus = ""; statusSel.value = ""; search.value = "";
  renderFilters(); render();
});

// ---------- form ----------
const newArea = $("f-newarea");
areaSel.addEventListener("change", () => { newArea.hidden = areaSel.value !== "__new"; });
const typeSel = $("f-type");
typeSel.addEventListener("change", () => {
  const note = typeSel.value === "nota";
  $("l-author").firstChild.textContent = note ? "Riferimento (opz.) " : "Autore ";
  $("f-author").required = !note;
  $("l-summary").firstChild.textContent = note ? "Testo della nota " : "Riassunto ";
});
form.addEventListener("submit", e => {
  e.preventDefault();
  const v = id => $(id).value.trim();
  const year = parseInt(v("f-year"), 10);
  if (Number.isNaN(year)) return;
  let area = areaSel.value === "__new" ? v("f-newarea") : areaSel.value;
  if (!area) area = "Varie";
  local.push({
    id: "l" + Date.now(), local: true, type: v("f-type"), year,
    label: year < 0 ? `${-year} a.C.` : "",
    author: v("f-author"), title: v("f-title"), source: v("f-source"),
    summary: v("f-summary"), tags: [area], link: safeUrl(v("f-link")),
    ...(v("f-theory") ? { theory: v("f-theory") } : {})
  });
  save();
  form.reset(); newArea.hidden = true;
  renderFilters(); render(true); updateCount();
  $("addPanel").open = false;
});

// ---------- esporta ----------
const exportBtn = $("export");
function updateCount() {
  $("count").textContent = local.length ? `${local.length} voci tue` : "nessuna voce tua";
  exportBtn.disabled = !local.length;
}
exportBtn.addEventListener("click", async () => {
  const js = local.map(({ local: _l, ...w }) => "  " + JSON.stringify(w) + ",").join("\n");
  try { await navigator.clipboard.writeText(js); exportBtn.textContent = "Copiato!"; }
  catch { prompt("Copia queste righe in data.js:", js); }
  setTimeout(() => exportBtn.textContent = "Copia per data.js", 1800);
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
  $("bibCount").textContent = `${list.length} voci esportate`;
});
$("backup").addEventListener("click", () => {
  download("metaphor-theory-backup.json", JSON.stringify({ v: 1, local, personal }, null, 1), "application/json");
});
const cleanEntry = x => {
  if (!x || typeof x !== "object" || typeof x.title !== "string" || !Number.isFinite(+x.year) || !Array.isArray(x.tags)) return null;
  const str = v => typeof v === "string" ? v.slice(0, 2000) : "";
  const tags = x.tags.map(str).filter(Boolean).slice(0, 4);
  return { id: str(x.id) || "l" + Date.now() + Math.random().toString(36).slice(2, 6), local: true,
    type: x.type === "nota" ? "nota" : "paper", year: +x.year, label: str(x.label), author: str(x.author), title: str(x.title),
    source: str(x.source), summary: str(x.summary), tags: tags.length ? tags : ["Varie"],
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
    save(); savePersonal(); renderFilters(); render(true); updateCount();
    alert(`Importate ${n} voci nuove e le note personali.`);
  } catch { alert("File non valido."); }
});

// ---------- proposta al repository (issue GitHub precompilata) ----------
$("propose").addEventListener("click", () => {
  if (!form.reportValidity()) return;
  const v = id => $(id).value.trim();
  const year = parseInt(v("f-year"), 10);
  const area = areaSel.value === "__new" ? (v("f-newarea") || "Varie") : areaSel.value;
  const entry = { year, author: v("f-author"), title: v("f-title"), source: v("f-source"),
    ...(v("f-theory") ? { theory: v("f-theory") } : {}), tags: [area], summary: v("f-summary"), link: safeUrl(v("f-link")) };
  if (v("f-type") === "nota") entry.type = "nota";
  const body = "Proposta di nuova voce per la timeline (da incollare in `data.js`):\n\n```js\n  " + JSON.stringify(entry) + ",\n```\n";
  const url = "https://github.com/simo-mazzoli/metaphor-theory/issues/new?title=" +
    encodeURIComponent("Nuova voce: " + entry.title.slice(0, 80)) + "&body=" + encodeURIComponent(body);
  window.open(url, "_blank", "noopener");
});

// ---------- navigazione ----------
const step = () => Math.min(640, scroller.clientWidth * 0.8);
$("prev").onclick = () => scroller.scrollBy({ left: -step(), behavior: "smooth" });
$("next").onclick = () => scroller.scrollBy({ left: step(), behavior: "smooth" });
scroller.addEventListener("keydown", e => {
  if (e.target !== scroller) return;
  if (e.key === "ArrowRight") scroller.scrollBy({ left: 200, behavior: "smooth" });
  if (e.key === "ArrowLeft") scroller.scrollBy({ left: -200, behavior: "smooth" });
});
scroller.addEventListener("wheel", e => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && scroller.scrollWidth > scroller.clientWidth) {
    const max = scroller.scrollWidth - scroller.clientWidth;
    const next = scroller.scrollLeft + e.deltaY;
    if (next > 0 && next < max) { e.preventDefault(); scroller.scrollLeft = next; }
  }
}, { passive: false });

let down = false, startX = 0, startL = 0, scrollerMoved = false;
scroller.addEventListener("pointerdown", e => {
  if (e.pointerType !== "mouse" || e.target.closest("a,button")) return;
  down = true; scrollerMoved = false; startX = e.clientX; startL = scroller.scrollLeft;
});
window.addEventListener("pointermove", e => {
  if (!down) return;
  if (Math.abs(e.clientX - startX) > 4) scrollerMoved = true;
  if (scrollerMoved) { scroller.classList.add("drag"); scroller.scrollLeft = startL - (e.clientX - startX); }
});
window.addEventListener("pointerup", () => {
  down = false; scroller.classList.remove("drag");
  setTimeout(() => { scrollerMoved = false; }, 0);
});

renderFilters();
render();
updateCount();
