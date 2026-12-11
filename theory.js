/* matbank: анимации-«сценки» для страниц теории.
   <figure class="sc"> … элементы с data-s="2" появляются на шаге 2, data-h="3" подсвечиваются с шага 3,
   data-x="4" исчезают на шаге 4. Подписи — <p data-s="n"> внутри .sc-cap: видна только подпись текущего шага.
   Сценка сама проигрывается, когда попадает на экран; внизу — точки шагов и «Ещё раз». */
(function () {
  "use strict";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var scene = function (fig) {
    var all = fig.querySelectorAll("[data-s],[data-h],[data-x]"), max = 1;
    all.forEach(function (e) { ["s", "h", "x"].forEach(function (k) { if (e.dataset[k]) max = Math.max(max, +e.dataset[k]); }); });
    var caps = fig.querySelectorAll(".sc-cap [data-s]"), step = 0, timer = null, played = false;
    var nav = document.createElement("div"); nav.className = "sc-nav";
    var dots = "";
    for (var i = 1; i <= max; i++) dots += '<button type="button" data-go="' + i + '" aria-label="Шаг ' + i + '"></button>';
    nav.innerHTML = '<div class="sc-dots">' + dots + '</div><button type="button" class="sc-again" data-go="again">Ещё раз</button>';
    fig.appendChild(nav);
    var show = function (n) {
      step = n;
      all.forEach(function (e) {
        var d = e.dataset;
        if (d.s) e.classList.toggle("on", n >= +d.s);
        if (d.h) e.classList.toggle("hl", n >= +d.h);
        if (d.x) e.classList.toggle("gone", n >= +d.x);
      });
      caps.forEach(function (c) { c.classList.toggle("cur", +c.dataset.s === n); });
      nav.querySelectorAll("[data-go]").forEach(function (b) { if (b.dataset.go !== "again") b.classList.toggle("on", +b.dataset.go <= n); });
    };
    var stop = function () { clearTimeout(timer); timer = null; };
    var play = function (from) {
      stop(); show(from || 1);
      var next = function () {
        if (step >= max) { stop(); return; }
        timer = setTimeout(function () { show(step + 1); next(); }, +fig.dataset.ms || 2600);
      };
      next();
    };
    nav.addEventListener("click", function (e) {
      var b = e.target.closest("[data-go]"); if (!b) return;
      if (b.dataset.go === "again") play(1); else { stop(); show(+b.dataset.go); }
    });
    if (reduce) { show(max); return; }
    show(0);
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting && !played) { played = true; play(1); io.disconnect(); } });
      }, { threshold: 0.45 });
      io.observe(fig);
    } else play(1);
  };

  var init = function (root) { root.querySelectorAll("figure.sc").forEach(function (f) { if (!f.dataset.on) { f.dataset.on = 1; scene(f); } }); };
  init(document);

  /* полная теория — только с matbank Plus: забираем её у API и вставляем вместо замка */
  var lock = document.getElementById("thPlus"), API = document.body.getAttribute("data-api");
  if (!lock || !API) return;
  var tok = null; try { tok = localStorage.getItem("mb-token"); } catch (e) {}
  if (!tok) return;
  var msg = document.getElementById("thMsg");
  fetch(API + "/api/theory?key=" + encodeURIComponent(lock.dataset.key), { headers: { Authorization: "Bearer " + tok } })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { st: r.status, j: j }; }); })
    .then(function (x) {
      if (x.st === 200 && x.j.html) {
        lock.innerHTML = x.j.html;
        init(lock);
        var tex = function () { if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([lock]).catch(function () {}); };
        if (window.MathJax && MathJax.typesetPromise) tex(); else window.addEventListener("load", tex);
        if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
      } else if (x.st === 403 && msg) {
        msg.innerHTML = "Вы вошли, но Plus пока не подключён. Он открывается один раз и навсегда.";
      }
    }).catch(function () { if (msg) msg.textContent = "Не удалось связаться с сервером — обновите страницу."; });
})();
