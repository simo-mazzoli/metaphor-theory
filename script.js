const works = [...window.WORKS].sort((a, b) => a.year - b.year);
const tl = document.getElementById("timeline");
const filters = document.getElementById("filters");
const search = document.getElementById("search");
const empty = document.getElementById("empty");
const scroller = document.getElementById("scroller");
let active = null;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// un colore per ogni tag, in ordine alfabetico (stabile)
const allTags = [...new Set(works.flatMap(w => w.tags))].sort();
const color = t => `var(--c${allTags.indexOf(t) % 7})`;

function renderFilters() {
  filters.innerHTML = [`<button class="chip${!active ? " on" : ""}" data-tag="">Tutti</button>`,
    ...allTags.map(t => `<button class="chip${t === active ? " on" : ""}" style="--c:${color(t)}" data-tag="${esc(t)}">${esc(t)}</button>`)
  ].join("");
}

function render() {
  const q = search.value.trim().toLowerCase();
  const list = works.filter(w =>
    (!active || w.tags.includes(active)) &&
    (!q || (w.author + " " + w.title).toLowerCase().includes(q)));
  tl.innerHTML = list.map(w => `
    <li class="item" style="--c:${color(w.tags[0])}">
      <article class="card">
        <p class="author">${esc(w.author)}</p>
        <h2>${w.link ? `<a href="${esc(w.link)}" target="_blank" rel="noopener">${esc(w.title)}</a>` : esc(w.title)}</h2>
        <p>${esc(w.summary)}</p>
        <p class="tags">${w.tags.map(t => `<span style="--t:${color(t)}">${esc(t)}</span>`).join("")}</p>
      </article>
      <div class="dot"><span class="year">${w.year}</span></div>
    </li>`).join("");
  empty.hidden = list.length > 0;
  scroller.scrollLeft = 0;
}

filters.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  active = b.dataset.tag || null;
  renderFilters();
  render();
});
search.addEventListener("input", render);

// navigazione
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

// trascinamento col mouse
let down = false, startX = 0, startL = 0;
scroller.addEventListener("pointerdown", e => {
  if (e.pointerType !== "mouse" || e.target.closest("a")) return;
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
