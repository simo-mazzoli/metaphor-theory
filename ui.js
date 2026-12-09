(function () {
  var root = document.documentElement, body = document.body;
  var themeBtn = document.getElementById("themeBtn"), fBtn = document.getElementById("filtersBtn");
  var controls = document.getElementById("controls");

  themeBtn.addEventListener("click", function () {
    var t = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch (e) {}
  });

  fBtn.addEventListener("click", function () {
    var open = body.classList.toggle("filters-open");
    fBtn.setAttribute("aria-expanded", open);
  });

  /* dot on the Filters button while any filter is active */
  function sync() {
    var on = ["theorySel", "authorSel", "groupSel", "statusSel", "search"].some(function (i) {
      return document.getElementById(i).value;
    });
    var chip = document.querySelector("#filters .chip.on");
    if (chip && chip.textContent.trim() !== "All") on = true;
    fBtn.classList.toggle("active", on);
  }
  controls.addEventListener("input", sync);
  controls.addEventListener("change", sync);
  controls.addEventListener("click", function () { setTimeout(sync); });
})();

/* spotlight that follows the pointer on cards */
document.addEventListener("pointermove", function (e) {
  var c = e.target.closest && e.target.closest(".card");
  if (!c) return;
  var r = c.getBoundingClientRect();
  c.style.setProperty("--mx", (e.clientX - r.left) + "px");
  c.style.setProperty("--my", (e.clientY - r.top) + "px");
});

/* Filters follow the scroll: once the bar reaches the top it pins itself and
   collapses to the search box; the Filters button reopens everything. */
(function () {
  var body = document.body, controls = document.getElementById("controls"),
      spacer = document.getElementById("ctrlSpacer"), STICK = 68, queued = false;

  function measure() {
    if (body.classList.contains("scrolled") || body.classList.contains("view-tree")) return;
    spacer.style.height = controls.offsetHeight + "px";
  }
  function update() {
    queued = false;
    if (body.classList.contains("view-tree")) return;
    var top = spacer.getBoundingClientRect().top + window.scrollY;
    var on = window.scrollY > top - STICK;
    if (on !== body.classList.contains("scrolled")) {
      body.classList.toggle("scrolled", on);
      if (!on) { body.classList.remove("filters-open"); document.getElementById("filtersBtn").setAttribute("aria-expanded", "false"); measure(); }
    }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }

  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", function () { measure(); queue(); });
  if (window.ResizeObserver) new ResizeObserver(measure).observe(controls);
  document.getElementById("tab-timeline").addEventListener("click", function () { setTimeout(function () { measure(); queue(); }, 0); });
  measure(); update();
})();
