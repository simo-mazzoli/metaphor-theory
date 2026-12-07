const works = [...window.WORKS].sort((a, b) => a.year - b.year);
const tl = document.getElementById("timeline");
const filters = document.getElementById("filters");
const search = document.getElementById("search");
const empty = document.getElementById("empty");
let active = null;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function renderFilters() {
  const tags = [...new Set(works.flatMap(w => w.tags))].sort();
  filters.innerHTML = ["Tutti", ...tags].map(t =>
    `<button class="chip${(t === "Tutti" ? !active : t === active) ? " on" : ""}" data-tag="${esc(t)}">${esc(t)}</button>`
  ).join("");
}

function render() {
  const q = search.value.trim().toLowerCase();
  const list = works.filter(w =>
    (!active || w.tags.includes(active)) &&
    (!q || (w.author + " " + w.title).toLowerCase().includes(q)));
  tl.innerHTML = list.map(w => `
    <li class="item">
      <span class="year">${w.year}</span>
      <article class="card">
        <p class="author">${esc(w.author)}</p>
        <h2>${w.link ? `<a href="${esc(w.link)}" target="_blank" rel="noopener">${esc(w.title)}</a>` : esc(w.title)}</h2>
        <p>${esc(w.summary)}</p>
        <p class="tags">${w.tags.map(t => `<span>${esc(t)}</span>`).join("")}</p>
      </article>
    </li>`).join("");
  empty.hidden = list.length > 0;
}

filters.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  active = b.dataset.tag === "Tutti" ? null : b.dataset.tag;
  renderFilters();
  render();
});
search.addEventListener("input", render);
renderFilters();
render();
