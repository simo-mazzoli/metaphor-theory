const STORE = "metaphor-theory-local-v1";
const base = window.WORKS.map(w => ({ type: "paper", ...w }));
let local = [];
try { local = JSON.parse(localStorage.getItem(STORE) || "[]"); } catch (e) { local = []; }

const tl = document.getElementById("timeline");
const filters = document.getElementById("filters");
const search = document.getElementById("search");
const empty = document.getElementById("empty");
const scroller = document.getElementById("scroller");
const form = document.getElementById("addForm");
const areaSel = document.getElementById("f-area");
let active = null;

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const safeUrl = u => /^https?:\/\//i.test(u || "") ? u : "";
const all = () => [...base, ...local].sort((a, b) => a.year - b.year);
const tagList = () => [...new Set(all().flatMap(w => w.tags))].sort();
const color = t => `var(--c${tagList().indexOf(t) % 7})`;
const save = () => localStorage.setItem(STORE, JSON.stringify(local));

function renderFilters() {
  const tags = tagList();
  if (active && !tags.includes(active)) active = null;
  filters.innerHTML = [`<button class="chip${!active ? " on" : ""}" data-tag="">Tutti</button>`,
    ...tags.map(t => `<button class="chip${t === active ? " on" : ""}" style="--c:${color(t)}" data-tag="${esc(t)}">${esc(t)}</button>`)
  ].join("");
  const cur = areaSel.value;
  areaSel.innerHTML = tags.map(t => `<option>${esc(t)}</option>`).join("") + `<option value="__new">Altra area…</option>`;
  if (cur) areaSel.value = cur;
}

function render(keepScroll) {
  const q = search.value.trim().toLowerCase();
  const left = scroller.scrollLeft;
  const list = all().filter(w =>
    (!active || w.tags.includes(active)) &&
    (!q || (w.author + " " + w.title + " " + (w.summary || "")).toLowerCase().includes(q)));
  tl.innerHTML = list.map(w => {
    const url = safeUrl(w.link);
    const isNote = w.type === "nota";
    return `
    <li class="item${isNote ? " note" : ""}" style="--c:${color(w.tags[0])}">
      <article class="card">
        ${w.local ? `<button class="del" data-id="${esc(w.id)}" title="Elimina" aria-label="Elimina">×</button>` : ""}
        <p class="author">${isNote ? "Nota" : esc(w.author)}${w.local ? ' <span class="mine">tuo</span>' : ""}</p>
        <h2>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(w.title)}</a>` : esc(w.title)}</h2>
        ${isNote && w.author ? `<p class="source">${esc(w.author)}</p>` : ""}
        ${w.source ? `<p class="source">${esc(w.source)}</p>` : ""}
        <p>${esc(w.summary)}</p>
        <p class="tags">${w.tags.map(t => `<span style="--t:${color(t)}">${esc(t)}</span>`).join("")}</p>
      </article>
      <div class="dot"><span class="year">${esc(w.label || w.year)}</span></div>
    </li>`;
  }).join("");
  empty.hidden = list.length > 0;
  scroller.scrollLeft = keepScroll ? left : 0;
}

filters.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  active = b.dataset.tag || null;
  renderFilters();
  render();
});
search.addEventListener("input", () => render());

tl.addEventListener("click", e => {
  const d = e.target.closest(".del");
  if (!d || !confirm("Eliminare questa voce?")) return;
  local = local.filter(x => x.id !== d.dataset.id);
  save(); renderFilters(); render(true); updateCount();
});

// ---- form ----
const newArea = document.getElementById("f-newarea");
areaSel.addEventListener("change", () => { newArea.hidden = areaSel.value !== "__new"; });
const typeSel = document.getElementById("f-type");
typeSel.addEventListener("change", () => {
  const note = typeSel.value === "nota";
  document.getElementById("l-author").firstChild.textContent = note ? "Riferimento (opz.) " : "Autore ";
  document.getElementById("f-author").required = !note;
  document.getElementById("l-summary").firstChild.textContent = note ? "Testo della nota " : "Riassunto ";
});

form.addEventListener("submit", e => {
  e.preventDefault();
  const v = id => document.getElementById(id).value.trim();
  const year = parseInt(v("f-year"), 10);
  if (Number.isNaN(year)) return;
  let area = areaSel.value === "__new" ? v("f-newarea") : areaSel.value;
  if (!area) area = "Varie";
  local.push({
    id: "l" + Date.now(), local: true, type: v("f-type"), year,
    label: year < 0 ? `${-year} a.C.` : "",
    author: v("f-author"), title: v("f-title"), source: v("f-source"),
    summary: v("f-summary"), tags: [area], link: safeUrl(v("f-link"))
  });
  save();
  form.reset(); newArea.hidden = true;
  renderFilters(); render(true); updateCount();
  document.getElementById("addPanel").open = false;
});

// ---- esporta ----
const exportBtn = document.getElementById("export");
function updateCount() {
  document.getElementById("count").textContent = local.length ? `${local.length} voci tue` : "nessuna voce tua";
  exportBtn.disabled = !local.length;
}
exportBtn.addEventListener("click", async () => {
  const js = local.map(({ id, local: _l, ...w }) => "  " + JSON.stringify(w) + ",").join("\n");
  try { await navigator.clipboard.writeText(js); exportBtn.textContent = "Copiato!"; }
  catch { prompt("Copia queste righe in data.js:", js); }
  setTimeout(() => exportBtn.textContent = "Copia per data.js", 1800);
});

// ---- navigazione ----
const step = () => Math.min(640, scroller.clientWidth * 0.8);
document.getElementById("prev").onclick = () => scroller.scrollBy({ left: -step(), behavior: "smooth" });
document.getElementById("next").onclick = () => scroller.scrollBy({ left: step(), behavior: "smooth" });
scroller.addEventListener("keydown", e => {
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

let down = false, startX = 0, startL = 0;
scroller.addEventListener("pointerdown", e => {
  if (e.pointerType !== "mouse" || e.target.closest("a,button")) return;
  down = true; startX = e.clientX; startL = scroller.scrollLeft;
});
window.addEventListener("pointermove", e => {
  if (!down) return;
  scroller.classList.add("drag");
  scroller.scrollLeft = startL - (e.clientX - startX);
});
window.addEventListener("pointerup", () => { down = false; scroller.classList.remove("drag"); });

renderFilters();
render();
updateCount();
