/* Банк задач ЕГЭ: проверка ответа, решение, увеличение рисунка, случайный вариант. */
/* ---------- быстрая загрузка: формулы порциями, движок только где нужен ---------- */
(function () {
  "use strict";
  var B = document.body, cfg = window.MathJax, URL_MJ = (B.getAttribute("data-root") || "") + "mathjax/tex-mml-svg.js?v=322";
  if (cfg && cfg.tex && !B.classList.contains("k-egkr")) {   // у ЕГКР своя очередь формул
    if (!document.querySelector('script[src*="mathjax/"]')) {
      // на странице нет готовых формул: движок (≈700 КБ) загрузится при первой формуле
      var engine = null;
      var start = function () {
        if (!engine) engine = new Promise(function (ok, bad) {
          var sc = document.createElement("script"); sc.src = URL_MJ;
          sc.onload = function () { ok(MathJax.startup.promise); };
          sc.onerror = function () { sc.remove(); engine = null; bad(new Error("MathJax")); };
          document.head.appendChild(sc);
        });
        return engine;
      };
      cfg.startup = { typeset: false };
      cfg.typesetPromise = function (nodes) {
        var has = (nodes || [B]).some(function (n) { return n && (n.querySelector("math") || /\$|\\\(/.test(n.textContent)); });
        return has ? start().then(function () { return MathJax.typesetPromise(nodes); }) : Promise.resolve();
      };
      if (B.classList.contains("k-train")) window.addEventListener("load", function () { setTimeout(function () { start().catch(function () {}); }, 1500); });
    } else {
      var arts = [].slice.call(document.querySelectorAll("article.task"));
      if (arts.length > 8) cfg.startup = { typeset: false, pageReady: function () {
        // сначала задачи на экране, потом ниже, потом выше; между порциями страница успевает отвечать на нажатия
        var left = arts.slice();
        [].forEach.call(document.querySelectorAll(".tex, math"), function (n) {
          if (!n.closest("article.task") && !(n.parentNode.closest && n.parentNode.closest(".tex, math")) && !n.closest("mjx-container")) left.push(n);
        });
        window.addEventListener("beforeprint", function () { var l = left; left = []; if (l.length) try { MathJax.typeset(l); } catch (e) {} });
        var order = function () {   // положение задач на экране меняется при прокрутке — порядок уточняем перед каждой порцией
          var h = innerHeight;
          left = left.map(function (el, i) {
            var r = el.getBoundingClientRect();
            return [r.bottom < -100 ? 1e7 - r.bottom : r.top < h ? Math.max(0, r.top) : r.top, i, el];
          }).sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }).map(function (x) { return x[2]; });
        };
        return new Promise(function (done) {
          var work = function () {
            order();
            var until = performance.now() + 40;
            var one = function () {
              if (!left.length) return done();
              if (performance.now() > until && !document.hidden) return setTimeout(work, 0);
              MathJax.typesetPromise([left.shift()]).catch(function () {}).then(one);
            };
            one();
          };
          work();
        });
      } };
    }
  }
  // повторные заходы: движок формул, шрифты и рисунки берутся с устройства
  if ("serviceWorker" in navigator && /^(matbank\.ru|localhost)$/.test(location.hostname))
    window.addEventListener("load", function () { setTimeout(function () { navigator.serviceWorker.register("/sw.js").catch(function () {}); }, 2000); });
})();
(function () {
  "use strict";

  /* ---------- объявление: показывается один раз, пока админ не выпустит новое ---------- */
  var EXAM = document.body.getAttribute("data-exam"), RUS = EXAM === "rus";
  var EXKEY = EXAM === "oge" ? "oge-" : RUS ? "rus-" : "";  // настройки разных предметов не смешиваем
  var SOLT = RUS ? ["Объяснение", "Скрыть объяснение"] : ["Решение", "Скрыть решение"];
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  function showNotice() {
    var nt = document.getElementById("notice");
    if (!nt || document.getElementById("login") || document.getElementById("cabinet")) return false;
    var key = "notice-seen", nid = nt.getAttribute("data-id");
    if (store(key) === nid || Date.now() / 1000 - nid > 7 * 86400) return false;   // старую новость окном не показываем, она есть в колокольчике
    var go = nt.querySelector(".notice-go[data-in-url]");
    if (go) {
      if (store("mb-token")) { go.href = go.getAttribute("data-in-url"); go.textContent = go.getAttribute("data-in-text"); }
      else go.href += (go.href.indexOf("?") < 0 ? "?" : "&") + "next=" + encodeURIComponent(location.pathname);
      store("auth-ask", "1");   // объявление само зовёт создать аккаунт — второе окно не нужно
    }
    var closeNotice = function () {
      nt.setAttribute("hidden", "");
      document.removeEventListener("keydown", onKey);
      store(key, nid);
    };
    var onKey = function (e) { if (e.key === "Escape") closeNotice(); };
    nt.removeAttribute("hidden");
    document.addEventListener("keydown", onKey);
    nt.addEventListener("click", function (e) {
      var t = e.target;
      if (t === nt || t.closest(".notice-x, .notice-ok, .notice-go")) closeNotice();
    });
    var ok = nt.querySelector(".notice-ok");
    if (ok) ok.focus();
    return true;
  }

  /* ---------- шапка: если пункты не помещаются, прячем менее важные по очереди ---------- */
  (function () {
    var bar = document.querySelector(".bar");
    if (!bar) return;
    var search = document.querySelector(".hero-s input[type=search], #sQ");
    var longHint = search && search.placeholder;
    var fit = function () {
      if (search) search.placeholder = innerWidth <= 560 ? (RUS ? "№, тема, слово" : "№ или условие") : longHint;
      if (window.mbFitBar) window.mbFitBar();
    };
    var t = null, later = function () { clearTimeout(t); t = setTimeout(fit, 60); };
    fit();
    window.addEventListener("resize", later);
    if (window.ResizeObserver) {
      var lastWidth = bar.offsetWidth;
      new ResizeObserver(function () {
        var width = bar.offsetWidth;
        if (width !== lastWidth) { lastWidth = width; later(); }
      }).observe(bar, { box: "border-box" });
    }
    window.addEventListener("load", fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    var acct = document.getElementById("acct");
    if (acct && window.MutationObserver) new MutationObserver(later).observe(acct, { attributes: true, childList: true, subtree: true, characterData: true });
  })();

  /* ---------- обучение для тех, кто зашёл впервые ---------- */
  var TOUR = [
    { t: "Задания по номерам", p: "Все задачи открытого банка ФИПИ разложены по номерам " + (EXAM === "oge" ? "ОГЭ" : "ЕГЭ") + ". Выберите номер на главной — откроются все его задачи.",
      art: '<div class="tv-tiles"><div class="tv-tile"><b>Задание 6</b><span>Простейшие уравнения</span><i>Открыть задания →</i></div><div class="tv-tile"><b>Задание 8</b><span>Производная</span><i>Открыть задания →</i></div></div>' },
    { t: "Проверьте свой ответ", p: "В задачах первой части впишите ответ и нажмите «Проверить». Дробь можно писать через запятую или точку.",
      art: '<div class="tv-row"><span class="tv-input">−6</span><span class="tv-pill">Проверить</span><span class="tv-ok">Верно</span></div>' },
    { t: "Черновик прямо на задаче", p: "Нажмите «Черновик» — и пишите маркером поверх условия, как на листке. Есть ластик, отмена и «Очистить».",
      art: '<div class="tv-draft"><svg viewBox="0 0 240 70" aria-hidden="true"><path d="M10 45 C 40 10, 60 10, 80 40 S 120 70, 140 35 S 190 5, 230 30" fill="none" stroke="#e3000f" stroke-width="3" stroke-linecap="round"/></svg><div class="tv-row"><span class="tv-pill dark">Черновик</span><span class="tv-pill"><i class="tv-dot"></i>Маркер</span><span class="tv-pill">Ластик</span></div></div>' },
    { t: "Случайный вариант", p: "Соберите вариант из случайных задач — по одной на каждый номер. Его можно распечатать, а ответы положить в конец.",
      art: '<div class="tv-row"><span class="tv-btn">Собрать случайный вариант</span></div><div class="tv-row"><span class="tv-pill">Распечатать / PDF</span><span class="tv-check"><i></i>Ответы в конце</span></div>' },
    { t: "Тренировка", p: "Во вкладке «Тренировка» соберите подборку: номер, источники — банк ФИПИ или аналоги — и сколько задач решать.",
      art: '<div class="tv-row"><span class="tv-pill dark">№ 8</span><span class="tv-pill">✓ Банк ФИПИ</span><span class="tv-pill">✓ Аналоги matbank</span></div><div class="tv-row"><span class="tv-pill">−&nbsp;&nbsp;5&nbsp;&nbsp;+</span><span class="tv-btn">Собрать подборку</span></div>' },
    { t: "PDF и рисунки", p: "Каждый номер можно скачать в PDF для печати. Нажмите на рисунок в задаче — он увеличится.",
      art: '<div class="tv-row"><span class="tv-pill">PDF</span><span class="tv-pill">Скачать PDF</span><span class="tv-zoom">⤢</span></div>' }
  ];

  if (RUS) {
    TOUR[0].p = "Задания банка и демоверсий ФИПИ разложены по номерам ЕГЭ. Выберите номер на главной странице русского языка — откроются все его задания.";
    TOUR[0].art = '<div class="tv-tiles"><div class="tv-tile"><b>Задание 4</b><span>Ударения</span><i>Открыть задания →</i></div><div class="tv-tile"><b>Задание 15</b><span>Н и НН</span><i>Открыть задания →</i></div></div>';
    TOUR[1].p = "Нажимайте прямо на варианты, номера впишутся сами. Слово впишите и нажмите «Проверить».";
    TOUR[1].art = '<div class="tv-row"><span class="tv-input">1245</span><span class="tv-pill">Проверить</span><span class="tv-ok">Верно</span></div>';
    TOUR.pop();
  }

  function showTour(done) {
    var i = 0;
    var el = document.createElement("div");
    el.className = "notice tour";
    el.innerHTML = '<div class="notice-box" role="dialog" aria-modal="true" aria-labelledby="tour-title">' +
      '<button class="notice-x" type="button" aria-label="Закрыть">×</button><div class="tour-body"></div>' +
      '<div class="tour-foot"><div class="tour-dots"></div><div class="tour-btns"></div></div></div>';
    document.body.appendChild(el);
    var body = el.querySelector(".tour-body"), dots = el.querySelector(".tour-dots"), btns = el.querySelector(".tour-btns");

    function welcome() {
      body.innerHTML = '<img class="tour-logo" src="' + (document.querySelector(".logo img") || {}).src + '" alt="">' +
        '<h2 id="tour-title">Добро пожаловать!</h2><p>' + (RUS ? "Здесь задания ЕГЭ по русскому языку: из банка и демоверсий ФИПИ, а ещё аналоги matbank" : "Здесь задачи открытого банка ФИПИ " + (EXAM === "oge" ? "для ОГЭ по математике" : "по профильной математике")) + '. Показать за полминуты, как всё устроено?</p>';
      dots.innerHTML = "";
      btns.innerHTML = '<button class="btn ghost" data-a="skip" type="button">Пропустить</button><button class="btn red" data-a="next" type="button">Показать</button>';
      i = -1;
    }
    function step() {
      var s = TOUR[i];
      body.innerHTML = '<div class="tour-art">' + s.art + '</div><h2 id="tour-title">' + s.t + '</h2><p>' + s.p + '</p>';
      dots.innerHTML = TOUR.map(function (_, k) { return '<i class="' + (k === i ? "on" : "") + '"></i>'; }).join("");
      btns.innerHTML = (i > 0 ? '<button class="btn ghost" data-a="prev" type="button">Назад</button>' : '<button class="btn ghost" data-a="skip" type="button">Пропустить</button>') +
        '<button class="btn red" data-a="next" type="button">' + (i === TOUR.length - 1 ? "Начать" : "Далее") + '</button>';
    }
    function close() {
      el.remove(); document.removeEventListener("keydown", onKey);
      store("tour-done", "1");
      if (done) done();
    }
    function onKey(e) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft" && i > 0) go(-1);
    }
    function go(d) { i += d; if (i >= TOUR.length) return close(); step(); var n = btns.querySelector('[data-a="next"]'); if (n) n.focus(); }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (e.target === el || (b && (b.classList.contains("notice-x") || b.dataset.a === "skip"))) return close();
      if (b && b.dataset.a === "next") go(1);
      if (b && b.dataset.a === "prev") go(-1);
    });
    document.addEventListener("keydown", onKey);
    welcome();
    btns.querySelector('[data-a="next"]').focus();
  }

  // ссылка «Как пользоваться» в подвале — показать обучение ещё раз
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-tour]");
    if (a) { e.preventDefault(); showTour(); }
  });

  // новичок закрыл знакомство — дальше сразу к заданиям: ни новости, ни вход вторым окном не открываем (вход предложит кнопка «Решение»)
  if (store("tour-done") === "1" || (navigator.webdriver && !window.mbTourTest)) showNotice();
  else showTour(function () { var nt = document.getElementById("notice"); if (nt) store("notice-seen", nt.getAttribute("data-id")); });

  // ушли входить с заполненными ответами — вернём их на место
  (function () {
    var K = "mb-keep";
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href*="vhod/"]'); if (!a) return;
      var v = {}, n = 0;
      document.querySelectorAll("article.task .ans").forEach(function (i) { if (i.value) { v[i.closest("article.task").id] = i.value; n++; } });
      if (n) try { sessionStorage.setItem(K, JSON.stringify({ p: location.pathname, v: v })); } catch (er) {}
    }, true);
    var d = null; try { d = JSON.parse(sessionStorage.getItem(K) || "null"); } catch (e) {}
    if (!d || d.p !== location.pathname) return;
    try { sessionStorage.removeItem(K); } catch (e) {}
    setTimeout(function () { Object.keys(d.v).forEach(function (id) { var t = document.getElementById(id), i = t && t.querySelector(".ans"); if (i && !i.value) { i.value = d.v[id]; i.dispatchEvent(new Event("input", { bubbles: true })); } }); }, 0);
  })();

  /* ---------- своя клавиатура для ответа: на телефонах у системной часто нет минуса ---------- */
  // телефон/планшет: основной указатель — палец, или есть тач и нет наведения (Android с «нестандартным» разрешением, iPad)
  var TOUCH = !!(window.matchMedia && (matchMedia("(pointer: coarse)").matches ||
    ((navigator.maxTouchPoints || 0) > 0 && matchMedia("(hover: none)").matches))) ||
    ((navigator.maxTouchPoints || 0) > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
  var KB = null, kbInput = null;
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)");
  function scrollMode() { return reduced && reduced.matches ? "instant" : "smooth"; }
  // поле только для чтения: системная клавиатура не открывается ни на iOS, ни на Android,
  // а наша не зависит от фокуса (на iPhone фокус теряется при нажатии на кнопку — из-за этого клавиатура сворачивалась)
  function prepAnswers(root) {
    if (!TOUCH) return;
    (root || document).querySelectorAll(".ans").forEach(function (i) {   // и для слов: системная подсказывает и сама правит буквы
      i.setAttribute("inputmode", "none"); i.readOnly = true; i.setAttribute("enterkeyhint", "done");
    });
  }
  prepAnswers();

  // держим: е → ё, ь → ъ (как в телефоне), ⌫ стирает подряд; shift — на одну букву, двойное нажатие — на все
  var KBHOLD = { "е": "ё", "ь": "ъ" }, kbUp = 0, kbUpAt = 0;
  function kbCase() {
    if (!KB) return;
    KB.classList.toggle("up", !!kbUp); KB.classList.toggle("lock", kbUp === 2);
    KB.querySelectorAll("[data-c]").forEach(function (b) { var c = b.getAttribute("data-k"); c = kbUp ? c.toUpperCase() : c; b.setAttribute("data-c", c); b.firstChild.nodeValue = c; });
    var s = KB.querySelector('[data-k="shift"]'); if (s) s.setAttribute("aria-pressed", kbUp ? "true" : "false");
  }
  function kbBuild() {
    KB = document.createElement("div");
    KB.className = "kb" + (/iPhone|iPad|iPod/.test(navigator.userAgent) ? " ios" : ""); KB.setAttribute("role", "group"); KB.setAttribute("aria-label", "Клавиатура для ответа");
    document.body.appendChild(KB);
    var down = {}, PE = !!window.PointerEvent;
    // палец попал между клавишами — берём ближайшую, как в настоящей клавиатуре
    var near = function (e) {
      var b = e.target.closest("button"); if (b) return b;
      var p = e.touches ? e.touches[0] : e, best = null, d0 = 26 * 26; if (!p) return null;
      KB.querySelectorAll("button").forEach(function (x) {
        var r = x.getBoundingClientRect(), dx = Math.max(r.left - p.clientX, 0, p.clientX - r.right), dy = Math.max(r.top - p.clientY, 0, p.clientY - r.bottom), d = dx * dx + dy * dy;
        if (d < d0) { d0 = d; best = x; }
      });
      return best;
    };
    var free = function (id) { var o = down[id]; if (!o) return; clearTimeout(o.t); clearInterval(o.i); o.b.classList.remove("dn"); delete down[id]; };
    var press = function (e) {
      if (e.cancelable) e.preventDefault();
      if (PE && e.type === "touchstart") return;   // одно нажатие = одно событие: где есть pointer, touch только гасим
      var b = near(e); if (!b) return;
      var id = e.pointerId || 0, k = b.getAttribute("data-k"), o = { b: b }; free(id); down[id] = o; b.classList.add("dn");
      if (k === "back") o.t = setTimeout(function () { o.i = setInterval(function () { kbPress("back"); }, 75); }, 420);
      else if (KBHOLD[k]) o.t = setTimeout(function () {
        var i = kbInput; if (!i || !i.value) return;
        var up = i.value.slice(-1) !== k, c = up ? KBHOLD[k].toUpperCase() : KBHOLD[k];
        i.value = i.value.slice(0, -1) + c; i.dispatchEvent(new Event("input", { bubbles: true })); b.setAttribute("data-c", c);
        setTimeout(kbCase, 400);
      }, 380);
      kbPress(k);
    };
    KB.addEventListener("pointerdown", press);
    KB.addEventListener("touchstart", press, { passive: false });
    ["pointerup", "pointercancel"].forEach(function (n) { window.addEventListener(n, function (e) { free(e.pointerId || 0); }); });
    if (!PE) KB.addEventListener("touchend", function () { free(0); });
    KB.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    KB.addEventListener("mousedown", function (e) { e.preventDefault(); });
    KB.addEventListener("click", function (e) { e.preventDefault(); });
  }
  // раскладка под задание: m — числа (математика), d — только цифры, a — русские буквы
  function kbKeys(l) {
    if (l === "a" && kbUp) { kbUp = 0; kbCase(); }
    if (KB.getAttribute("data-l") === l) return;
    KB.setAttribute("data-l", l);
    var btn = function (k) {
      return '<button type="button" tabindex="-1" data-k="' + k[0] + '"' + (k[2] ? ' class="' + k[2] + '"' : "") + (k[3] ? ' aria-label="' + k[3] + '"' : "") + ">" + (k[1] || k[0]) + "</button>";
    };
    if (l === "a") {
      var let1 = function (s) { return s.split("").map(function (c) { return '<button type="button" tabindex="-1" class="kl" data-k="' + c + '" data-c="' + c + '">' + c + (KBHOLD[c] ? "<sup>" + KBHOLD[c] + "</sup>" : "") + "</button>"; }).join(""); };
      var svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
      KB.innerHTML = '<div class="kb-abc"><div>' + let1("йцукенгшщзх") + "</div><div>" + let1("фывапролджэ") + "</div><div>" +
        btn(["shift", svg("M12 4l8 8.5h-4.5V20h-7v-7.5H4z"), "fn sh", "Большая буква"]) + let1("ячсмитьбю") + btn(["back", svg("M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"), "fn", "Стереть"]) + "</div><div>" +
        btn(["hide", svg("M4 5h16v9H4zM8 11h8M9 18l3 3 3-3"), "fn w15", "Скрыть клавиатуру"]) + btn(["-", "-", "", "Дефис"]) + btn([" ", "Пробел", "sp"]) + let1("ъ") + btn(["go", "Проверить", "go"]) + "</div></div>";
      kbCase(); return;
    }
    var keys = l === "d" ? "1234567890".split("").map(function (c) { return [c]; }).concat([["hide", "Скрыть", "fn"], ["back", "⌫", "fn", "Стереть"], ["go", "Проверить", "go"]])
      : [["1"], ["2"], ["3"], ["back", "⌫", "fn", "Стереть"], ["4"], ["5"], ["6"], ["-", "−", "fn", "Минус"],
      ["7"], ["8"], ["9"], [",", ",", "fn", "Запятая"], ["hide", "Скрыть", "fn"], ["0"], ["go", "Проверить", "go"]];
    KB.innerHTML = '<div class="kb-grid">' + keys.map(btn).join("") + "</div>";
  }
  function kbShow(input) {
    if (!KB) kbBuild();
    var kt = input.closest(".task"), kk = kt && kt.getAttribute("data-k"); kbKeys(kk === "word" ? "a" : kk ? "d" : "m");
    if (kbInput && kbInput !== input) kbInput.classList.remove("kb-focus");
    kbInput = input; input.classList.add("kb-focus");
    KB.classList.add("on"); document.body.classList.add("kb-open");
    setTimeout(function () {
      if (kbInput !== input || !input.isConnected) return;
      var r = (kt && kt.querySelector(".ru-cells") || input).getBoundingClientRect(), free = innerHeight - KB.offsetHeight - 24;
      if (r.bottom > free) scrollBy({ top: r.bottom - free, behavior: scrollMode() });
      else if (r.top < 70) scrollBy({ top: r.top - 90, behavior: scrollMode() });
    }, 30);
  }
  function kbHide() {
    if (!KB) return;
    KB.classList.remove("on"); document.body.classList.remove("kb-open");
    if (kbInput) { kbInput.classList.remove("kb-focus"); kbInput.blur(); }
    kbInput = null;
  }
  function kbPress(k) {
    var i = kbInput; if (!i) return;
    if (k === "hide") { kbHide(); return; }
    if (k === "shift") { var nw = Date.now(); kbUp = kbUp === 2 ? 0 : kbUp === 1 ? (nw - kbUpAt < 350 ? 2 : 0) : 1; kbUpAt = nw; kbCase(); return; }
    if (k === "go") {   // ответ принят — прячемся; если чего-то не хватает, остаёмся
      var tk = i.closest(".task"), vd = tk.querySelector(".verdict"); check(tk);
      if (vd && !vd.classList.contains("wait")) { kbHide(); setTimeout(function () { var r = vd.getBoundingClientRect(); if (r.bottom > innerHeight - 70 || r.top < 80) vd.scrollIntoView({ block: "center", behavior: scrollMode() }); }, 40); }
      return;
    }
    if (i.closest(".ru-seq")) { putCell(i.closest(".task"), k); return; }
    var v = i.value;
    if (k === "back") v = v.slice(0, -1);
    else { v = v + (kbUp ? k.toUpperCase() : k); if (kbUp === 1) { kbUp = 0; kbCase(); } }
    i.value = v;
    i.scrollLeft = i.scrollWidth;
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }
  document.addEventListener("input", function (e) {
    if (!e.target.matches || !e.target.matches(".task .ans")) return;
    var out = e.target.closest(".task").querySelector(".verdict");
    if (out) { out.textContent = ""; out.className = "verdict"; }
  });
  if (TOUCH) {
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (t.classList && t.classList.contains("ans")) { prepAnswers(t.parentNode); kbShow(t); return; }
      // тап мимо поля и мимо клавиатуры — прячем
      if (KB && KB.classList.contains("on") && !KB.contains(t) && !t.closest(".verdict, .tools, .opt")) kbHide();
    });
  }

  /* ---------- ответы ---------- */
  function decode(b64) {
    if (!b64) return "";
    try { return decodeURIComponent(escape(atob(b64))); } catch (e) { return ""; }
  }
  function norm(s) {
    return String(s).toLowerCase().replace(/\s+/g, "").replace(/−|–|—/g, "-").replace(/,/g, ".");
  }
  function same(user, right) {
    var u = norm(user);
    return right.split("|").some(function (r) {
      var v = norm(r);
      if (u === v) return true;
      var a = parseFloat(u), b = parseFloat(v);
      return /^-?\d*\.?\d+$/.test(u) && /^-?\d*\.?\d+$/.test(v) && Math.abs(a - b) < 1e-9;
    });
  }

  // русский язык: k = "set" — цифры в любом порядке, "seq" — порядок важен, "word" — слово; у математики k нет
  function digits(s) { return String(s).replace(/\D/g, ""); }
  function plainWord(s) { return String(s).toLowerCase().replace(/ё/g, "е").replace(/[^а-яa-z0-9]/g, ""); }
  function answerOk(task, value, right) {
    var k = task.getAttribute("data-k");
    if (k === "set") return !/[а-яa-z]/i.test(value) && digits(value).split("").sort().join("") === right;
    if (k === "seq") return !/[а-яa-z]/i.test(value) && digits(value) === right;
    if (k === "num") return !/[а-яa-z]/i.test(value) && right.split("|").indexOf(digits(value)) >= 0;
    if (k === "word") return right.split("|").some(function (r) { return plainWord(r) === plainWord(value); });
    return same(value, right);
  }
  // первичные баллы: в № 8 и 22 по русскому их два, при одной-двух ошибках — один
  function points(task, value, right) {
    if (answerOk(task, value, right)) return task.getAttribute("data-k") === "seq" ? 2 : 1;
    if (task.getAttribute("data-k") !== "seq") return 0;
    var d = digits(value); if (d.length !== right.length) return 0;
    var bad = 0; for (var i = 0; i < d.length; i++) if (d[i] !== right[i]) bad++;
    return bad <= 2 ? 1 : 0;
  }

  function check(task) {
    var input = task.querySelector(".ans"), out = task.querySelector(".verdict");
    var right = decode(task.getAttribute("data-a"));
    out.className = "verdict";
    if (!right) { out.textContent = "Ответы появятся позже"; out.classList.add("wait"); return; }
    if (!input.value.trim()) { out.textContent = "Введите ответ"; out.classList.add("wait"); return; }
    var kind = task.getAttribute("data-k"), hint = "";
    if (kind === "seq" && digits(input.value).length !== right.length) hint = "Нужно " + right.length + " цифр, по порядку букв";
    else if ((kind === "set" || kind === "num") && !digits(input.value)) hint = "Впишите номера цифрами";
    else if (kind === "word" && !plainWord(input.value)) hint = "Впишите слово";
    if (hint) { out.textContent = hint; out.classList.add("wait"); return; }   // не ответ, а опечатка — в статистику не идёт
    var good = answerOk(task, input.value, right);
    if (good) { out.textContent = "Верно"; out.classList.add("ok"); }
    else { out.textContent = points(task, input.value, right) ? "Неверно · 1 балл из 2" : "Неверно"; out.classList.add("bad"); }
    // для статистики в личном кабинете (account.js), если пользователь вошёл
    try { task.dispatchEvent(new CustomEvent("mb:check", { bubbles: true, detail: { ok: good, answer: input.value.trim() } })); } catch (e) {}
  }

  /* ---------- русский язык: ответ нажатием на варианты ---------- */
  // задания на соответствие: клетки А Б В Г Д, как в бланке. Каждая живёт сама по себе, пустая внутри ответа хранится как «_»
  function cellsOf(task) {
    var n = decode(task.getAttribute("data-a")).length, v = String((task.querySelector(".ans") || {}).value || "").replace(/[^\d_]/g, "").split(""), out = [];
    for (var i = 0; i < n; i++) out.push(/\d/.test(v[i] || "") ? v[i] : "");
    return out;
  }
  function curCell(task, c) { var e = c.indexOf(""); return task._at != null ? task._at : e; }   // −1: всё заполнено и клетка не выбрана
  function putCell(task, k) {
    var i = task.querySelector(".ans"), c = cellsOf(task), at = curCell(task, c), n = c.length;
    if (k === "back") {
      if (task._tap) { if (at >= 0) c[at] = ""; }                      // клетку выбрали сами: меняем только её
      else { var last = at < 0 ? n - 1 : at - 1; while (last >= 0 && !c[last]) last--; if (last < 0) return; c[last] = ""; task._at = last; }
    } else if (/^\d$/.test(k)) {
      if (at < 0) { var o = task.querySelector(".verdict"); o.textContent = "Чтобы исправить, нажмите на букву"; o.className = "verdict wait"; return; }
      c[at] = k; task._tap = false; task._at = null;
      for (var z = at + 1; z < n; z++) if (!c[z]) { task._at = z; break; }   // дальше — следующая пустая
    } else return;
    i.value = c.map(function (x) { return x || "_"; }).join("").replace(/_+$/, ""); i.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function drawPick(task) {
    var i = task.querySelector(".ans"), k = task.getAttribute("data-k"), d = digits(i ? i.value : "");
    task.querySelectorAll(".opt").forEach(function (o) {
      var on = d.indexOf(o.getAttribute("data-d")) >= 0;
      o.classList.toggle("on", on); if (k !== "seq") o.setAttribute("aria-checked", on ? "true" : "false");
    });
    if (k !== "seq") return;
    var c = cellsOf(task), at = curCell(task, c);
    task.querySelectorAll(".opt").forEach(function (o) {   // у выбранного варианта видно, к какой букве он отнесён
      var l = c.map(function (x, z) { return x === o.getAttribute("data-d") ? "АБВГДЕ"[z] : ""; }).join("");
      if (l) o.setAttribute("data-l", l); else o.removeAttribute("data-l");
    });
    task.querySelectorAll(".ru-cells button").forEach(function (b, x) {
      b.lastChild.textContent = c[x]; b.classList.toggle("cur", x === at);
      b.setAttribute("aria-label", b.firstChild.textContent + ": " + (c[x] || "пусто") + (x === at ? ", выбрана" : ""));
    });
  }
  function prepPick(task) {
    var k = task.getAttribute("data-k"), i = task.querySelector(".ans"); if (!i || task._pick || !/^(set|num|seq)$/.test(k || "")) return;
    task._pick = 1;
    var body = task.querySelector(".body"), own = function (q) { return [].filter.call(body.querySelectorAll(q), function (x) { return !x.closest(".sol, .ru-src, .crit"); }); };
    var ol = own(".ru-o")[0], els = ol ? [].slice.call(ol.children) : k === "seq" ? [] : own(".rg");
    els.forEach(function (x, z) {
      var d = ol ? z + 1 : +digits(x.textContent); if (!d || d > 9) return;
      x.classList.add("opt"); x.setAttribute("data-d", d); x.tabIndex = 0; x.setAttribute("role", k === "set" ? "checkbox" : k === "num" ? "radio" : "button");
    });
    if (ol && els.length) ol.classList.add("ru-pick");
    if (k === "seq") {
      var n = decode(task.getAttribute("data-a")).length, box = document.createElement("div"); if (!n) return;
      box.className = "ru-cells"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Ответ по буквам");
      box.innerHTML = "АБВГДЕ".slice(0, n).split("").map(function (c) { return '<button type="button"><i>' + c + "</i><b></b></button>"; }).join("");
      i.parentNode.insertBefore(box, i); i.parentNode.classList.add("ru-seq"); i.tabIndex = -1;
    }
    drawPick(task);
  }
  if (RUS) {
    var prepAll = function (root) { if (root.matches && root.matches(".task")) prepPick(root); else root.querySelectorAll && root.querySelectorAll(".task[data-k]").forEach(prepPick); };
    prepAll(document);
    // подсказка у первого такого задания: у каждого способа ответа своя, пока ученик ни разу так не ответил
    var tip = null, tapKey = function (x) { return "ru-tap-" + (x.getAttribute("data-k") === "seq" ? "seq" : x.querySelector(".ru-pick") ? "list" : "mark"); };
    var t0 = [].filter.call(document.querySelectorAll(".task"), function (x) { return x._pick && x.offsetParent && x.querySelector(".opt"); })[0];
    if (t0 && store(tapKey(t0)) !== "1") {
      tip = document.createElement("p"); tip.className = "ru-tip"; var ty = tapKey(t0);
      tip.textContent = ty === "ru-tap-seq" ? "Нажмите на вариант, и его номер встанет в клетку А, следующий — в Б. Клетки внизу, любую можно выбрать и исправить." : ty === "ru-tap-list" ? "Нажимайте прямо на номера, ответ впишется сам." : "Нажимайте на цифры в тексте, ответ впишется сам.";
      var m0 = ty === "ru-tap-seq" && (t0.querySelector(".ru-m") || t0.querySelector(".ru-pick")); (m0 || t0.querySelector(".tools")).insertAdjacentElement("beforebegin", tip);
    }
    new MutationObserver(function (l) { l.forEach(function (m) { m.addedNodes.forEach(function (x) { if (x.nodeType === 1) prepAll(x); }); }); }).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    document.addEventListener("input", function (e) { var t = e.target.matches && e.target.matches(".task .ans") && e.target.closest(".task"); if (t && t._pick) drawPick(t); });
    var pickOpt = function (o) {
      var task = o.closest(".task"), i = task.querySelector(".ans"), k = task.getAttribute("data-k"), d = o.getAttribute("data-d"), v = digits(i.value);
      if (tip) { tip.remove(); tip = null; } store(tapKey(task), "1");
      if (k === "seq") {   // повторное нажатие на уже вписанный номер убирает его, если не выбрана другая клетка
        var cs = cellsOf(task), was = cs.indexOf(d);
        if (was >= 0 && !task._tap) { task._at = was; task._tap = true; putCell(task, "back"); task._tap = false; }
        else putCell(task, d);
        return;
      }
      i.value = k === "num" ? (v === d ? "" : d) : (v.indexOf(d) >= 0 ? v.split(d).join("") : v + d).split("").sort().join("");
      i.dispatchEvent(new Event("input", { bubbles: true }));
    };
    document.addEventListener("click", function (e) {
      var c = e.target.closest(".ru-cells button"), o = e.target.closest(".opt"), t;
      if (c) {
        t = c.closest(".task"); t._at = [].indexOf.call(c.parentNode.children, c); t._tap = true; drawPick(t);
        if (TOUCH) { t.querySelectorAll(".ans").forEach(function (i) { i.readOnly = true; }); kbShow(t.querySelector(".ans")); }
      } else if (o && !e.target.closest("a, button, input") && !(window.getSelection && String(getSelection()))) pickOpt(o);
    });
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target, c = t.closest && t.closest(".ru-cells");
      if (c && (/^\d$/.test(e.key) || e.key === "Backspace")) { e.preventDefault(); putCell(c.closest(".task"), e.key === "Backspace" ? "back" : e.key); var cur = c.querySelector(".cur") || c.lastChild; cur.focus(); }
      else if (c && e.key === "Enter") { e.preventDefault(); check(c.closest(".task")); }
      else if (t.classList && t.classList.contains("opt") && (e.key === " " || e.key === "Enter")) { e.preventDefault(); pickOpt(t); }
    });
  }

  /* ---------- русский язык: один текст на экране, список заданий и «Дальше» ---------- */
  if (RUS && document.body.classList.contains("k-task")) (function () {
    var sets = [].slice.call(document.querySelectorAll(".ru-set")), one = sets.length > 1, arts = [].slice.call(document.querySelectorAll(".doc > .task, .ru-qs > .task"));
    var items = one ? sets : arts, W = one ? "Текст" : "Задание", now = 0;
    if (items.length < 2) return;
    var top = function (el) { el.scrollIntoView({ block: "start", behavior: "instant" }); };
    var chips = document.querySelectorAll(".ru-nav a.pill");
    var pos = document.createElement("button"); pos.type = "button"; pos.className = "ru-pos"; pos.setAttribute("aria-haspopup", "dialog"); 
    var bar = document.createElement("div"); bar.className = "ru-bar"; bar.setAttribute("role", "navigation"); bar.setAttribute("aria-label", one ? "Переход по текстам" : "Переход по заданиям");
    bar.innerHTML = '<button type="button" class="ru-go" data-s="-1" aria-label="Назад"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="ru-go" data-s="1" aria-label="Вперёд"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>';
    bar.insertBefore(pos, bar.lastChild); document.body.appendChild(bar); document.body.classList.add("has-bar");
    bar.addEventListener("click", function (e) {
      var g = e.target.closest(".ru-go"), x = g && items[now + +g.getAttribute("data-s")]; if (!x) return;
      kbHide(); if (one) location.hash = x.id; else { now = items.indexOf(x); top(x); draw(); }
    });
    var step = null;
    function title(x) { var h = x && x.querySelector("h2"); return h ? h.textContent : ""; }
    function draw() {
      pos.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h9"/></svg><span>' + W + " " + (now + 1) + " из " + items.length + "</span>";
      bar.firstChild.disabled = !now; bar.lastChild.disabled = now === items.length - 1;
      if (!one) return;
      chips.forEach(function (c) {
        var on = c.getAttribute("href") === "#" + sets[now].id; c.classList.toggle("cur", on); if (on) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current");
        if (on && c.parentNode.scrollWidth > c.parentNode.clientWidth) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.clientWidth / 2 + c.offsetWidth / 2;
      });
      var a = sets[now - 1], b = sets[now + 1];
      step.innerHTML = (a ? '<a class="card" href="#' + a.id + '"><span>← Текст ' + now + "</span>" + esc(title(a)) + "</a>" : "<i></i>") + (b ? '<a class="card right" href="#' + b.id + '"><span>Текст ' + (now + 2) + " →</span>" + esc(title(b)) + "</a>" : "");
    }
    function show(set) { var i = sets.indexOf(set); if (i < 0) return; sets[now].classList.remove("cur"); sets.forEach(function (s) { s.classList.toggle("cur", s === set); }); now = i; kbHide(); draw(); }
    function byHash() { var id = decodeURIComponent(location.hash.slice(1)), nn = /^no(\d+)$/.exec(id), el = nn ? document.querySelector('.ru-qs > .task[data-no="' + nn[1] + '"]') : id && document.getElementById(id); return el && el.closest(".ru-set") ? el : null; }
    if (one) {
      step = document.createElement("nav"); step.className = "pager ru-step"; step.setAttribute("aria-label", "Соседние тексты"); sets[sets.length - 1].insertAdjacentElement("afterend", step);
      var el0 = byHash(); show(el0 ? el0.closest(".ru-set") : sets[0]);
      if (el0 && /^#no/.test(location.hash)) setTimeout(function () { top(el0); }, 60);
      window.addEventListener("hashchange", function () { var el = location.hash ? byHash() : sets[0]; if (!el) return; if (!el.closest(".ru-set").classList.contains("cur")) show(el.closest(".ru-set")); top(el); });
    } else {
      draw();
      var tick = 0, where = function () {
        tick = 0; var line = innerHeight * .4, lo = 0, hi = arts.length - 1;
        while (lo < hi) { var m = (lo + hi + 1) >> 1; if (arts[m].getBoundingClientRect().top <= line) lo = m; else hi = m - 1; }
        if (lo !== now) { now = lo; draw(); }
      };
      window.addEventListener("scroll", function () { if (!tick) tick = requestAnimationFrame(where); }, { passive: true });
    }
    // что уже решено: отметки из аккаунта, у гостя — то, что проверено на этой странице
    function state(x) {
      var l = x.matches(".task") ? [x] : [].slice.call(x.querySelectorAll(".task")), ok = 0, bad = 0;
      l.forEach(function (t) { var v = t.querySelector(".verdict"); if (t.classList.contains("done-bad") || (v && v.classList.contains("bad"))) bad++; else if (t.classList.contains("done-ok") || (v && v.classList.contains("ok"))) ok++; });
      return bad ? "has-bad" : ok && ok === l.length ? "is-ok" : ok ? "is-part" : "";
    }
    var box = null, back = null;
    function close() { if (!box) return; box.remove(); box = null; document.removeEventListener("keydown", esc1); pos.focus({ preventScroll: true }); }
    function esc1(e) { if (e.key === "Escape") close(); }
    pos.addEventListener("click", function () {
      if (box) { close(); return; }
      kbHide();
      box = document.createElement("div"); box.className = "ru-list";
      box.innerHTML = '<div class="ru-sheet" role="dialog" aria-modal="true" aria-label="' + (one ? "Тексты" : "Задания") + '"><div class="ru-sh"><b>' + (one ? "Тексты" : "Задания") + '</b><button type="button" class="pill" data-x>Закрыть</button></div>' +
        '<div class="ru-nav">' + items.map(function (x, i) { var s = state(x); return '<a class="pill ' + s + (i === now ? " cur" : "") + '" href="#' + x.id + '"' + (one ? ' title="' + esc(title(x)) + '"' : "") + (s ? ' aria-label="' + (i + 1) + ", " + ({ "is-ok": "решено", "is-part": "решено не всё", "has-bad": "есть ошибка" })[s] + '"' : "") + ">" + (i + 1) + "</a>"; }).join("") +
        '</div><p class="ru-key"><i class="is-ok"></i>верно' + (one ? '<i class="is-part"></i>не всё решено' : "") + '<i class="has-bad"></i>есть ошибка</p></div>';
      document.body.appendChild(box);
      var cur = box.querySelector(".cur"); if (cur) { cur.scrollIntoView({ block: "center", behavior: "instant" }); cur.focus({ preventScroll: true }); }
      document.addEventListener("keydown", esc1);
      box.addEventListener("click", function (e) {
        var a = e.target.closest("a"); if (e.target === box || e.target.closest("[data-x]")) close();
        if (a) { e.preventDefault(); var id = a.getAttribute("href"); close(); if (location.hash === id) top(document.getElementById(id.slice(1))); else location.hash = id; }
      });
    });
    // после проверки — кнопка к следующему заданию или тексту
    document.addEventListener("mb:check", function (e) {
      var t = e.target, i = arts.indexOf(t); if (i < 0 || t.querySelector(".next-btn") || !arts[i + 1]) return;
      var far = one && arts[i + 1].closest(".ru-set") !== t.closest(".ru-set"), b = document.createElement("button");
      b.type = "button"; b.className = "pill next-btn"; b.textContent = far ? "Следующий текст" : "Дальше";
      b.addEventListener("click", function () { kbHide(); if (far) location.hash = arts[i + 1].closest(".ru-set").id; else top(arts[i + 1]); });
      t.querySelector(".verdict").insertAdjacentElement("afterend", b);
    });
  })();

  /* ---------- решения аналогов: открываются после входа (их выдаёт API) ---------- */
  var SOL_API = document.body.getAttribute("data-api") || "";
  function solToken() { try { return localStorage.getItem("mb-token") || ""; } catch (e) { return ""; } }
  function loginHref(task) {
    var root = document.body.getAttribute("data-root") || "/";
    return root + "vhod/?next=" + encodeURIComponent(location.pathname + location.search + "#" + task.id);
  }
  function lockCard(task, why) {
    var soon = why === "soon";
    return '<div class="sol-lock">' +
      '<svg class="sol-lock-i" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/></svg>' +
      '<div><b>' + (soon ? "Решения скоро откроются" : SOLT[0] + " — после входа") + '</b>' +
      '<p>' + (soon ? "Пошаговые решения откроются после регистрации. Вход на сайте появится совсем скоро."
                    : (RUS ? "Войдите, чтобы бесплатно посмотреть простое объяснение с разбором каждого варианта." : "Войдите, чтобы бесплатно посмотреть пошаговое решение.")) + '</p>' +
      (soon ? "" : '<a class="btn sol-login" href="' + loginHref(task) + '">Войти и открыть ' + SOLT[0].toLowerCase() + '</a>') +
      '</div></div>';
  }
  function showBox(box, btn, open) {
    if (open) box.removeAttribute("hidden"); else box.setAttribute("hidden", "");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    var nm = btn.closest(".task").getAttribute("data-open");
    btn.textContent = nm ? (open ? "Скрыть пример" : nm) : open ? SOLT[1] : SOLT[0];
  }
  // длинные формулы на телефоне: уменьшаем (до 60%), остальное — прокрутка вбок
  function fitMath(box) {
    box.querySelectorAll('mjx-container[display="true"]').forEach(function (m) {
      m.style.fontSize = "";
      var cw = m.clientWidth, sw = m.scrollWidth, fs = parseFloat(getComputedStyle(m).fontSize) || 16;
      if (sw > cw + 2) m.style.fontSize = (fs * Math.max(0.6, cw / sw)).toFixed(2) + "px";
    });
  }

  function lockedSolution(task, btn, box) {
    if (!box.hasAttribute("hidden")) { showBox(box, btn, false); return; }
    if (box.getAttribute("data-ok") && task.dataset.src !== "egkr" && solToken()) { showBox(box, btn, true); return; }
    if (!SOL_API) { box.innerHTML = lockCard(task, "soon"); showBox(box, btn, true); return; }
    var tk = solToken();
    if (!tk) {   // приглашение уже есть на месте — всплывающее не нужно
      document.querySelectorAll(".toast").forEach(function (t) { if (t.querySelector('a[href*="vhod/"]')) t.remove(); });
      box.innerHTML = lockCard(task, "login"); showBox(box, btn, true); return;
    }
    box.innerHTML = '<p class="wait sol-wait">' + (RUS ? "Загружаем объяснение…" : "Загружаем решение…") + '</p>'; showBox(box, btn, true);
    var solId = task.dataset.solId || task.id.replace(/^t/, "");
    fetch(SOL_API + "/api/sol?id=" + encodeURIComponent(solId), { cache: "no-store", headers: { Authorization: "Bearer " + tk } })
      .then(function (r) {
        if (r.status === 401) { try { if (solToken() === tk) { localStorage.removeItem("mb-token"); localStorage.removeItem("mb-user"); } } catch (e) {} throw "login"; }
        if (!r.ok) throw "err";
        return r.json();
      })
      .then(function (j) {
        if (tk !== solToken()) throw "login";
        var html = j && j.sol && j.sol[solId];
        if (!html) { box.innerHTML = '<p class="wait">Решение к этой задаче появится позже.</p>'; return; }
        box.innerHTML = '<div class="sol-head">' + (task.getAttribute("data-open") || SOLT[0]) + '</div>' + html;
        box.setAttribute("data-ok", "1");
        box.classList.add("sol-in");
        var page = task.closest("[data-set]");
        if (page && page.mathReady) {
          page.mathReady = page.mathReady.then(function () {
            if (tk !== solToken() || !window.MathJax || !MathJax.typesetPromise) return;
            return MathJax.typesetPromise([box]).then(function () { fitMath(box); });
          }).catch(function () {});
        } else if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([box]).then(function () { fitMath(box); }).catch(function () {});
      })
      .catch(function (e) {
        box.innerHTML = e === "login" ? lockCard(task, "login")
          : '<p class="wait">Не получилось загрузить решение. Проверьте интернет и нажмите «Решение» ещё раз.</p>';
      });
  }

  // вернулись со страницы входа — сразу открываем решение, ради которого входили
  (function () {
    var id; try { id = sessionStorage.getItem("mb-opensol"); } catch (e) {}
    if (!id || !solToken()) return;
    try { sessionStorage.removeItem("mb-opensol"); } catch (e) {}
    var task = document.getElementById(id), btn = task && task.querySelector(".sol-btn");
    if (btn) setTimeout(function () { task.scrollIntoView({ block: "center" }); btn.click(); }, 300);
  })();

  // прямая ссылка на задачу: формулы дорисовываются после прокрутки и сдвигают страницу —
  // возвращаемся к задаче, пока человек сам не начал листать
  (function () {
    var run = 0, stop = function () { run++; };
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (n) { window.addEventListener(n, stop, { passive: true, capture: true }); });
    function target() {
      var el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      return el && el.matches("article.task") ? el : null;
    }
    function hold() {
      var id = ++run, fix = function () {
        var el = id === run && target(); if (!el) return;
        var top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        if (Math.abs(el.getBoundingClientRect().top - top) > 4) el.scrollIntoView({ behavior: "instant", block: "start" });
      };
      var later = function () { fix(); [300, 1000].forEach(function (t) { setTimeout(fix, t); }); };
      var page = target() && target().closest("[data-set]");
      var mj = (page && page.mathReady) || (window.MathJax && MathJax.startup && MathJax.startup.promise);
      if (mj) mj.then(later, later); else later();
    }
    if (target()) {
      var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      // «Назад» и обновление страницы: браузер сам вернёт прежнее место
      if (!nav || nav.type === "navigate") {
        if (document.readyState === "complete") hold(); else { var first = run; window.addEventListener("load", function () { if (run === first) hold(); }); }
      }
    }
    if (document.body.classList.contains("k-egkr")) window.addEventListener("hashchange", function () { if (target()) hold(); });
  })();

  function toggleSolution(task, btn) {
    var box = task.querySelector(".sol");
    if (task.getAttribute("data-sol") === "lock") { lockedSolution(task, btn, box); return; }
    if (!box.innerHTML.trim()) {
      box.innerHTML = '<p class="wait">Решение появится позже.</p>';
      box.setAttribute("data-empty", "1");
    }
    var open = box.hasAttribute("hidden");
    if (open) box.removeAttribute("hidden"); else box.setAttribute("hidden", "");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.textContent = open ? SOLT[1] : SOLT[0];
    if (open && window.MathJax && MathJax.typesetPromise && !box.hasAttribute("data-empty")) MathJax.typesetPromise([box]);
  }

  document.addEventListener("click", function (e) {
    var t = e.target, task = t.closest && t.closest(".task");
    if (task && t.classList.contains("check")) { check(task); return; }
    if (task && t.classList.contains("sol-btn")) { toggleSolution(task, t); return; }
    if (task && t.classList.contains("sol-login")) { try { sessionStorage.setItem("mb-opensol", task.id); } catch (e2) {} return; }
    if (task && t.classList.contains("draw-btn")) { toggleDraw(task, t); return; }
    var dt = t.closest && t.closest(".draw-tools button");
    if (task && dt) { drawCommand(task, dt); return; }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.classList && e.target.classList.contains("ans")) check(e.target.closest(".task"));
  });


  /* ---------- черновик: рисование поверх задания ---------- */
  var DRAW_COLOR = "#e3000f";
  function drawState(task) { return task._draw; }

  function toggleDraw(task, btn) {
    var st = drawState(task);
    if (st && st.on) {
      st.on = false; st.canvas.classList.remove("on"); st.bar.hidden = true; st.pad.hidden = true;
      btn.setAttribute("aria-pressed", "false"); btn.classList.remove("active"); return;
    }
    if (!st) st = initDraw(task);
    st.on = true; st.canvas.classList.add("on"); st.bar.hidden = false; st.pad.hidden = false;
    btn.setAttribute("aria-pressed", "true"); btn.classList.add("active");
    fit(st);
  }

  function initDraw(task) {
    var body = task.querySelector(".body");
    var canvas = document.createElement("canvas");
    canvas.className = "draw-layer";
    body.insertBefore(canvas, body.firstChild);
    var bar = document.createElement("div");
    bar.className = "draw-tools"; bar.hidden = true;
    bar.innerHTML = '<button type="button" data-tool="pen" class="sel" title="Маркер"><i class="dot"></i>Маркер</button>' +
      '<button type="button" data-tool="eraser" title="Ластик">Ластик</button>' +
      '<button type="button" data-cmd="undo" title="Отменить последний штрих">Отменить</button>' +
      '<button type="button" data-cmd="clear" title="Стереть всё">Очистить</button>';
    task.querySelector(".tools").appendChild(bar);
    // чистое место под условием — для записей
    var pad = document.createElement("div");
    pad.className = "draw-pad"; pad.hidden = true;
    body.insertBefore(pad, body.querySelector(".tools"));
    var st = { canvas: canvas, bar: bar, body: body, pad: pad, ctx: canvas.getContext("2d"), ops: [], cur: null, tool: "pen", on: false };
    task._draw = st;

    function pos(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    canvas.addEventListener("pointerdown", function (e) {
      if (!st.on) return;
      e.preventDefault(); canvas.setPointerCapture(e.pointerId);
      st.cur = { tool: st.tool, pts: [pos(e)] }; st.ops.push(st.cur); redraw(st);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!st.cur) return;
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (var i = 0; i < evs.length; i++) st.cur.pts.push(pos(evs[i]));
      redraw(st);
    });
    function end() { st.cur = null; }
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
    window.addEventListener("resize", function () { if (st.on) fit(st); });
    return st;
  }

  // холст — от верха задания до строки с кнопками, чтобы поле ответа оставалось доступным
  function fit(st) {
    var tools = st.body.querySelector(".tools");
    var w = st.body.clientWidth, h = Math.max(60, tools.offsetTop - 4);
    var k = window.devicePixelRatio || 1;
    st.canvas.style.width = w + "px"; st.canvas.style.height = h + "px";
    st.canvas.width = Math.round(w * k); st.canvas.height = Math.round(h * k);
    st.ctx.setTransform(k, 0, 0, k, 0, 0);
    redraw(st);
  }

  // плавная линия: кривые через середины соседних точек
  function stroke(ctx, pts) {
    if (pts.length === 1) { ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], ctx.lineWidth / 2, 0, 7); ctx.fill(); return; }
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    var l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]); ctx.stroke();
  }

  function redraw(st) {
    var c = st.ctx; c.clearRect(0, 0, st.canvas.width, st.canvas.height);
    c.lineCap = "round"; c.lineJoin = "round";
    st.ops.forEach(function (op) {
      c.globalCompositeOperation = op.tool === "eraser" ? "destination-out" : "source-over";
      c.strokeStyle = c.fillStyle = op.tool === "eraser" ? "#000" : DRAW_COLOR;
      c.lineWidth = op.tool === "eraser" ? 26 : 3;
      stroke(c, op.pts);
    });
    c.globalCompositeOperation = "source-over";
  }

  function drawCommand(task, b) {
    var st = drawState(task); if (!st) return;
    if (b.dataset.tool) {
      st.tool = b.dataset.tool;
      st.bar.querySelectorAll("[data-tool]").forEach(function (x) { x.classList.toggle("sel", x === b); });
      st.canvas.classList.toggle("erase", st.tool === "eraser");
    } else if (b.dataset.cmd === "undo") { st.ops.pop(); redraw(st); }
    else if (b.dataset.cmd === "clear") { st.ops = []; redraw(st); }
  }


  /* ---------- ошибки и отзывы ---------- */
  var FB = {};
  try { FB = JSON.parse((document.getElementById("feedback-cfg") || {}).textContent || "{}"); } catch (e) { FB = {}; }

  function openFeedback(task) {
    var tid = task ? task.id.replace(/^t/, "") : "";
    var where = location.href.split("#")[0] + (tid ? "#t" + tid : "");
    var el = document.createElement("div");
    el.className = "notice fb";
    var info = tid ? '<div class="fb-id">Задача <b>' + tid + '</b> <button type="button" class="fb-copy">Скопировать номер</button></div>' : "";
    var main;
    if (FB.form) {
      var google = /docs\.google\.com\/forms/.test(FB.form);
      var u = FB.form + (FB.form.indexOf("?") < 0 ? "?" : "&") +
        (google ? "embedded=true" : "iframe=1&task=" + encodeURIComponent(tid) + "&page=" + encodeURIComponent(where));
      main = '<iframe class="fb-frame" src="' + u + '" title="Форма обратной связи"></iframe>';
    } else {
      var links = (FB.tg ? '<a class="btn red" target="_blank" rel="noopener" href="' + FB.tg + '">Написать в Телеграм</a>' : "") +
                  (FB.vk ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + FB.vk + '">Написать ВКонтакте</a>' : "");
      main = '<p>' + (tid ? "Опишите, что не так с задачей: опечатка в условии, неверный ответ, не виден рисунок. Номер задачи укажите в сообщении." :
             "Напишите, что не работает, чего не хватает или что понравилось — мы читаем всё.") + '</p>' +
             '<div class="notice-actions">' + (links || '<p class="wait">Контакты скоро появятся.</p>') + '</div>';
    }
    el.innerHTML = '<div class="notice-box fb-box" role="dialog" aria-modal="true" aria-labelledby="fb-title">' +
      '<button class="notice-x" type="button" aria-label="Закрыть">×</button>' +
      '<h2 id="fb-title">' + (tid ? "Нашли ошибку?" : "Отзыв и поддержка") + '</h2>' + info + main + '</div>';
    document.body.appendChild(el);
    function close() { el.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    el.addEventListener("click", function (e) {
      if (e.target === el || e.target.closest(".notice-x")) return close();
      var c = e.target.closest(".fb-copy");
      if (c) {
        var done = function () { c.textContent = "Скопировано"; };
        if (navigator.clipboard) navigator.clipboard.writeText(tid).then(done, done); else done();
      }
    });
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest && t.closest("[data-feedback]")) { e.preventDefault(); openFeedback(null); return; }
    if (t.classList && t.classList.contains("report")) { openFeedback(t.closest(".task")); }
  });

  /* ---------- увеличение рисунка ---------- */
  var z = document.getElementById("zoom");
  if (z) {
    var zi = z.querySelector("img");
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (t.tagName === "IMG" && t.classList.contains("fig")) {
        // увеличиваем до 3× одним коэффициентом по обеим осям, но не больше экрана
        var k = Math.min(3, (innerWidth - 48) / t.naturalWidth, (innerHeight - 48) / t.naturalHeight);
        zi.src = t.src;
        zi.style.width = t.naturalWidth * k + "px";
        zi.style.height = t.naturalHeight * k + "px";
        z.classList.add("on");
      } else if (z.contains(t)) { z.classList.remove("on"); }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") z.classList.remove("on"); });
  }

  /* ---------- русский язык: общий текст к № 1–3 и 23–26 ---------- */
  var GRP = RUS ? [[1, 2, 3], [23, 24, 25, 26, 27]] : [];
  function grpOf(no) { return GRP.filter(function (g) { return g.indexOf(+no) >= 0; })[0]; }
  function srcText(t, open) {
    return t.text ? '<details class="ru-src"' + (open ? " open" : "") + '><summary>' + (t.text.own ? "Текст «" + t.text.title + "»" : "Текст: " + t.text.title) + '</summary><div class="ru-txt">' + t.text.html + "</div></details>" : "";
  }
  // целый набор: текст напечатан на сайте и к нему есть все номера
  function whole(l) { return l.filter(function (t) { return t.text && t.text.own && !t.old && !t.f && !t.h; }); }
  function ownText(l) { var w = l.filter(function (t) { return t.text && t.text.own; }); return w.length ? w : l; }   // текст прямо на странице удобнее ссылки на архив

  /* ---------- общее для «Варианта» и «Тренировки» ---------- */
  var cache = {};
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // Пока идёт запрос, повторные действия используют ту же загрузку. Сбой не кэшируем.
  var pendingData = Object.create(null);
  function load(no) {
    if (cache[no]) return Promise.resolve(cache[no]);
    if (pendingData[no]) return pendingData[no];
    pendingData[no] = fetch("../data/" + no + ".json").then(function (r) {
      if (!r.ok) throw Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      if (!Array.isArray(d)) throw Error("Неверный формат списка");
      if (RUS && grpOf(no)) return load("texts").then(function (tx) {
        d.forEach(function (t) { t.text = tx.filter(function (x) { return x.x === t.x; })[0]; });
        cache[no] = d; return d;
      });
      cache[no] = d;
      return d;
    }).finally(function () { delete pendingData[no]; });
    return pendingData[no];
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  // label — что написать слева (номер ЕГЭ или порядковый), withSrc — подпись источника над условием
  function taskHtml(n, t, label, withSrc) {
    var tools = (n.part === 1
      ? '<input class="ans" type="text" ' + (t.k === "word" ? 'data-w autocapitalize="off" spellcheck="false" ' : "") + 'inputmode="' + (TOUCH ? "none\" readonly=\"readonly" : t.k === "word" ? "text" : "decimal") + '" autocomplete="off" placeholder="' + (t.k === "word" ? "Слово" : t.k === "num" ? "Номер" : t.k ? "Цифры" : "Ваш ответ") + '" aria-label="Ответ к заданию ' + n.no + '">' +
        '<button class="pill check" type="button">Проверить</button><span class="verdict" aria-live="polite"></span>'
      : '<button class="pill crit-btn" type="button" aria-expanded="false">Оценить</button>') + '<button class="pill sol-btn" type="button" aria-expanded="false">' + (t.o || SOLT[0]) + '</button>' +
      '<button class="pill draw-btn" type="button" aria-pressed="false">Черновик</button>' +
      '<button class="report" type="button">Нашли ошибку?</button>';
    var own = t.src && t.src !== "fipi";
    var lab = n.lab || n.no;
    var href = own && !RUS ? "#t" + esc(t.id) : "../" + (n.slug || "zadanie-" + n.no) + "/" + (RUS ? (t.old ? "prezhniy-format/" : own ? "analogi/" : "") : "") + "#t" + esc(t.id);
    return '<article class="task" id="t' + esc(t.id) + '" data-a="' + esc(t.a) + '"' + (t.a2 ? ' data-a2="' + esc(t.a2) + '"' : "") + (t.k ? ' data-k="' + t.k + '"' : "") + (t.o ? ' data-open="' + esc(t.o) + '"' : "") + ' data-no="' + n.no + '" data-part="' + n.part + '" data-src="' + esc(t.src || "fipi") + '"' + (t.lk ? ' data-sol="lock"' : "") + '>' +
      '<a class="idx" href="' + href + '" title="' + esc(n.title) + " · " + esc(t.lab || "банк ФИПИ: " + t.id) + '">' + esc(label == null ? lab : label) + '</a>' +
      '<div class="body">' + (withSrc ? '<span class="srcl' + (own ? " own" : "") + '">№ ' + lab + " · " + esc(t.lab || "Банк ФИПИ") + "</span>" : "") +
      (t.text ? srcText(t, !box && !tr ? false : box || label === n.no ? n.no === grpOf(n.no)[0] : true) : "") + t.html + '<div class="tools">' + tools + '</div>' + (n.part === 2 ? '<div class="crit" hidden></div>' : "") + '<div class="sol" hidden>' + (t.sol || "") + '</div></div></article>';
  }
  function typeset(el) {
    var nodes = Array.isArray(el) ? el : [el];
    if (nodes.length && window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise(nodes).catch(function () {});
  }

  /* ---------- вторая часть: самопроверка по критериям ФИПИ ---------- */
  var CRIT = {
    13: [[2, "Обоснованно получены верные ответы в обоих пунктах."],
         [1, "Обоснованно получен верный ответ в пункте а) ИЛИ ответы неверны из-за вычислительной ошибки, но все шаги решения обоих пунктов верны."]],
    14: [[3, "Верно доказан пункт а) и обоснованно получен верный ответ в пункте б)."],
         [2, "Обоснованно получен верный ответ в пункте б) ИЛИ пункт а) доказан, а в пункте б) ответ неверный из-за арифметической ошибки."],
         [1, "Верно доказан пункт а) ИЛИ в обоснованном решении пункта б) арифметическая ошибка ИЛИ верный ответ в б) получен с помощью недоказанного утверждения а)."]],
    15: [[2, "Обоснованно получен верный ответ."],
         [1, "Ответ отличается от верного только включением/исключением граничных точек ИЛИ неверный ответ из-за вычислительной ошибки при верном ходе решения."]],
    16: [[2, "Обоснованно получен верный ответ."],
         [1, "Верно построена математическая модель (описано, как она составлена)."]],
    17: [[3, "Верно доказан пункт а) и обоснованно получен верный ответ в пункте б)."],
         [2, "Обоснованно получен верный ответ в пункте б) ИЛИ пункт а) доказан, а в пункте б) ответ неверный из-за арифметической ошибки."],
         [1, "Верно доказан пункт а) ИЛИ в обоснованном решении пункта б) арифметическая ошибка ИЛИ верный ответ в б) получен с помощью недоказанного утверждения а)."]],
    18: [[4, "Обоснованно получен верный ответ."],
         [3, "Верным рассуждением получено множество значений a, отличающееся от верного только включением/исключением граничных точек."],
         [2, "Верным рассуждением получены все граничные точки искомого множества значений a."],
         [1, "Верно найдена хотя бы одна граничная точка ИЛИ задача верно сведена к исследованию расположения графиков или корней."]],
    19: [[4, "Обоснованно получены верные ответы в пунктах а), б) и в)."],
         [3, "Обоснованно получен верный ответ в пункте в) и хотя бы в одном из пунктов а) или б)."],
         [2, "Обоснованно получены верные ответы в пунктах а) и б) ИЛИ обоснованно получен верный ответ в пункте в)."],
         [1, "Обоснованно получен верный ответ хотя бы в одном из пунктов а) или б)."]]
  };
  var CRITMAX = { 13: 2, 14: 3, 15: 2, 16: 2, 17: 3, 18: 4, 19: 4, 27: 22 };
  function balls(k) { var a = k % 10, b = k % 100; return k + (a === 1 && b !== 11 ? " балл" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? " балла" : " баллов"); }
  // сочинение по русскому: К1–К10, баллы ученик ставит себе сам
  var ERR = ["ошибок нет", "одна-две ошибки", "три-четыре ошибки", "пять ошибок и больше"];
  var ESSAY = [
    ["К1. Позиция автора", ["названа верно", "не названа или понята неверно"]],
    ["К2. Комментарий к тексту", ["два примера с пояснениями, связь между ними названа и пояснена", "два примера с пояснениями, но связи нет или она не пояснена", "один пример с пояснением", "примеров нет, они без пояснений или это просто пересказ"]],
    ["К3. Своё отношение", ["есть мнение, обоснование и пример-аргумент", "есть мнение и обоснование без примера или только пример", "только «согласен» или «не согласен» либо ничего"]],
    ["К4. Факты", ["ошибок нет", "есть хотя бы одна ошибка"]],
    ["К5. Логика", ["ошибок нет", "одна-две ошибки", "три ошибки и больше"]],
    ["К6. Этика", ["ошибок нет", "есть нарушение"]],
    ["К7. Орфография", ERR], ["К8. Пунктуация", ERR], ["К9. Грамматика", ERR], ["К10. Речь", ERR]];
  function essayPanel(task) {
    var box = task.querySelector(".crit"), id = "k" + task.id + Math.random().toString(36).slice(2, 6);
    box.innerHTML = '<div class="crit-head">Оценка по критериям ФИПИ</div><p class="crit-tip">Перечитайте сочинение и честно выберите балл по каждому критерию. Меньше 150 слов — ноль за всю работу.</p>' +
      ESSAY.map(function (k, i) {
        return '<fieldset class="cr-k"><legend>' + k[0] + "</legend><div>" + k[1].map(function (t, n) {
          var v = k[1].length - 1 - n; return '<label><input type="radio" name="' + id + i + '" value="' + v + '"><span><b>' + v + "</b> · " + t + "</span></label>";
        }).join("") + "</div></fieldset>";
      }).join("") + '<p class="cr-sum" aria-live="polite">Выбрано 0 из 10 критериев</p>';
  }
  document.addEventListener("change", function (e) {
    var f = e.target.closest && e.target.closest(".cr-k"); if (!f) return;
    var task = f.closest(".task"), all = task.querySelectorAll(".cr-k"), sum = 0, done = 0;
    var no1 = all[0].querySelector("input:checked"), zero = !!no1 && no1.value === "0";   // К1 = 0 обнуляет К2 и К3
    [].forEach.call(all, function (x, i) {
      var off = zero && (i === 1 || i === 2), c = x.querySelector("input:checked");
      x.classList.toggle("off", off); x.disabled = off;
      if (off) done++; else if (c) { done++; sum += +c.value; }
    });
    var ready = done === all.length, b = task.querySelector(".crit-btn");
    task.querySelector(".cr-sum").textContent = ready ? "Итого: " + balls(sum) + " из 22" + (zero ? ". Без позиции автора К2 и К3 не засчитывают" : "") : "Выбрано " + done + " из 10 критериев";
    if (ready) { task.setAttribute("data-score", sum); b.textContent = balls(sum) + " из 22"; b.classList.add("scored"); }
    else { task.removeAttribute("data-score"); b.textContent = "Оценить"; b.classList.remove("scored"); }
    try { task.dispatchEvent(new CustomEvent("mb:score", { bubbles: true, detail: { score: ready ? sum : null } })); } catch (er) {}
  });
  function critPanel(task) {
    var no = +task.getAttribute("data-no"), list = CRIT[no] || [], box = task.querySelector(".crit"), a2 = decode(task.getAttribute("data-a2") || "");
    var name = "c" + task.id + Math.random().toString(36).slice(2, 6), cur = task.getAttribute("data-score");
    var rows = list.concat([[0, "Решение не подходит ни под один из критериев выше."]]);
    var training = task.dataset.src === "larin";
    box.innerHTML = '<div class="crit-head">' + (training ? "Самопроверка" : "Оценка по критериям ФИПИ") + '</div>' +
      '<div class="crit-ans">' + (a2 ? "<span>Ответ</span><div>" + a2 + "</div>" : "<span>Ответ</span><div class=\"wait\">к этой задаче ответ появится позже — сверьтесь с решением</div>") + "</div>" +
      '<p class="crit-tip">' + (training ? "Сравните свой ход решения с разбором и выберите подходящую оценку." : "Сравните своё решение с ответом и выберите, сколько баллов поставил бы эксперт.") + '</p>' +
      '<div class="crit-list" role="radiogroup" aria-label="Баллы за задание">' + rows.map(function (r) {
        return '<label class="crit-row"><input type="radio" name="' + name + '" value="' + r[0] + '"' + (cur === String(r[0]) ? " checked" : "") + '>' +
          '<b>' + balls(r[0]) + "</b><span>" + r[1] + "</span></label>";
      }).join("") + "</div>";
    typeset(box);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".crit-btn"); if (!b) return;
    var task = b.closest(".task"), box = task.querySelector(".crit");
    var open = box.hasAttribute("hidden");
    if (open && !box.innerHTML) { if (RUS) essayPanel(task); else critPanel(task); }
    if (open) box.removeAttribute("hidden"); else box.setAttribute("hidden", "");
    b.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.addEventListener("change", function (e) {
    var r = e.target; if (!r.matches || !r.matches(".crit-row input")) return;
    var task = r.closest(".task"); task.setAttribute("data-score", r.value);
    var b = task.querySelector(".crit-btn"); if (b) { b.textContent = balls(+r.value) + " из " + CRITMAX[task.getAttribute("data-no")]; b.classList.add("scored"); }
    try { task.dispatchEvent(new CustomEvent("mb:score", { bubbles: true, detail: { score: +r.value } })); } catch (er) {}
  });

  /* ---------- баллы за вариант: первичные и тестовые ---------- */
  var SCALE = [0, 6, 11, 17, 22, 27, 34, 40, 46, 52, 58, 64, 70, 72, 74, 76, 78, 80, 82, 84, 86, 88, 90, 92, 94, 95, 96, 97, 98, 99, 100, 100, 100];
  function scoreVariant(list, test) {
    var p1 = 0, p1n = 0, p1max = 0, p2 = 0, p2max = 0, left = [], wrong = [];
    list.querySelectorAll(".task").forEach(function (t) {
      var no = +t.getAttribute("data-no"), part = +t.getAttribute("data-part");
      if (part === 1) {
        p1max += t.getAttribute("data-k") === "seq" ? 2 : 1;
        var right = decode(t.getAttribute("data-a")), v = (t.querySelector(".ans") || {}).value || "";
        if (v.trim()) p1n += 1;
        var pt = right && v.trim() ? points(t, v, right) : 0;
        p1 += pt; if (pt < (t.getAttribute("data-k") === "seq" ? 2 : 1)) wrong.push(t.querySelector(".idx").textContent.trim());
      } else {
        p2max += CRITMAX[no] || 0;
        var sc = t.getAttribute("data-score");
        if (sc == null) left.push(no); else p2 += +sc;
      }
    });
    var prim = p1 + (test ? 0 : p2), max = p1max + p2max;
    return { p1: p1, p1max: p1max, p1n: p1n, p2: p2, p2max: p2max, left: left, wrong: wrong, prim: prim, max: max, n: list.querySelectorAll('.task[data-part="1"]').length,
      test: SCALE[Math.min(prim, SCALE.length - 1)] };
  }

  // таблица ответов в конец распечатки
  function printWithKeys(list, keys, withAns) {
    if (withAns) {
      var rows = "";
      list.querySelectorAll(".task").forEach(function (t) {
        var no = t.querySelector(".idx").textContent, a = decode(t.getAttribute("data-a"));
        if (a) rows += "<tr><td>" + esc(no) + "</td><td>" + esc(a.split("|")[0]) + "</td></tr>";
      });
      keys.innerHTML = rows ? "<h2>Ответы</h2><table>" + rows + "</table>" : "";
      keys.hidden = !rows;
    } else { keys.hidden = true; }
    imagesReady(list).then(function () { window.print(); });
  }
  // все картинки загружены и раскодированы (loading="lazy" за экраном в Safari не грузятся — при печати и PDF были пустые места)
  function imagesReady(root) {
    var imgs = [].slice.call(root.querySelectorAll("img"));
    return Promise.all(imgs.map(function (im) {
      im.loading = "eager";
      var wait = im.complete && im.naturalWidth ? Promise.resolve() : new Promise(function (r) { im.onload = im.onerror = r; setTimeout(r, 8000); });
      return wait.then(function () { return im.decode ? im.decode().catch(function () {}) : 0; });
    }));
  }
  // картинка → data-URL: html-to-image в Safari иначе часто рисует пустые места вместо рисунков
  function inlineImages(root) {
    var imgs = [].slice.call(root.querySelectorAll("img"));
    return Promise.all(imgs.map(function (im) {
      if (/^data:/.test(im.src)) return 0;
      return fetch(im.src).then(function (r) { return r.blob(); }).then(function (b) {
        return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { im.src = fr.result; ok(); }; fr.onerror = ok; fr.readAsDataURL(b); });
      }).catch(function () {});
    })).then(function () { return imagesReady(root); });
  }
  var KIMV = "20261224-rus15";
  var SAFARI = /^((?!chrome|android|crios|fxios|yabrowser).)*safari/i.test(navigator.userAgent) || /iPhone|iPad|iPod/.test(navigator.userAgent);

  // ссылка на задание с другой вкладки номера: находим его в данных и открываем нужную вкладку
  if (RUS && /^#t\w+$/.test(location.hash) && /\/(zadani(e|ya)-[\d-]+|sochinenie)\/$/.test(location.pathname) && !document.getElementById(location.hash.slice(1))) {
    var nos = /sochinenie/.test(location.pathname) ? [27] : /zadaniya-1-/.test(location.pathname) ? [1, 2, 3] : /zadaniya-23/.test(location.pathname) ? [23, 24, 25, 26] : [location.pathname.match(/zadanie-(\d+)/)[1]];
    Promise.all(nos.map(function (k) { return fetch("../data/" + k + ".json").then(function (r) { return r.json(); }); })).then(function (d) {
      var t = [].concat.apply([], d).filter(function (x) { return "#t" + x.id === location.hash; })[0]; if (t && (t.old || t.src !== "fipi")) location.replace((t.old ? "prezhniy-format/" : "analogi/") + location.hash);
    }).catch(function () {});
  }

  // текст на сайте ФИПИ: номер группы сразу попадает в буфер обмена
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-copy]"); if (!a || !navigator.clipboard) return;
    navigator.clipboard.writeText(a.getAttribute("data-copy")).catch(function () {});
  });

  /* ---------- вариант: источник задач, замена и ручной выбор, ссылка ---------- */
  var box = document.getElementById("variant");
  if (box) {
    var nums = JSON.parse(box.getAttribute("data-nums"));
    var VSRC = JSON.parse(document.getElementById("vform").getAttribute("data-src"));
    var vs = { src: ["fipi"], pick: {} };   // pick: номер → id выбранной задачи
    try { var sv = JSON.parse(store(EXKEY + "vsrc") || "null"); if (sv && sv.length) vs.src = sv.filter(function (k) { return VSRC.some(function (x) { return x.key === k; }); }); } catch (e) {}
    if (!vs.src.length) vs.src = ["fipi"];
    var lists = {};
    var $vsrc = document.getElementById("vSrc"), $code = document.getElementById("vcode");
    var srcOf = function (t) { return t.src || "fipi"; };
    // кандидаты номера с учётом выбранных источников; если по источнику задач нет (часть 2 без аналогов) — берём все
    // задания к одному тексту меняются вместе
    var align = function (no) {
      var g = grpOf(no), t = g && byId(no, vs.pick[no]); if (!t) return null;
      g.forEach(function (k) { var o = (lists[k] || []).filter(function (y) { return y.x === t.x && !y.old; })[0]; if (o) vs.pick[k] = o.id; });
      return g;
    };
    var redraw = function (no) { (align(no) || [no]).forEach(function (k) { renderSlot(k); }); };
    var pool = function (no, all) {
      var l = lists[no] || [], f = l.filter(function (t) { return vs.src.indexOf(srcOf(t)) >= 0; });
      if (!all && grpOf(no)) { f = whole(f); if (!f.length) f = whole(l); }   // в вариант идут только тексты, которые есть на сайте, со всеми заданиями
      if (!all) f = f.filter(function (t) { return !t.old && !t.f; });   // прежний формат ЕГЭ в вариант сам не попадает
      return f.length ? f : l;
    };
    var byId = function (no, id) { return (lists[no] || []).filter(function (t) { return t.id === id; })[0]; };
    var rnd = function (l, not) { var c = l.filter(function (t) { return t.id !== not; }); if (!c.length) c = l; return c[Math.floor(Math.random() * c.length)]; };
    // короткий код варианта — по списку задач: одинаковые задачи → одинаковый код
    var vcode = function () {
      var str = nums.map(function (n) { return vs.pick[n.no] || ""; }).join("."), h = 2166136261;
      for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      return h.toString(36).toUpperCase().slice(0, 6);
    };
    var link = function () { return location.href.split("#")[0] + "#v=" + nums.map(function (n) { return vs.pick[n.no] || ""; }).join(".") + (vs.test ? "&k=1" : ""); };
    var drawSrc = function () {
      $vsrc.innerHTML = VSRC.map(function (x) {
        return '<button type="button" class="chip src' + (vs.src.indexOf(x.key) >= 0 ? " on" : "") + '" data-vsrc="' + esc(x.key) + '" aria-pressed="' + (vs.src.indexOf(x.key) >= 0) + '">' + esc(x.name) + "</button>";
      }).join("");
    };
    var vbar = function (n, t) {
      var own = srcOf(t) !== "fipi";
      return '<div class="vbar"><span class="vlab"><b>№ ' + esc(n.lab || n.no) + "</b> " + esc(n.title) + ' · <span class="' + (own ? "own" : "") + '">' + esc(own || RUS ? (t.lab || "Аналоги matbank") : "Банк ФИПИ · " + t.id) + "</span></span>" +
        '<span class="vbtns"><button type="button" class="pill" data-vrep="' + n.no + '">Другая задача</button>' +
        '<button type="button" class="pill" data-vpick="' + n.no + '" aria-haspopup="dialog">Выбрать самому</button></span></div>';
    };
    var render = function () {
      clearScore();
      document.getElementById("vkeys").hidden = true;
      var html = "";
      nums.forEach(function (n) {
        var t = byId(n.no, vs.pick[n.no]); if (!t) return;
        html += '<div class="vslot" data-slot="' + n.no + '">' + vbar(n, t) + taskHtml(n, t) + "</div>";
      });
      box.innerHTML = html || '<p class="wait" style="padding:24px 0">Нет заданий.</p>';
      typeset(box);
      var c = vcode();
      $code.innerHTML = "Код варианта: <b>" + c + "</b>";
      document.getElementById("vcodePrint").textContent = c;
      try { history.replaceState(null, "", link()); } catch (e) {}
      remember();
    };
    var renderSlot = function (no) {
      var n = nums.filter(function (x) { return x.no === no; })[0], t = byId(no, vs.pick[no]), el = box.querySelector('[data-slot="' + no + '"]');
      if (!n || !t || !el) return render();
      clearScore();
      document.getElementById("vkeys").hidden = true;
      el.innerHTML = vbar(n, t) + taskHtml(n, t);
      typeset(el);
      var c = vcode(); $code.innerHTML = "Код варианта: <b>" + c + "</b>"; document.getElementById("vcodePrint").textContent = c;
      try { history.replaceState(null, "", link()); } catch (e) {}
      remember();
    };
    // кто собрал вариант: коды своих вариантов храним в этом браузере; чужую ссылку изменить нельзя
    var idsStr = function () { return nums.map(function (n) { return vs.pick[n.no] || ""; }).join("."); };
    var owned = function () { try { return JSON.parse(store(EXKEY + "vown") || "[]"); } catch (e) { return []; } };
    var remember = function () {
      if (vs.locked) return;
      var l = owned(), k = idsStr(); if (l.indexOf(k) >= 0) return;
      l.push(k); store(EXKEY + "vown", JSON.stringify(l.slice(-60)));
    };
    var lock = function (on) {
      vs.locked = on;
      document.getElementById("vform").classList.toggle("vlock", on);
      box.classList.toggle("vlock", on);
      document.getElementById("vro").hidden = !on;
      if (on) document.getElementById("vanswers").checked = false;
      var kt = on && vs.test, rd = on && /&m=(\d+)/.exec(location.hash);   // готовый вариант с сайта
      if (rd) { document.getElementById("vroText").innerHTML = "<b>Готовый вариант " + rd[1] + ".</b> Решайте здесь с проверкой, скачайте или распечатайте."; var h1 = document.querySelector(".page-head h1"); if (h1) h1.textContent = "Вариант " + rd[1]; var ld = document.querySelector(".page-head .lead"); if (ld) ld.hidden = true; }
      box.classList.toggle("vtest-on", kt);
      document.getElementById("vres").hidden = kt;
      if (kt) document.getElementById("vroText").innerHTML = "<b>Контрольная работа.</b> Вариант собрал учитель: задачи поменять нельзя, проверки ответов нет — запишите решения и ответы, проверит учитель. Вариант можно скачать или распечатать.";
    };
    document.getElementById("vown").addEventListener("click", function () { vs.test = false; document.getElementById("vtest").checked = false; box.classList.remove("vtest-on"); lock(false); fresh(); window.scrollTo({ top: 0, behavior: scrollMode() }); });
    var fresh = function () { nums.forEach(function (n) { var l = pool(n.no); if (l.length) vs.pick[n.no] = rnd(l).id; }); GRP.forEach(function (g) { align(g[0]); }); render(); };
    // окно выбора задачи: отдельный слой поверх страницы, фон размыт — список не смешивается с вариантом
    var dlg = null, dlgNo = 0, dlgObs = null, lastBtn = null;
    var closePick = function () {
      if (!dlg || dlg.hidden) return;
      dlg.classList.remove("open");
      document.documentElement.classList.remove("vd-lock");
      if (dlgObs) { dlgObs.disconnect(); dlgObs = null; }
      setTimeout(function () { dlg.hidden = true; dlg.querySelector(".vd-list").innerHTML = ""; }, 220);
      if (lastBtn) { try { lastBtn.focus({ preventScroll: true }); } catch (e) {} }
    };
    var openPick = function (no, btn) {
      var n = nums.filter(function (x) { return x.no === no; })[0]; if (!n) return;
      if (!dlg) {
        dlg = document.createElement("div");
        dlg.className = "vd"; dlg.hidden = true;
        dlg.innerHTML = '<div class="vd-bg" data-vclose></div><div class="vd-box" role="dialog" aria-modal="true" aria-labelledby="vdTitle">' +
          '<div class="vd-head"><div><div class="vd-t" id="vdTitle"></div><div class="vd-s"></div></div><button type="button" class="vd-x" data-vclose aria-label="Закрыть">×</button></div>' +
          '<div class="vd-list"></div></div>';
        document.body.appendChild(dlg);
        dlg.addEventListener("click", function (e) { if (e.target.closest("[data-vclose]")) closePick(); });
        document.addEventListener("keydown", function (e) { if (e.key === "Escape" && dlg && !dlg.hidden) closePick(); });
      }
      lastBtn = btn; dlgNo = no;
      var l = pool(no, true), shown = 0, cur = vs.pick[no], list = dlg.querySelector(".vd-list");
      dlg.querySelector(".vd-t").textContent = "№ " + (n.lab || n.no) + " · " + n.title;
      dlg.querySelector(".vd-s").textContent = l.length + " " + (l.length % 10 === 1 && l.length % 100 !== 11 ? "задача" : (l.length % 10 >= 2 && l.length % 10 <= 4 && (l.length % 100 < 12 || l.length % 100 > 14)) ? "задачи" : "задач") + " — выберите подходящую";
      list.innerHTML = ""; list.scrollTop = 0;
      var sentinel = document.createElement("div"); sentinel.className = "vd-end";
      var more = function () {
        var part = l.slice(shown, shown + 12), frag = document.createElement("div");
        frag.innerHTML = part.map(function (t, i) {
          var own = srcOf(t) !== "fipi", on = t.id === cur;
          return '<div class="vc' + (on ? " cur" : "") + '"><div class="vc-top"><span class="srcl' + (own ? " own" : "") + '">' + (shown + i + 1) + " · " + esc(own || RUS ? (t.lab || "Аналоги matbank") : "Банк ФИПИ · " + t.id) + "</span>" +
            (on ? '<span class="vc-cur">В варианте</span>' : '<button type="button" class="pill vc-take" data-take="' + esc(t.id) + '" data-no="' + no + '">Взять в вариант</button>') +
            '</div><div class="vc-body">' + (t.text ? "<p><b>" + esc(t.text.title) + "</b></p>" : "") + t.html + "</div></div>";
        }).join("");
        var nodes = [].slice.call(frag.children);
        nodes.forEach(function (x) { list.insertBefore(x, sentinel.parentNode === list ? sentinel : null); });
        if (sentinel.parentNode !== list) list.appendChild(sentinel);
        shown += part.length;
        typeset(nodes);
        if (shown >= l.length && dlgObs) { dlgObs.disconnect(); dlgObs = null; sentinel.remove(); }
      };
      dlg.hidden = false;
      document.documentElement.classList.add("vd-lock");
      requestAnimationFrame(function () { dlg.classList.add("open"); });
      more();
      // подгрузка следующих задач при прокрутке — без кнопки «Показать ещё»
      if ("IntersectionObserver" in window && shown < l.length) {
        dlgObs = new IntersectionObserver(function (en) { if (en[0].isIntersecting) more(); }, { root: list, rootMargin: "600px" });
        dlgObs.observe(sentinel);
      } else while (shown < l.length) more();
      try { dlg.querySelector(".vd-x").focus({ preventScroll: true }); } catch (e) {}
    };
    var share = function () {
      var url = link(), done = function (m) { $code.innerHTML = "Код варианта: <b>" + vcode() + "</b> · " + m; };
      if (navigator.share && TOUCH) { navigator.share({ title: "Вариант " + vcode() + " — matbank.ru", url: url }).catch(function () {}); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { done("ссылка скопирована"); }, function () { prompt("Ссылка на вариант:", url); });
      else prompt("Ссылка на вариант:", url);
    };
    document.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (vs.locked && (b.hasAttribute("data-vsrc") || b.hasAttribute("data-vrep") || b.hasAttribute("data-vpick") || b.hasAttribute("data-take"))) return;
      if (b.hasAttribute("data-vsrc")) {
        var k = b.getAttribute("data-vsrc"), i = vs.src.indexOf(k);
        if (i >= 0) { if (vs.src.length > 1) vs.src.splice(i, 1); } else vs.src.push(k);
        store(EXKEY + "vsrc", JSON.stringify(vs.src)); drawSrc(); fresh();
      } else if (b.hasAttribute("data-vrep")) {
        var no = +b.getAttribute("data-vrep"); vs.pick[no] = rnd(pool(no), vs.pick[no]).id; redraw(no);
      } else if (b.hasAttribute("data-vpick")) openPick(+b.getAttribute("data-vpick"), b);
      else if (b.hasAttribute("data-take")) {
        var n2 = +b.getAttribute("data-no"); vs.pick[n2] = b.getAttribute("data-take");
        closePick(); redraw(n2);
        var sl = box.querySelector('[data-slot="' + n2 + '"]');
        if (sl) {
          sl.scrollIntoView({ block: "start", behavior: scrollMode() });
          sl.classList.remove("flash"); void sl.offsetWidth; sl.classList.add("flash");
          lastBtn = sl.querySelector("[data-vpick]");
        }
      }
    });
    document.getElementById("vnew").addEventListener("click", function () { if (!vs.locked) fresh(); });
    document.getElementById("vtest").addEventListener("change", function (e) {
      if (vs.locked) return;
      vs.test = e.target.checked;
      try { history.replaceState(null, "", link()); } catch (er) {}
      $code.innerHTML = "Код варианта: <b>" + vcode() + "</b> · " + (vs.test ? "по ссылке ученики не смогут проверять ответы" : "по ссылке ученики смогут проверять ответы");
    });
    document.getElementById("vshare").addEventListener("click", share);
    // вариант листами «как на экзамене» (kim.js): страницы собираются заранее, задания не рвутся
    var loadScript = function (src) {
      return new Promise(function (ok, fail) { var sc = document.createElement("script"); sc.src = src; sc.onload = ok; sc.onerror = fail; document.head.appendChild(sc); });
    };
    var ROOT = document.body.getAttribute("data-root") || "../";
    var $fmt = document.getElementById("vfmt"), $line = document.getElementById("vline"), busyPdf = false;
    var land = store("vfmt") === "l";
    var drawFmt = function () { [].forEach.call($fmt.children, function (b) { var on = (b.getAttribute("data-fmt") === "l") === land; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); };
    drawFmt(); $line.checked = store("vline") !== "0";
    $fmt.addEventListener("click", function (e) { var b = e.target.closest("[data-fmt]"); if (!b) return; land = b.getAttribute("data-fmt") === "l"; store("vfmt", land ? "l" : "p"); drawFmt(); });
    $line.addEventListener("change", function () { store("vline", $line.checked ? "1" : "0"); });
    var sheetsOf = function () {
      var keys = [], items = [];
      nums.forEach(function (n) {
        var t = byId(n.no, vs.pick[n.no]); if (!t) return;
        items.push({ n: n, t: t });
        var a = decode(t.a || ""); if (a) keys.push([n.lab || n.no, a.split("|")[0]]);
      });
      return mbKim({ code: vcode(), rus: RUS, items: items, land: land, line: $line.checked, keys: document.getElementById("vanswers").checked && !vs.locked ? keys : null,
        typeset: function (w) { return window.MathJax && MathJax.typesetPromise ? MathJax.typesetPromise([w]).catch(function () {}) : 0; }, images: inlineImages });
    };
    var withBusy = function (id, text, libs, job) {
      if (busyPdf) return; busyPdf = true;
      var btn = document.getElementById(id), label = btn.textContent, c = vcode();
      btn.disabled = true; btn.textContent = text;
      var done = function (msg) { btn.disabled = false; btn.textContent = label; busyPdf = false; if (msg) $code.innerHTML = "Код варианта: <b>" + c + "</b> · " + msg; };
      var need = window.mbKim ? [] : [loadScript(ROOT + "kim.js?v=" + KIMV)];
      libs.forEach(function (l) { if (!window[l[0]]) need.push(loadScript(ROOT + "vendor/" + l[1])); });
      Promise.all(need).then(sheetsOf).then(function (r) { return job(r, c); }).then(done, function () { document.querySelectorAll(".kimw").forEach(function (w) { w.remove(); }); done("не получилось, попробуйте ещё раз"); });
    };
    var download = function () {
      withBusy("vdl", "Готовлю PDF…", [["htmlToImage", "html-to-image.js"], ["PDFLib", "pdf-lib.min.js"]], function (r, c) {
        // iPhone не любит огромные холсты — там чуть меньше разрешение
        var ios = /iPhone|iPad|iPod/.test(navigator.userAgent), opt = { pixelRatio: ios ? 1.9 : 2.5, quality: 0.92, backgroundColor: "#ffffff", cacheBust: false, skipFonts: false }, shots = [];
        mbKimFreeze(r.wrap);
        return r.sheets.reduce(function (p, el) {
          return p.then(function () {
            // Safari при первой отрисовке пропускает картинки внутри SVG — рисуем дважды, берём второй снимок
            var first = SAFARI && el.querySelector("img") ? htmlToImage.toJpeg(el, opt).catch(function () {}) : Promise.resolve();
            return first.then(function () { return htmlToImage.toJpeg(el, opt); }).then(function (u) { shots.push(u); });
          });
        }, Promise.resolve()).then(function () {
          return PDFLib.PDFDocument.create().then(function (doc) {
            var W = land ? 841.89 : 595.28, H = land ? 595.28 : 841.89;
            return shots.reduce(function (p, u) { return p.then(function () { return doc.embedJpg(u); }).then(function (img) { doc.addPage([W, H]).drawImage(img, { x: 0, y: 0, width: W, height: H }); }); }, Promise.resolve()).then(function () {
              doc.setTitle("Тренировочный вариант " + c + " — matbank.ru"); doc.setCreator("matbank.ru"); return doc.save();
            });
          });
        }).then(function (bytes) {
          var url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
          var a = document.createElement("a"); a.href = url; a.download = "matbank-" + (RUS ? "russkiy-" : "") + "variant-" + c + (land ? "-albom" : "") + ".pdf";
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          r.wrap.remove(); return "PDF скачан, страниц: " + r.pages;
        });
      });
    };
    document.getElementById("vdl").addEventListener("click", download);
    // итог варианта: первичные и тестовые баллы
    var $out = document.getElementById("vresOut");
    var clearScore = function () { $out.textContent = ""; };
    box.addEventListener("input", function (e) { if (e.target.matches(".ans")) clearScore(); });
    box.addEventListener("mb:score", clearScore);
    document.getElementById("vtest").closest("label").title = "По ссылке ученики не увидят ответы и решения. Работу проверяет учитель.";
    document.getElementById("vscore").addEventListener("click", function () {
      var kt = box.classList.contains("vtest-on"), r = scoreVariant(box, kt);
      if (RUS) {   // первичные баллы: краткие ответы и сочинение по самооценке
        $out.innerHTML = '<div class="vres-big"><div><b>' + (kt ? r.p1 : r.p1 + r.p2) + "</b><span>из " + (kt ? r.p1max : r.p1max + r.p2max) + " первичных</span></div></div>" +
          '<div class="vres-rows"><div class="vres-row"><span>Задания 1–26</span><b>' + r.p1 + " из " + r.p1max + "</b>" + (r.p1n < r.n ? "<i>без ответа: " + (r.n - r.p1n) + "</i>" : "") + "</div>" +
          '<div class="vres-row"><span>Сочинение</span><b>' + (kt ? "—" : r.p2 + " из " + r.p2max) + "</b>" + (kt ? "<i>проверит учитель</i>" : r.left.length ? "<i>не оценено</i>" : "<i>ваша оценка</i>") + "</div></div>" +
          (!kt && r.wrong.length && r.p1n ? '<p class="vres-note">Есть ошибки или нет ответа: № ' + r.wrong.join(", ") + ".</p>" : "") +
          (!kt && r.left.length ? '<p class="vres-note">Чтобы учесть сочинение, нажмите «Оценить» в № 27.</p>' : "");
        $out.scrollIntoView({ block: "nearest", behavior: scrollMode() });
        return;
      }
      var html = '<div class="vres-big"><div><b>' + r.prim + "</b><span>из " + (kt ? r.p1max : r.max) + " первичных</span></div>" +
        (kt ? "" : '<div class="vres-t"><b>' + r.test + "</b><span>тестовых баллов</span></div>") + "</div>";
      html += '<div class="vres-rows"><div class="vres-row"><span>Часть 1</span><b>' + r.p1 + " из " + r.p1max + "</b>" +
        (r.p1n < r.p1max ? "<i>без ответа: " + (r.p1max - r.p1n) + "</i>" : "") + "</div>";
      if (kt) html += '<div class="vres-row"><span>Часть 2</span><b>—</b><i>проверит учитель</i></div>';
      else html += '<div class="vres-row"><span>Часть 2</span><b>' + r.p2 + " из " + r.p2max + "</b>" +
        (r.left.length ? "<i>не оценены: № " + r.left.join(", ") + "</i>" : "") + "</div>";
      html += "</div>";
      if (!kt && r.wrong.length && r.p1n) html += '<p class="vres-note">Неверно или без ответа в первой части: № ' + r.wrong.join(", ") + ".</p>";
      if (!kt && r.left.length) html += '<p class="vres-note">Чтобы учесть вторую часть, нажмите «Оценить» у задач № ' + r.left.join(", ") + " и выберите баллы.</p>";
      $out.innerHTML = html;
      $out.scrollIntoView({ block: "nearest", behavior: scrollMode() });
    });
    document.getElementById("vprint").addEventListener("click", function () {
      withBusy("vprint", "Готовлю…", [], function (r) { mbKimPrint(r, land); return ""; });
    });
    var loadingVariant = function (busy) {
      document.querySelectorAll("#vform button, #vform input, #vscore").forEach(function (b) { b.disabled = busy; });
    };
    drawSrc();
    loadingVariant(true);
    box.innerHTML = '<p class="wait" style="padding:24px 0">Собираю вариант…</p>';
    function initVariant() {
      return Promise.all(nums.map(function (n) { return load(n.no); })).then(function (ls) {
        nums.forEach(function (n, i) { lists[n.no] = ls[i]; });
        var m = /#v=([^&]*)/.exec(location.hash), ok = false;
        vs.test = /[#&]k=1(&|$)/.test(location.hash);
        document.getElementById("vtest").checked = vs.test;
        if (m) {
          var ids = [];
          try { ids = decodeURIComponent(m[1]).split("."); } catch (e) { /* битая ссылка — новый вариант */ }
          if (RUS) ids = nums.map(function (n) { return ids.filter(function (id) { return byId(n.no, id); })[0]; });
          nums.forEach(function (n, i) { if (ids[i] && byId(n.no, ids[i])) { vs.pick[n.no] = ids[i]; ok = true; } });
          nums.forEach(function (n) { if (!vs.pick[n.no] && pool(n.no).length) vs.pick[n.no] = rnd(pool(n.no)).id; });
          if (ok) GRP.forEach(function (g) { align(g[0]); });
        }
        if (ok) { lock(owned().indexOf(idsStr()) < 0); render(); } else fresh();
        loadingVariant(false);
      }).catch(function () {
        box.innerHTML = '<p class="wait" role="status">Не удалось загрузить задания.</p><button class="pill" type="button">Повторить загрузку</button>';
        box.querySelector("button").onclick = function () {
          box.textContent = "Собираю вариант…";
          initVariant();
        };
      });
    }
    initVariant();
  }

  /* ---------- поиск задач по тексту условия ---------- */
  var sform = document.getElementById("sForm");
  if (sform) {
    var SN = JSON.parse(sform.getAttribute("data-nums")), SS = JSON.parse(sform.getAttribute("data-src"));
    var sst = { src: SS.map(function (x) { return x.key; }) };
    var $q = document.getElementById("sQ"), $sum = document.getElementById("sSum"), $sl = document.getElementById("sList"),
      $mb = document.getElementById("sMoreBox"), $ss = document.getElementById("sSrc");
    var IDX = null, found = [], sshown = 0, searchId = 0, paging = false;
    var moreButton = document.getElementById("sMore"), moreLabel = moreButton.textContent;
    var nOfS = function (no) { return SN.filter(function (n) { return n.no === no; })[0]; };
    var drawSS = function () {
      $ss.innerHTML = SS.map(function (x) {
        return '<button type="button" class="chip src' + (sst.src.indexOf(x.key) >= 0 ? " on" : "") + '" data-ssrc="' + esc(x.key) + '">' + esc(x.name) + "</button>";
      }).join("");
    };
    var normQ = function (q) { return q.toLowerCase().replace(/ё/g, "е").replace(/(\d)[.,](\d)/g, "$1,$2").replace(/[^0-9a-zа-я,\s-]/g, " ").trim(); };
    var stem = function (w) { return w.length <= 4 ? w : w.slice(0, w.length - (w.length > 6 ? 3 : 2)); };
    var reEsc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
    var tokens = function (q) {
      return normQ(q).split(/\s+/).filter(Boolean).map(function (w) {
        w = w.replace(/^[-,]+|[-,]+$/g, ""); if (!w) return null;
        if (/^-?\d+(,\d+)?$/.test(w)) return new RegExp("(^|[^0-9,])" + reEsc(w) + "(?![0-9]|,[0-9])");
        if (/^[0-9a-f]{6}$/i.test(w) && /\d/.test(w)) return { id: w.toUpperCase() };
        return new RegExp("(^|[^0-9a-zа-я])" + reEsc(stem(w)));
      }).filter(Boolean);
    };
    // «№12», «задание 12», «паронимы» — ссылка на сам номер над обычными результатами
    var ALIAS = RUS ? { 1: "союз местоимение частица наречие", 3: "стиль стилистика", 4: "ударение орфоэпия", 5: "пароним", 6: "плеоназм лексическая ошибка", 7: "форма слова", 8: "грамматическая ошибка", 9: "корень корни чередование", 10: "приставка пре при", 11: "суффикс", 12: "спряжение причастие окончание глагола", 13: "не ни", 14: "слитно раздельно дефис", 15: "н нн", 16: "однородные сложносочиненное", 17: "причастный деепричастный оборот запятая", 18: "вводные слова обращение запятая", 19: "сложноподчиненное придаточное", 21: "тире двоеточие", 22: "тропы средства выразительности метафора эпитет", 24: "типы речи", 25: "фразеологизм синоним антоним", 26: "средства связи предложений", 27: "сочинение" } : { 2: "вектор", 4: "вероятность", 5: "вероятность сложная", 8: "производная первообразная", 16: "экономика кредит вклад финансовая", 18: "параметр" };
    var $jump = document.createElement("a"); $jump.className = "card s-jump"; $jump.hidden = true; $sum.parentNode.insertBefore($jump, $sum);
    var jump = function (q) {
      $jump.hidden = true; if (!q) return;
      var m = /^(?:№|#|n|номер|задани[ея]|зад\.?|задача)?\s*(?:№|номер)?\s*(\d{1,2})(?:\s*(?:номер|задание))?$/i.exec(q), n = m && nOfS(+m[1]);
      if (!m) {
        var w = normQ(q).split(/\s+/).filter(Boolean).map(stem), hit;
        if (!w.length || /\d/.test(q)) return;
        hit = SN.filter(function (x) { var t = " " + normQ(x.title + " " + (ALIAS[x.no] || "")); return w.every(function (z) { return t.indexOf(" " + z) >= 0 && (z.length > 2 || t.split(/\s+/).indexOf(z) >= 0); }); });
        var same1 = hit.filter(function (x) { return normQ(x.title) === normQ(q); }); if (same1.length) hit = same1;
        if (hit.length > 1) hit = hit.filter(function (x) { return normQ(x.title).indexOf(w[0]) === 0; });
        if (hit.length !== 1) return;
        n = hit[0];
      }
      if (!n) return;
      var grp = /^zadaniya-(\d+)-(\d+)$/.exec(n.slug || "");
      $jump.href = "../" + (n.slug || "zadanie-" + n.no) + "/" + (grp ? "#no" + n.no : "");
      $jump.innerHTML = "<span><b>Задание № " + esc(n.lab || n.no) + "</b>" + esc(n.title) + (grp ? "<i>вместе с № " + grp[1] + "–" + grp[2] + ", к одному тексту</i>" : "") + '</span><em>Открыть →</em>';
      $jump.hidden = false;
    };
    var run = function (q, push) {
      var id = ++searchId;
      paging = false;
      moreButton.disabled = false;
      moreButton.textContent = moreLabel;
      $mb.hidden = true;
      $sl.hidden = true;
      $sl.innerHTML = "";
      found = [];
      sshown = 0;
      q = (q || "").trim();
      if (push) { try { history.replaceState(null, "", location.pathname + (q ? "?q=" + encodeURIComponent(q) : "")); } catch (e) {} }
      jump(q);
      if (!q) { $sum.hidden = true; return; }
      var tk = tokens(q);
      var go = function () {
        if (id !== searchId) return;
        // Коды ФИПИ могут состоять только из цифр или только из букв.
        if (/^[0-9a-f]{6}$/i.test(q) && IDX.some(function (r) { return r[1].toUpperCase() === q.toUpperCase(); })) {
          tk = [{ id: q.toUpperCase() }];
        }
        var full = [], part = [], best = 0;
        IDX.forEach(function (r) {
          if (!tk.length || sst.src.indexOf(r[2]) < 0) return;
          var hit = 0;
          tk.forEach(function (t) { if (t.id ? r[1].toUpperCase() === t.id : t.test(r[3])) hit++; });
          if (hit === tk.length) full.push(r); else if (hit > 0) { if (hit > best) { best = hit; part = []; } if (hit === best) part.push(r); }
        });
        var exact = full.length > 0;
        found = exact ? full : (tk.length > 1 ? part : []);
        found.sort(function (a, b) { return a[0] - b[0]; });
        $sum.hidden = false;
        $sum.innerHTML = found.length
          ? (exact ? "Найдено: <b>" + found.length + "</b> " + word(found.length) : "Точных совпадений нет. Похожие " + (RUS ? "задания" : "задачи") + ": <b>" + found.length + "</b>") +
            " · " + esc(q)
          : "Ничего не нашлось по запросу «" + esc(q) + "». Попробуйте другие слова или уберите числа.";
        $sl.hidden = !found.length;
        if (found.length) more();
      };
      if (IDX) go();
      else {
        $sum.hidden = false; $sum.textContent = "Ищу…";
        load("search").then(function (d) { IDX = d; go(); })
          .catch(function () { if (id === searchId) $sum.textContent = "Не удалось загрузить поиск. Обновите страницу."; });
      }
    };
    var word = function (n) { var a = n % 10, b = n % 100, f = RUS ? ["задание", "задания", "заданий"] : ["задача", "задачи", "задач"]; return a === 1 && b !== 11 ? f[0] : a >= 2 && a <= 4 && (b < 12 || b > 14) ? f[1] : f[2]; };
    var more = function () {
      if (paging || sshown >= found.length) return;
      var id = searchId;
      paging = true;
      moreButton.disabled = true;
      var part = found.slice(sshown, sshown + 20);
      var need = part.map(function (r) { return r[0]; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      Promise.all(need.map(load)).then(function () {
        if (id !== searchId) return;
        var h = "";
        part.forEach(function (r) {
          var n = nOfS(r[0]), t = (cache[r[0]] || []).filter(function (x) { return x.id === r[1]; })[0];
          if (n && t) h += taskHtml(n, t, n.lab || n.no, true);
        });
        var start = $sl.childElementCount;
        $sl.insertAdjacentHTML("beforeend", h);
        var added = Array.prototype.slice.call($sl.children, start);
        if (TOUCH) added.forEach(prepAnswers);
        typeset(added);
        sshown += part.length;
        $mb.hidden = sshown >= found.length;
        moreButton.textContent = moreLabel;
      }).catch(function () {
        if (id !== searchId) return;
        $mb.hidden = false;
        moreButton.textContent = "Не удалось загрузить задачи. Повторить";
      }).then(function () {
        if (id !== searchId) return;
        paging = false;
        moreButton.disabled = false;
      });
    };
    sform.addEventListener("submit", function (e) { e.preventDefault(); run($q.value, true); });
    document.getElementById("sMore").addEventListener("click", more);
    $ss.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ssrc]"); if (!b) return;
      var k = b.getAttribute("data-ssrc"), i = sst.src.indexOf(k);
      if (i >= 0) { if (sst.src.length > 1) sst.src.splice(i, 1); } else sst.src.push(k);
      drawSS(); run($q.value, false);
    });
    var other = document.querySelector("a[data-other]");
    if (other) other.addEventListener("click", function () { var v = $q.value.trim(); other.href = other.getAttribute("href").split("?")[0] + (v ? "?q=" + encodeURIComponent(v) : ""); });
    drawSS();
    var q0 = new URLSearchParams(location.search).get("q") || "";
    $q.value = q0;
    if (q0) run(q0, false); else $q.focus();
  }

  /* ---------- тренировка: свои подборки ---------- */
  var tr = document.getElementById("train");
  if (tr) {
    var NUMS = JSON.parse(tr.getAttribute("data-nums")), SRC = JSON.parse(tr.getAttribute("data-src"));
    var MAXN = 30;
    var st = { no: NUMS.length ? NUMS[0].no : 0, src: SRC.map(function (s) { return s.key; }), count: 5 };
    try {
      var saved = JSON.parse(store(EXKEY + "train") || "null");
      if (saved) {
        if (saved.no === "all" || NUMS.some(function (n) { return n.no === saved.no; })) st.no = saved.no;
        var ok = (saved.src || []).filter(function (k) { return SRC.some(function (s) { return s.key === k; }); });
        if (ok.length) st.src = ok;
        if (saved.count >= 1 && saved.count <= MAXN) st.count = saved.count;
      }
    } catch (e) { /* без сохранённых настроек */ }
    var $n = document.getElementById("trNums"), $s = document.getElementById("trSrc"), $c = document.getElementById("trCount"),
      $avail = document.getElementById("trAvail"), $row = document.getElementById("trCountRow"),
      $list = document.getElementById("trList"), $sum = document.getElementById("trSum"),
      $all = document.getElementById("trAll"), $print = document.getElementById("trPrint");
    var numOf = function (no) { return NUMS.find(function (n) { return n.no === no; }); };
    var countFor = function (key) {
      if (st.no === "all") return NUMS.filter(function (n) { return n.counts[key]; }).length;
      var n = numOf(st.no); return n ? n.counts[key] || 0 : 0;
    };
    var available = function () {
      if (st.no === "all") return NUMS.filter(function (n) { return st.src.some(function (k) { return n.counts[k]; }); }).length;
      return st.src.reduce(function (a, k) { return a + countFor(k); }, 0);
    };
    var save = function () { store(EXKEY + "train", JSON.stringify(st)); };
    var draw = function () {
      $n.innerHTML = '<button type="button" class="chip wide' + (st.no === "all" ? " on" : "") + '" data-no="all">Весь вариант</button>' +
        NUMS.map(function (n) {
          return '<button type="button" class="chip' + (st.no === n.no ? " on" : "") + '" data-no="' + n.no + '" title="' + esc(n.title) + '">' + (n.lab || n.no) + "</button>";
        }).join("");
      $s.innerHTML = SRC.map(function (s) {
        var c = countFor(s.key), on = st.src.indexOf(s.key) >= 0;
        return '<button type="button" class="chip src' + (on ? " on" : "") + '" data-src="' + s.key + '" aria-pressed="' + on + '"' + (c ? "" : " disabled") + ">" +
          esc(s.name) + "<i>" + c + "</i></button>";
      }).join("");
      var av = available();
      $row.hidden = st.no === "all";
      $all.disabled = st.no === "all";
      $c.textContent = Math.min(st.count, Math.max(av, 1));
      $avail.textContent = st.no === "all"
        ? "по одной задаче на каждый номер"
        : (av ? "всего подходит " + av : "нет задач — выберите другой источник") + (numOf(st.no) ? " · " + numOf(st.no).title : "");
    };
    var nOf = function (no) { var n = numOf(no); return { no: no, lab: n.lab, slug: n.slug, part: n.part, title: n.title }; };
    var trainingId = 0;
    var show = function (html, sum) {
      $sum.innerHTML = sum; $sum.hidden = false;
      $list.innerHTML = html || '<p class="wait" style="padding:24px 0">Под эти условия задач нет.</p>';
      $list.hidden = false; $print.disabled = !html;
      prepAnswers($list); typeset($list);
      $sum.scrollIntoView({ behavior: scrollMode(), block: "start" });
    };
    var run = function (all) {
      if (!st.src.length) { $avail.textContent = "Выберите хотя бы один источник"; return; }
      var id = ++trainingId, no = st.no, count = st.count, sources = st.src.slice();
      var pick = function (list) { return list.filter(function (t) { return sources.indexOf(t.src || "fipi") >= 0 && !t.old && !t.f; }); };
      var srcNames = function () { return SRC.filter(function (s) { return sources.indexOf(s.key) >= 0; }).map(function (s) { return s.name; }).join(", "); };
      var fail = function () {
        if (id === trainingId) $list.innerHTML = '<p class="wait" style="padding:24px 0">Не удалось загрузить задания. Обновите страницу.</p>';
      };
      $sum.hidden = true;
      $print.disabled = true;
      document.getElementById("trKeys").hidden = true;
      $list.hidden = false; $list.innerHTML = '<p class="wait" style="padding:24px 0">Собираю…</p>';
      if (no === "all") {
        Promise.all(NUMS.map(function (n) { return load(n.no); })).then(function (lists) {
          if (id !== trainingId) return;
          var html = "", k = 0, gx = {};
          NUMS.forEach(function (n, i) {
            var l = pick(lists[i]), g = grpOf(n.no); if (!l.length) return;
            if (g) { var same = l.filter(function (t) { return t.x === gx[g[0]]; }); if (!same.length) same = (lists[i] || []).filter(function (t) { return gx[g[0]] && t.x === gx[g[0]] && !t.old; }); if (!same.length) { same = whole(l); if (!same.length) same = whole(lists[i]); } l = same.length ? same : l; }
            var one = l[Math.floor(Math.random() * l.length)]; if (g) gx[g[0]] = one.x;
            html += taskHtml(nOf(n.no), one, n.no, true); k++;
          });
          show(html, "<b>Вариант</b> · " + k + " " + word(k) + " · " + esc(srcNames()));
        }).catch(fail);
        return;
      }
      load(no).then(function (list) {
        if (id !== trainingId) return;
        var l = pick(list);
        if (!all) l = shuffle(l).slice(0, count);
        var n = nOf(no);
        show(l.map(function (t, i) { return taskHtml(n, t, i + 1, true); }).join(""),
          "<b>№ " + (n.lab || n.no) + " · " + esc(n.title) + "</b> · " + l.length + " " + word(l.length) + " · " + esc(srcNames()) + (all ? "" : " · в случайном порядке"));
      }).catch(fail);
    };
    var word = function (n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? "задача" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "задачи" : "задач"; };

    tr.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || b.disabled) return;
      if (b.hasAttribute("data-no")) { var v = b.getAttribute("data-no"); st.no = v === "all" ? "all" : +v; }
      else if (b.hasAttribute("data-src")) {
        var k = b.getAttribute("data-src"), i = st.src.indexOf(k);
        if (i >= 0) { if (st.src.length > 1) st.src.splice(i, 1); } else st.src.push(k);
      } else if (b.hasAttribute("data-step")) {
        st.count = Math.max(1, Math.min(MAXN, Math.min(+$c.textContent, available() || 1) + +b.getAttribute("data-step")));
      } else if (b.id === "trGo") { run(false); return; }
      else if (b.id === "trAll") { run(true); return; }
      else if (b.id === "trPrint") { printWithKeys($list, document.getElementById("trKeys"), document.getElementById("trAnswers").checked); return; }
      else return;
      save(); draw();
    });
    draw();
  }
})();

