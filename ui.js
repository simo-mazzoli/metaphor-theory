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