/* Меню-шторка, появление блоков при прокрутке, счётчики на главной */
(function () {
  "use strict";
  var dr = document.getElementById("drawer"), bg = document.getElementById("drawerBg"), btn = document.getElementById("menuBtn");
  if (dr && bg && btn) {
    var last = null, rest = function (on) { [].forEach.call(document.body.children, function (x) { if (x !== dr && x !== bg && x.tagName !== "SCRIPT") x.inert = on; }); };
    dr.inert = true;
    var open = function () {
      last = document.activeElement; dr.inert = false; rest(true);
      document.documentElement.classList.add("dr-open");
      dr.setAttribute("aria-hidden", "false"); btn.setAttribute("aria-expanded", "true");
      setTimeout(function () { var f = dr.querySelector(".dr-x"); if (f) f.focus(); }, 60);
    };
    var close = function () {
      document.documentElement.classList.remove("dr-open"); rest(false); dr.inert = true;
      dr.setAttribute("aria-hidden", "true"); btn.setAttribute("aria-expanded", "false");
      if (last && last.focus) last.focus();
    };
    btn.addEventListener("click", open);
    bg.addEventListener("click", close);
    dr.querySelector(".dr-x").addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.documentElement.classList.contains("dr-open")) close(); });
    dr.addEventListener("click", function (e) { var a = e.target.closest("a"); if (a && (a.hasAttribute("data-tour") || a.hasAttribute("data-feedback") || a.getAttribute("href").indexOf("#") >= 0)) close(); });
    // Tab и Shift+Tab ходят по кругу внутри меню
    dr.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var l = [].filter.call(dr.querySelectorAll("a[href], button, input, summary"), function (x) { return x.offsetParent && !x.disabled; }), a = l[0], z = l[l.length - 1];
      if (!l.length) return;
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    document.querySelectorAll(".exsw > summary").forEach(function (s) { var f = s.querySelector(".exs-full"); if (f) s.setAttribute("aria-label", f.textContent + ", выбрать предмет"); });
    window.MBDrawer = { open: open, close: close };
  }

  // главная: строка таблицы экзаменов целиком кликабельна
  document.querySelectorAll(".ex-row[data-href]").forEach(function (tr) {
    tr.addEventListener("click", function (e) { if (!e.target.closest("a")) location.href = tr.getAttribute("data-href"); });
  });

  // общая главная: слева предметы, справа номера выбранного экзамена и поиск
  var hd = document.getElementById("hbData");
  if (hd) {
    var EX = JSON.parse(hd.textContent), cur = null;
    var grid = document.getElementById("hbGrid"), msg = document.getElementById("hbMsg"), q = document.getElementById("hbQ");
    var esc2 = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var word = function (n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? "задача" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "задачи" : "задач"; };
    var byKey = function (k) { return EX.filter(function (e) { return e.key === k; })[0] || EX[0]; };
    var pick = function () {
      var h = location.hash.replace("#", "");
      return EX.filter(function (e) { return e.key === h; })[0] || null;   // без выбора — главное меню
    };
    var render = function () {
      var e = cur, f = (q.value || "").trim().toLowerCase();
      document.getElementById("hbName").textContent = e.name;
      document.getElementById("hbMeta").textContent = e.exam + " " + e.year + " · " + e.count + " заданий · " +
        (e.fipi ? e.fipi + " " + word(e.fipi) + " ФИПИ" : e.an_only + " аналогов, банк ФИПИ скоро");
      document.getElementById("hbAct").innerHTML =
        '<a class="pill" href="' + e.index + '">Все номера и PDF</a><a class="pill" href="' + e.home + 'trenirovka/">Тренировка</a>' +
        '<a class="pill" href="' + e.home + 'variant/">Случайный вариант</a>';
      var shown = 0, html = "";
      [[1, "Часть 1", "краткий ответ"], [2, "Часть 2", "развёрнутый ответ"]].forEach(function (pt) {
        var list = e.nums.filter(function (n) {
          return n.part === pt[0] && (!f || n.title.toLowerCase().indexOf(f) >= 0 || String(n.lab) === f || String(n.no) === f);
        });
        if (!list.length) return;
        shown += list.length;
        var base = shown - list.length;
        html += '<h2 class="hb-part" style="--i:' + base + '">' + pt[1] + "<span>" + pt[2] + "</span></h2><div class=\"hb-grid\">" + list.map(function (n, ii) {
          var soon = !n.n;
          return (soon ? '<div class="card hb-n soon"' : '<a class="card hb-n" href="' + e.home + n.slug + '"') + ' style="--i:' + (base + ii) + '" data-no="' + n.no + '" data-n="' + n.n + '">' +
            '<span class="hb-no">' + esc2(n.lab) + '</span><span class="hb-t">' + esc2(n.title) + "</span>" +
            '<span class="hb-c">' + (soon ? "скоро" : n.n) + "</span>" + (soon ? "</div>" : "</a>");
        }).join("") + "</div>";
      });
      grid.innerHTML = html;
      // поиск по номеру задачи ФИПИ (шесть знаков, например 4A0B1C)
      var idq = f.toUpperCase();
      msg.hidden = true;
      if (/^[0-9A-F]{6}$/.test(idq)) {
        var hit = null;
        EX.forEach(function (x) { Object.keys(x.ids).forEach(function (no) {
          if (!hit && x.ids[no].some(function (id) { return id.toUpperCase() === idq; })) {
            var n = x.nums.filter(function (m) { return String(m.no) === no; })[0];
            hit = { x: x, n: n, id: x.ids[no].filter(function (id) { return id.toUpperCase() === idq; })[0] };
          }
        }); });
        msg.hidden = false;
        msg.innerHTML = hit ? 'Задача ' + esc2(hit.id) + ' — задание ' + esc2(hit.n.lab) + " " + hit.x.exam + ", " + esc2(hit.n.title.toLowerCase()) +
          '. <a href="' + hit.x.home + hit.n.slug + "#t" + esc2(hit.id) + '">Открыть задачу</a>' : "Задачи " + esc2(idq) + " нет в банке.";
        if (hit) msg.setAttribute("data-href", hit.x.home + hit.n.slug + "#t" + hit.id); else msg.removeAttribute("data-href");
      } else if (!shown) {
        msg.hidden = false; msg.removeAttribute("data-href");
        msg.textContent = "По запросу «" + q.value.trim() + "» ничего не нашлось. Введите тему (например, «вероятн») или номер задачи ФИПИ из шести знаков.";
      }
      try { document.dispatchEvent(new CustomEvent("mb:hub", { detail: { exam: e.key } })); } catch (er) {}
    };
    var wel = document.getElementById("hbWelcome"), exv = document.getElementById("hbExam");
    var set = function (e) {
      cur = e;
      wel.hidden = !!e; exv.hidden = !e;
      document.querySelectorAll(".hb-it[data-exam]").forEach(function (a) {
        var on = a.getAttribute("data-exam") === (e ? e.key : "");
        a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      if (e) { q.value = ""; render(); openGroupOf(e.key); }
      var view = e ? exv : wel;
      view.classList.remove("hb-anim"); void view.offsetWidth; view.classList.add("hb-anim");
      clearTimeout(view._t); view._t = setTimeout(function () { view.classList.remove("hb-anim"); }, 1400);
      moveInd();
    };
    // свёртывание групп ЕГЭ / ОГЭ / Ещё (запоминается)
    var side = document.querySelector(".hb-side"), ind = side.querySelector(".hb-ind");
    var closedG = {};
    try { closedG = JSON.parse(localStorage.getItem("hub-closed") || "{}"); } catch (er) {}
    var moveInd = function () {
      var a = side.querySelector("a.hb-it.on");
      if (!a || !a.offsetParent || a.closest(".hb-grp.closed") || getComputedStyle(ind).display === "none") { ind.style.opacity = "0"; return; }
      var sr = side.getBoundingClientRect(), ar = a.getBoundingClientRect();
      ind.style.transform = "translateY(" + (ar.top - sr.top) + "px)"; ind.style.height = ar.height + "px"; ind.style.opacity = "1";
    };
    side.querySelectorAll(".hb-grp").forEach(function (g) {
      var key = g.getAttribute("data-g"), btn = g.querySelector(".hb-gh");
      var apply = function (closed) {
        g.classList.toggle("closed", closed); btn.setAttribute("aria-expanded", closed ? "false" : "true");
      };
      apply(!!closedG[key]);
      btn.addEventListener("click", function () {
        var closed = !g.classList.contains("closed");
        apply(closed); closedG[key] = closed;
        try { localStorage.setItem("hub-closed", JSON.stringify(closedG)); } catch (er) {}
        var t0 = performance.now();
        (function follow() { moveInd(); if (performance.now() - t0 < 420) requestAnimationFrame(follow); })();
      });
    });
    var openGroupOf = function (key) {
      var a = side.querySelector('a.hb-it[data-exam="' + key + '"]'), g = a && a.closest(".hb-grp");
      if (g && g.classList.contains("closed")) g.querySelector(".hb-gh").click();
    };
    window.addEventListener("resize", moveInd);
    document.querySelectorAll("[data-exam]").forEach(function (a) {
      if (a.tagName !== "A") return;
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        var k = a.getAttribute("data-exam");
        history.pushState(null, "", k ? "#" + k : location.pathname);
        set(k ? byKey(k) : null);
        window.scrollTo(0, 0);
      });
    });
    window.addEventListener("popstate", function () { set(pick()); });
    // сменяющаяся строка на главной: цифры → новость → факт…; текст «печатается»
    var tk = document.getElementById("tick"), tdata = document.getElementById("tickData");
    if (tk && tdata) {
      var slides = JSON.parse(tdata.textContent), dots = document.getElementById("tickDots");
      var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      var at = 0, timer = null, typing = null, paused = false;
      dots.innerHTML = slides.map(function (_, k) { return '<button type="button" role="tab" aria-label="' + (k + 1) + '"></button>'; }).join("");
      var dotEls = dots.querySelectorAll("button");
      var build = function (sl) {
        var el = document.createElement("div");
        el.className = "tick-slide" + (sl.kind === "stats" ? "" : " msg");
        el.setAttribute("data-kind", sl.kind);
        if (sl.kind === "stats") {
          el.innerHTML = sl.items.map(function (x) { return '<div class="tick-st"><b>' + x[0] + "</b><span>" + esc2(x[1]) + "</span></div>"; }).join("");
        } else {
          el.innerHTML = '<span class="tick-lab">' + esc2(sl.label) + '</span><span class="tick-txt"></span>';
        }
        return el;
      };
      var show = function (k) {
        clearTimeout(timer); clearInterval(typing);
        at = (k + slides.length) % slides.length;
        var old = tk.querySelector(".tick-slide.on");
        var el = build(slides[at]);
        tk.appendChild(el);
        if (old) { old.classList.remove("on"); old.classList.add("out"); setTimeout(function () { old.remove(); }, 600); }
        requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("on"); }); });
        dotEls.forEach(function (d, n) { d.classList.toggle("on", n === at); d.setAttribute("aria-selected", n === at ? "true" : "false"); });
        var hold = 5200;
        if (slides[at].kind !== "stats") {
          var tx = el.querySelector(".tick-txt"), full = slides[at].text, c = 0;
          if (calm) { tx.textContent = full; tx.classList.add("done"); }
          else {
            typing = setInterval(function () {
              c += 1; tx.textContent = full.slice(0, c);
              if (c >= full.length) { clearInterval(typing); tx.classList.add("done"); }
            }, 26);
            hold = 26 * full.length + 3600;
          }
        }
        var next = function () { if (paused) { timer = setTimeout(next, 800); return; } show(at + 1); };
        timer = setTimeout(next, hold);
      };
      tk.innerHTML = "";
      dotEls.forEach(function (d, n) { d.addEventListener("click", function () { show(n); }); });
      var hello2 = document.getElementById("hbWelcome");
      hello2.addEventListener("pointerenter", function () { paused = true; });
      hello2.addEventListener("pointerleave", function () { paused = false; });
      show(0);
    }
    q.addEventListener("input", render);
    document.getElementById("hbSearch").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var h = msg.getAttribute("data-href");
      if (h) { location.href = h; return; }
      var first = grid.querySelector("a.hb-n");
      if (first && q.value.trim()) location.href = first.getAttribute("href");
    });
    set(pick());
  }
})();

/* Тёмная тема: переключатель в шапке и в меню; выбор запоминается */
(function () {
  var root = document.documentElement;
  var sync = function () {
    var dark = root.getAttribute("data-theme") === "dark";
    document.querySelectorAll(".thm:not(.wnt)").forEach(function (b) { b.setAttribute("aria-pressed", dark); b.title = dark ? "Светлая тема" : "Тёмная тема"; b.setAttribute("aria-label", b.title); });
    document.querySelectorAll("[data-thm-state]").forEach(function (i) { i.textContent = dark ? "вкл" : "выкл"; });
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", dark ? "#0e1013" : "#f2f3f5");
  };
  var set = function (t) {
    root.classList.add("thm-anim"); root.setAttribute("data-theme", t);
    try { localStorage.setItem("theme", t); } catch (e) {}
    sync(); setTimeout(function () { root.classList.remove("thm-anim"); }, 400);
  };
  document.addEventListener("click", function (e) {
    if (e.target.closest(".thm:not(.wnt), [data-thm]")) set(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });
  // пока пользователь сам не выбрал — следуем за системой
  if (window.matchMedia) {
    var mq = matchMedia("(prefers-color-scheme: dark)"), own = function () { try { return localStorage.getItem("theme"); } catch (e) { return null; } };
    var on = function () { if (!own()) { root.setAttribute("data-theme", mq.matches ? "dark" : "light"); sync(); } };
    if (mq.addEventListener) mq.addEventListener("change", on);
  }
  sync();
})();

/* ---------- зимнее оформление: новогодняя шапка с гирляндой, логотип и снежинки; выключается в меню ---------- */
(function () {
  var root = document.documentElement;
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)");
  var stopSnow = null, sprites = {}, override;
  function enabled() {
    if (override !== undefined) return override;
    try { return localStorage.getItem("winter") !== "0"; } catch (e) { return true; }
  }
  // снежинка: шесть лучей с веточками, рисуется один раз в нужном размере и цвете
  function sprite(r, col) {
    var k = r + col; if (sprites[k]) return sprites[k];
    var c = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1), S = Math.ceil(r * 2 + 4);
    c.width = c.height = S * dpr;
    var x = c.getContext("2d"); x.scale(dpr, dpr); x.translate(S / 2, S / 2);
    x.strokeStyle = col; x.lineCap = "round"; x.lineWidth = Math.max(1, r / 7);
    for (var i = 0; i < 6; i++) {
      x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -r);
      var b1 = -r * 0.55, b2 = -r * 0.8, w = r * 0.28;
      x.moveTo(0, b1); x.lineTo(-w, b1 - w); x.moveTo(0, b1); x.lineTo(w, b1 - w);
      x.moveTo(0, b2); x.lineTo(-w * 0.6, b2 - w * 0.6); x.moveTo(0, b2); x.lineTo(w * 0.6, b2 - w * 0.6);
      x.stroke(); x.rotate(Math.PI / 3);
    }
    sprites[k] = c; return c;
  }
  function snow(on) {
    if (!on) {
      if (stopSnow) stopSnow();
      return;
    }
    if (stopSnow) return;
    var cv = document.createElement("canvas"), ctx = cv.getContext("2d");
    if (!ctx) return;
    cv.className = "snow"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    var W = 0, H = 0, flakes = [], raf = 0, last = 0, next = 0, dirty = true;
    var interval = 1000 / 30;
    var mk = function (any) {
      return { x: Math.random() * W, y: any ? Math.random() * H : -20, r: 4 + Math.random() * 7, v: (0.35 + Math.random() * 0.6),
        a: Math.random() * 6.28, s: 0.004 + Math.random() * 0.008, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.01, o: 0.55 + Math.random() * 0.4 };
    };
    var size = function () {
      dirty = false;
      W = Math.max(1, innerWidth); H = Math.max(1, innerHeight);
      // Ограничиваем площадь полноэкранного холста, не меняя размер снежинок.
      var dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2400000 / (W * H)));
      cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr);
      ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      var n = Math.round(Math.min(38, W * H / 34000));          // немного снежинок: на телефоне ~12
      while (flakes.length < n) flakes.push(mk(true));
      flakes.length = n;
    };
    function resize() { dirty = true; }
    function tick(t) {
      raf = requestAnimationFrame(tick);
      if (t + 0.5 < next && !dirty) return;
      if (dirty) size();
      next = next && t - next < interval ? next + interval : t + interval;
      // снег нужен и при системном «меньше движения»: падает медленнее, но не пропадает. Не отключать
      var k = (last ? Math.min(3, (t - last) / 16.7) : 1) * (reduced && reduced.matches ? 0.35 : 1);
      last = t;
      ctx.clearRect(0, 0, W, H);
      var dark = root.getAttribute("data-theme") === "dark", col = dark ? "#e9f0ff" : "#7d9bd6";
      flakes.forEach(function (f, i) {
        f.y += f.v * k; f.a += f.s * k; f.x += Math.sin(f.a) * 0.4 * k; f.rot += f.vr * k;
        if (f.y > H + 20) flakes[i] = f = mk(false);
        var sp = sprite(Math.round(f.r), col), sz = Math.round(f.r) * 2 + 4;
        ctx.globalAlpha = f.o * (dark ? 0.8 : 0.85);
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.drawImage(sp, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      });
    }
    function visibility() {
      cancelAnimationFrame(raf);
      last = next = 0;
      if (!document.hidden) raf = requestAnimationFrame(tick);
    }
    stopSnow = function () {
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", visibility);
      cancelAnimationFrame(raf);
      cv.remove();
      stopSnow = null;
    };
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", visibility);
    visibility();
  }
  function apply() {
    var date = new Date(), m = date.getMonth();
    var season = m === 11 || (m === 0 && date.getDate() <= 20);
    var on = season && enabled();
    root.classList.toggle("winter-season", season);
    root.classList.toggle("winter", on);
    var changed = false;
    document.querySelectorAll("[data-winter]").forEach(function (b) {
      if (b.hidden === season) { b.hidden = !season; if (b.classList.contains("wnt")) changed = true; }
      b.setAttribute("aria-pressed", String(on));
      if (b.classList.contains("wnt")) b.title = on ? "Выключить зимнее оформление" : "Включить зимнее оформление";
    });
    if (changed && window.mbFitBar) window.mbFitBar();
    document.querySelectorAll("[data-winter-state]").forEach(function (i) { i.textContent = on ? "вкл" : "выкл"; });
    snow(on && !document.body.classList.contains("k-admin"));
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-winter]")) return;
    override = !enabled();
    try { localStorage.setItem("winter", override ? "1" : "0"); override = undefined; } catch (er) {}
    apply();
  });
  window.addEventListener("storage", function(e) { if (e.key === "winter" || e.key === null) { override = undefined; apply(); } });
  window.addEventListener("pageshow", function(e) { if (e.persisted) apply(); });
  if (reduced && reduced.addEventListener) reduced.addEventListener("change", apply);
  apply();
})();

/* ---------- уведомления: колокольчик в шапке и шторка сверху ---------- */
(function () {
  var btn = document.getElementById("ntfBtn"), sh = document.getElementById("shade"),
      bg = document.getElementById("shadeBg"), dataEl = document.getElementById("ntfData");
  if (!btn || !sh || !dataEl) return;
  var items = []; try { items = JSON.parse(dataEl.textContent || "[]"); } catch (e) { return; }
  if (!items.some(function (it) { return it.id === "egkr-15-12-2026"; })) {
    items.unshift({
      id: "egkr-15-12-2026", d: "2026-12-15", t: "ЕГКР 15 декабря · варианты 951–957",
      p: ["Проверяйте ответы первой части и скачивайте условия в PDF. Пошаговые решения Матбанка доступны бесплатно после входа."],
      url: "/novosti/#egkr-15-12-2026", btn: "К новости и вариантам"
    });
  }
  if (!items.some(function (it) { return it.id === "larin-egkr-18-12-2026"; })) {
    items.unshift({
      id: "larin-egkr-18-12-2026", d: "2026-12-18", t: "Появились варианты Ларина, вернулись варианты ЕГКР",
      li: [["Варианты Ларина № 543 и 544", "новый раздел, по 20 заданий с проверкой ответов."], ["ЕГКР, варианты 951–957", "снова на сайте, теперь с пошаговыми решениями."]],
      url: "/novosti/#larin-543-544", btn: "Читать новость"
    });
  }
  if (!items.some(function (it) { return it.id === "varianty-24-12-2026"; })) {
    items.unshift({
      id: "varianty-24-12-2026", d: "2026-12-24", t: "Вариант Ларина № 545 и ЕГКР прошлого года",
      p: ["Ещё две работы с проверкой ответов и решениями с рисунками."],
      url: "/novosti/#varianty-24-12-2026", btn: "Читать новость"
    });
  }
  if (!items.some(function (it) { return it.id === "russkiy-24-12-2026"; })) {
    items.unshift({
      id: "russkiy-24-12-2026", d: "2026-12-24", t: "Открыли ЕГЭ по русскому языку",
      p: ["Все 27 заданий: из банка и демоверсий ФИПИ. Есть проверка ответа и простые объяснения. Предмет переключается вверху главной."],
      url: "/rus/", btn: "Открыть русский"
    });
  }
  if (!items.some(function (it) { return it.id === "russkiy-25-12-2026"; })) {
    items.unshift({
      id: "russkiy-25-12-2026", d: "2026-12-25", t: "Русский язык: 8 готовых вариантов и PDF",
      li: [["Готовые варианты", "по 27 заданий, без повторов, с ответами."], ["PDF по номерам", "можно распечатать, ответы в конце."], ["Ответ нажатием", "номера вариантов вписываются сами."]],
      url: "/rus/varianty/", btn: "Открыть варианты"
    });
  }
  var KEY = "mb-ntf-seen", MON = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var raw = ls(KEY), seen = {};
  try { (JSON.parse(raw || "[]") || []).forEach(function (id) { seen[id] = 1; }); } catch (e) {}
  var today = new Date(); today.setHours(0, 0, 0, 0);
  function age(d) { if (!d) return 999; var x = new Date(d + "T00:00:00"); return Math.round((today - x) / 864e5); }
  // впервые на сайте: старые новости не считаем непрочитанными
  if (raw === null) items.forEach(function (it) { if (age(it.d) > 14) seen[it.id] = 1; });
  // объявление уже закрыли во всплывающем окне — оно прочитано
  var nt = document.getElementById("notice");
  if (nt && ls("notice-seen") === nt.getAttribute("data-id")) seen["n" + nt.getAttribute("data-id")] = 1;
  function unread() { return items.filter(function (it) { return !seen[it.id] && age(it.d) <= 60; }); }
  var badge = document.getElementById("ntfN");
  function paintBadge() {
    var n = unread().length;
    badge.hidden = !n; badge.textContent = n > 9 ? "9+" : n;
    btn.classList.toggle("has", !!n);
    btn.setAttribute("aria-label", n ? "Уведомления: новых " + n : "Уведомления");
  }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function when(d) {
    var a = age(d); if (!d) return "";
    if (a === 0) return "сегодня"; if (a === 1) return "вчера";
    var x = new Date(d + "T00:00:00");
    return x.getDate() + " " + MON[x.getMonth()] + (x.getFullYear() !== today.getFullYear() ? " " + x.getFullYear() : "");
  }
  function render() {
    var list = document.getElementById("shadeList"), fresh = unread().length;
    document.getElementById("shadeC").textContent = fresh ? "новых: " + fresh : "всё прочитано";
    list.innerHTML = items.map(function (it) {
      var isNew = !seen[it.id] && age(it.d) <= 60;
      var body = (it.t ? '<b class="sh-t">' + esc(it.t) + "</b>" : "") +
        (it.p || []).map(function (p) { return '<p>' + esc(p) + "</p>"; }).join("") +
        (it.li && it.li.length ? '<ul>' + it.li.map(function (l) { return "<li><b>" + esc(l[0]) + "</b>" + (l[1] ? "<span>" + esc(l[1]) + "</span>" : "") + "</li>"; }).join("") + "</ul>" : "") +
        (it.url && it.btn ? '<a class="sh-go" href="' + esc(it.url) + '">' + esc(it.btn) + "</a>" : "");
      return '<li class="sh-it' + (isNew ? " sh-new" : "") + '"><time>' + esc(when(it.d)) + (isNew ? '<i>новое</i>' : "") + "</time>" + body + "</li>";
    }).join("") || '<li class="sh-empty">Пока ничего нового</li>';
  }
  var closeT;
  function open() {
    clearTimeout(closeT);
    render();
    sh.hidden = false; bg.hidden = false;
    document.documentElement.classList.add("shade-lock");
    requestAnimationFrame(function () { requestAnimationFrame(function () { document.documentElement.classList.add("shade-on"); }); });
    btn.setAttribute("aria-expanded", "true");
    items.forEach(function (it) { seen[it.id] = 1; });
    ls(KEY, JSON.stringify(Object.keys(seen)));
    paintBadge();
    setTimeout(function () { var x = sh.querySelector(".shade-x"); if (x) x.focus({ preventScroll: true }); }, 60);
  }
  function close() {
    document.documentElement.classList.remove("shade-on");
    btn.setAttribute("aria-expanded", "false");
    closeT = setTimeout(function () { sh.hidden = true; bg.hidden = true; document.documentElement.classList.remove("shade-lock"); }, 320);
  }
  btn.addEventListener("click", function () { document.documentElement.classList.contains("shade-on") ? close() : open(); });
  bg.addEventListener("click", close);
  sh.addEventListener("click", function (e) { if (e.target.closest(".shade-x, .shade-grip, .sh-go")) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.documentElement.classList.contains("shade-on")) close(); });
  // свайп вверх закрывает шторку
  var y0 = null, inner = sh.querySelector(".shade-in");
  sh.addEventListener("touchstart", function (e) { y0 = e.touches[0].clientY; sh.style.transition = "none"; }, { passive: true });
  sh.addEventListener("touchmove", function (e) {
    if (y0 === null) return;
    var dy = e.touches[0].clientY - y0;
    if (dy < 0 && (inner.scrollTop <= 0 || inner.scrollHeight - inner.clientHeight - inner.scrollTop < 2)) sh.style.transform = "translateY(" + dy + "px)";
  }, { passive: true });
  sh.addEventListener("touchend", function (e) {
    var dy = (e.changedTouches[0].clientY - (y0 || 0)); y0 = null;
    sh.style.transition = ""; sh.style.transform = "";
    if (dy < -70) close();
  });
  paintBadge();
})();

/* ---------- шапка прилипает к верху при прокрутке ---------- */
(function () {
  var bar = document.querySelector("header.bar"); if (!bar) return;
  var on = false;
  function upd() { var s = window.scrollY > 24; if (s !== on) { on = s; bar.classList.toggle("stuck", s); } }
  window.addEventListener("scroll", upd, { passive: true }); upd();
})();
