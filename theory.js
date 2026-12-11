/* matbank: живые картинки для страниц теории (мешок с конфетами, брак, жеребьёвка, рейсы, монеты, кости, дроби).
   Каждая картинка — <div class="tw" data-w="имя" ...>. Без библиотек. */
(function () {
  "use strict";
  var RU = function (x, d) { return (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toString().replace(".", ","); };
  var dec = function (a, b) { return RU(a / b, 4); };
  var frac = function (a, b) { return '<span class="tw-fr"><b>' + a + "</b><b>" + b + "</b></span>"; };
  var el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var rnd = function (n) { return Math.floor(Math.random() * n); };
  var shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
  var finite = function (a, b) { var q = b / (gcd(a, b) || 1); while (q % 2 === 0) q /= 2; while (q % 5 === 0) q /= 5; return q === 1; };
  var W = {};

  /* полоска «частота против вероятности» */
  var freqBar = function () {
    var box = el("div", "tw-freq", '<div class="tw-fb"><s></s><i></i></div><p></p>');
    box.set = function (tries, hits, p, what) {
      box.querySelector("s").style.width = (tries ? 100 * hits / tries : 0) + "%";
      box.querySelector("i").style.left = 100 * p + "%";
      box.querySelector("p").innerHTML = tries ? "Попыток: <b>" + tries + "</b>, " + what + ": <b>" + hits + "</b> → доля <b>" + RU(hits / tries, 3) + "</b>. Вероятность — <b>" + RU(p, 3) + "</b> (чёрная черта)."
        : "Пока ни одной попытки. Нажмите кнопку.";
    };
    return box;
  };

  /* ---------- мешок с конфетами ---------- */
  W.bag = function (box) {
    var n = +box.dataset.n || 20, k = +box.dataset.k || 7, tries = 0, hits = 0, last = -1;
    box.insertAdjacentHTML("beforeend",
      '<div class="tw-row"><label class="tw-lab">Вишнёвых в мешке: <b class="v"></b> из ' + n + '</label><input type="range" min="0" max="' + n + '" value="' + k + '" aria-label="Сколько вишнёвых конфет"></div>' +
      '<div class="tw-bag"></div><div class="tw-res"></div>' +
      '<div class="tw-btns"><button type="button" class="pill" data-a="1">Вытащить одну</button><button type="button" class="pill" data-a="100">Вытащить 100 раз</button><button type="button" class="pill ghost" data-a="0">Сначала</button></div>');
    var bag = box.querySelector(".tw-bag"), inp = box.querySelector("input"), res = box.querySelector(".tw-res"), fb = freqBar();
    box.appendChild(fb);
    var cells = [];
    for (var i = 0; i < n; i++) { var c = el("i", "tw-candy"); bag.appendChild(c); cells.push(c); }
    var paint = function () {
      cells.forEach(function (c, i) { c.classList.toggle("on", i < k); c.classList.toggle("pick", i === last); });
      box.querySelector(".v").textContent = k;
      res.innerHTML = "P(вишнёвая) = " + frac(k, n) + " = <b>" + dec(k, n) + "</b>";
      fb.set(tries, hits, k / n, "вишнёвых");
    };
    inp.addEventListener("input", function () { k = +inp.value; tries = hits = 0; last = -1; paint(); });
    box.querySelector(".tw-btns").addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return;
      var m = +b.dataset.a;
      if (!m) { tries = hits = 0; last = -1; paint(); return; }
      for (var j = 0; j < m; j++) { last = rnd(n); tries++; if (last < k) hits++; }
      if (m > 1) last = -1;
      paint();
    });
    paint();
  };

  /* ---------- брак ---------- */
  W.defect = function (box) {
    var n = +box.dataset.n || 50, bad = +box.dataset.bad || 4, mode = "of", ask = "good";
    box.innerHTML =
      '<div class="tw-seg" data-g="mode"><button type="button" data-v="of" class="on">«4 из 50 с дефектом»</button><button type="button" data-v="per">«на 50 хороших — 4 с дефектом»</button></div>' +
      '<div class="tw-seg" data-g="ask"><span>Спрашивают:</span><button type="button" data-v="good" class="on">без дефекта</button><button type="button" data-v="bad">с дефектом</button></div>' +
      '<div class="tw-bags"></div><div class="tw-res"></div>';
    var grid = box.querySelector(".tw-bags"), res = box.querySelector(".tw-res");
    var paint = function () {
      var total = mode === "of" ? n : n + bad, good = total - bad, want = ask === "good" ? good : bad;
      grid.innerHTML = "";
      for (var i = 0; i < total; i++) {
        var isBad = i >= total - bad, w = ask === "good" ? !isBad : isBad;
        grid.appendChild(el("i", "tw-sb" + (isBad ? " bad" : "") + (w ? " want" : "")));
      }
      res.innerHTML = "Всего сумок: <b>" + (mode === "of" ? n : n + " + " + bad + " = " + total) + "</b>. Нужных (" + (ask === "good" ? "без дефекта" : "с дефектом") + "): <b>" +
        (ask === "good" ? total + " − " + bad + " = " + good : bad) + "</b>.<br>P = " + frac(want, total) + (finite(want, total) ? " = <b>" + dec(want, total) + "</b>" : " ≈ <b>" + RU(want / total, 2) + "</b>") +
        (mode === "per" ? ' <span class="tw-warn">всего не 50, а 54!</span>' : "");
    };
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".tw-seg button"); if (!b) return;
      var g = b.parentNode.dataset.g;
      if (g === "mode") mode = b.dataset.v; else ask = b.dataset.v;
      b.parentNode.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      paint();
    });
    paint();
  };

  /* ---------- жеребьёвка ---------- */
  W.draw = function (box) {
    var G = [["Австрия", 5, "a"], ["Германия", 4, "g"], ["Сербия", 6, "s"]], want = "s", pos = 10, tries = 0, hits = 0;
    var people = []; G.forEach(function (g) { for (var i = 0; i < g[1]; i++) people.push(g[2]); });
    var order = people.slice(), N = people.length;
    box.innerHTML =
      '<div class="tw-legend">' + G.map(function (g) { return '<span><i class="tw-p ' + g[2] + '"></i>' + g[0] + " — " + g[1] + "</span>"; }).join("") + "</div>" +
      '<div class="tw-row"><label class="tw-lab">Смотрим на место № <b class="v"></b></label><input type="range" min="1" max="' + N + '" value="' + pos + '" aria-label="Номер места"></div>' +
      '<div class="tw-seg" data-g="who"><span>Ждём там:</span>' + G.map(function (g) { return '<button type="button" data-v="' + g[2] + '"' + (g[2] === want ? ' class="on"' : "") + ">" + g[0] + "</button>"; }).join("") + "</div>" +
      '<ol class="tw-line"></ol><div class="tw-res"></div>' +
      '<div class="tw-btns"><button type="button" class="pill" data-a="1">Провести жеребьёвку</button><button type="button" class="pill" data-a="1000">Провести 1000 раз</button></div>';
    var line = box.querySelector(".tw-line"), res = box.querySelector(".tw-res"), inp = box.querySelector("input"), fb = freqBar();
    box.appendChild(fb);
    var name = function (c) { return G.filter(function (g) { return g[2] === c; })[0]; };
    var paint = function (anim) {
      line.innerHTML = order.map(function (c, i) { return '<li class="' + (i + 1 === pos ? "here" : "") + '"><i class="tw-p ' + c + (anim && !reduce ? " pop" : "") + '" style="animation-delay:' + (i * 18) + 'ms"></i><span>' + (i + 1) + "</span></li>"; }).join("");
      box.querySelector(".v").textContent = pos;
      var g = name(want);
      res.innerHTML = "Всего учёных: <b>" + N + "</b>. Подходящих (" + g[0] + "): <b>" + g[1] + "</b>. P = " + frac(g[1], N) + " = <b>" + dec(g[1], N) + "</b> — на любом месте.";
      fb.set(tries, hits, g[1] / N, "на месте № " + pos + " — " + g[0]);
    };
    inp.addEventListener("input", function () { pos = +inp.value; tries = hits = 0; paint(); });
    box.addEventListener("click", function (e) {
      var s = e.target.closest(".tw-seg button");
      if (s) { want = s.dataset.v; s.parentNode.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === s); }); tries = hits = 0; paint(); return; }
      var b = e.target.closest("[data-a]"); if (!b) return;
      for (var j = 0; j < +b.dataset.a; j++) { shuffle(order); tries++; if (order[pos - 1] === want) hits++; }
      paint(true);
    });
    paint();
  };

  /* ---------- кресла в рейсах ---------- */
  W.seats = function (box) {
    var n = +box.dataset.n || 20, per = +box.dataset.per || 4, seat = -1, tries = 0, hits = 0;
    box.innerHTML = '<div class="tw-flights"></div><div class="tw-res"></div><div class="tw-btns"><button type="button" class="pill" data-a="1">Посадить туриста В.</button><button type="button" class="pill" data-a="500">Посадить 500 раз</button></div>';
    var fl = box.querySelector(".tw-flights"), fb = freqBar(); box.appendChild(fb);
    var paint = function () {
      var h = "";
      for (var r = 0; r < n / per; r++) {
        h += '<div class="tw-fl' + (r === 0 ? " first" : "") + '"><span>' + (r + 1) + "-й рейс</span>";
        for (var s = 0; s < per; s++) { var id = r * per + s; h += '<i class="' + (id === seat ? "me" : "") + '">' + (id === seat ? "В" : "") + "</i>"; }
        h += "</div>";
      }
      fl.innerHTML = h;
      box.querySelector(".tw-res").innerHTML = "Кресел всего: <b>" + n + "</b>, в первом рейсе: <b>" + per + "</b>. P = " + frac(per, n) + " = <b>" + dec(per, n) + "</b>";
      fb.set(tries, hits, per / n, "попал в первый рейс");
    };
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return;
      for (var j = 0; j < +b.dataset.a; j++) { seat = rnd(n); tries++; if (seat < per) hits++; }
      paint();
    });
    paint();
  };

  /* ---------- монеты: дерево исходов ---------- */
  W.coins = function (box) {
    var n = 2, cond = "k1";
    box.innerHTML = '<div class="tw-seg" data-g="n"><span>Бросков:</span><button type="button" data-v="1">1</button><button type="button" data-v="2" class="on">2</button><button type="button" data-v="3">3</button></div>' +
      '<div class="tw-seg tw-conds" data-g="c"></div><div class="tw-tree"></div><div class="tw-res"></div>';
    var conds = function () {
      var l = [];
      for (var k = 0; k <= n; k++) l.push(["k" + k, k === 0 ? "орёл ни разу" : k === n && n > 1 ? "орёл все " + n + " раза" : "орёл ровно " + k + " " + (k >= 2 && k <= 4 ? "раза" : "раз")]);
      if (n > 1) { l.push(["any", "хотя бы один орёл"]); l.push(["same", "все одинаковые"]); }
      if (n === 3) l.push(["only2", "орёл только во 2-й раз"]);
      return l;
    };
    var test = function (o) {
      var h = o.split("").filter(function (c) { return c === "О"; }).length;
      if (cond[0] === "k") return h === +cond.slice(1);
      if (cond === "any") return h > 0;
      if (cond === "same") return /^(О+|Р+)$/.test(o);
      if (cond === "only2") return o === "РОР";
      return false;
    };
    var paint = function () {
      var cs = conds(); if (!cs.some(function (c) { return c[0] === cond; })) cond = "k1";
      box.querySelector(".tw-conds").innerHTML = "<span>Нужно:</span>" + cs.map(function (c) { return '<button type="button" data-v="' + c[0] + '"' + (c[0] === cond ? ' class="on"' : "") + ">" + c[1] + "</button>"; }).join("");
      // дерево: SVG
      var leaves = Math.pow(2, n), Wd = 640, Hh = 70 + 62 * n, out = [], s = '<svg viewBox="0 0 ' + Wd + " " + Hh + '" role="img" aria-label="Дерево исходов">';
      var node = function (x, y, lbl, cls) { return '<g class="nd ' + cls + '"><circle cx="' + x + '" cy="' + y + '" r="15"/><text x="' + x + '" y="' + (y + 5) + '" text-anchor="middle">' + lbl + "</text></g>"; };
      var walk = function (lvl, x0, x1, path, px, py) {
        if (lvl === n) { out.push(path); return; }
        ["О", "Р"].forEach(function (c, i) {
          var xa = x0 + (x1 - x0) * i / 2, xb = x0 + (x1 - x0) * (i + 1) / 2, x = (xa + xb) / 2, y = 40 + 62 * (lvl + 1), p = path + c;
          var ok = lvl + 1 === n && test(p);
          s += '<line x1="' + px + '" y1="' + py + '" x2="' + x + '" y2="' + y + '" class="ed' + (ok ? " ok" : "") + '"/>';
          walk(lvl + 1, xa, xb, p, x, y);
          s += node(x, y, c, (c === "О" ? "o" : "r") + (ok ? " ok" : ""));
        });
      };
      walk(0, 10, Wd - 10, "", Wd / 2, 22);
      s += '<circle cx="' + Wd / 2 + '" cy="22" r="5" class="root"/></svg>';
      var good = out.filter(test);
      box.querySelector(".tw-tree").innerHTML = s + '<div class="tw-outs">' + out.map(function (o) { return '<span class="' + (test(o) ? "ok" : "") + '">' + o + "</span>"; }).join("") + "</div>";
      box.querySelector(".tw-res").innerHTML = "Всего исходов: <b>" + leaves + "</b> (каждый бросок удваивает). Подходят: <b>" + good.length + "</b>" + (good.length ? " (" + good.join(", ") + ")" : "") +
        ".<br>P = " + frac(good.length, leaves) + " = <b>" + dec(good.length, leaves) + "</b>";
    };
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".tw-seg button"); if (!b) return;
      if (b.parentNode.dataset.g === "n") { n = +b.dataset.v; b.parentNode.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); }
      else cond = b.dataset.v;
      paint();
    });
    paint();
  };

  /* ---------- две кости ---------- */
  W.dice = function (box) {
    var sum = 9, op = "eq";
    box.innerHTML = '<div class="tw-row"><label class="tw-lab">Сумма <select aria-label="Условие"><option value="eq">равна</option><option value="lt">меньше</option><option value="gt">больше</option></select> <b class="v"></b></label><input type="range" min="2" max="12" value="9" aria-label="Сумма"></div>' +
      '<div class="tw-dice"></div><div class="tw-res"></div>';
    var grid = box.querySelector(".tw-dice"), inp = box.querySelector("input"), sel = box.querySelector("select");
    var face = function (k) { return '<span class="tw-die d' + k + '">' + new Array(k + 1).join("<i></i>") + "</span>"; };
    var paint = function () {
      var ok = function (s) { return op === "eq" ? s === sum : op === "lt" ? s < sum : s > sum; }, cnt = 0, pairs = [];
      var h = "<span></span>"; for (var c = 1; c <= 6; c++) h += "<span class=\"hd\">" + face(c) + "</span>";
      for (var r = 1; r <= 6; r++) {
        h += '<span class="hd">' + face(r) + "</span>";
        for (c = 1; c <= 6; c++) { var s = r + c, g = ok(s); if (g) { cnt++; if (op === "eq") pairs.push(r + "+" + c); } h += '<b class="' + (g ? "ok" : "") + '">' + s + "</b>"; }
      }
      grid.innerHTML = h;
      box.querySelector(".v").textContent = sum;
      var fin = !cnt || finite(cnt, 36);
      box.querySelector(".tw-res").innerHTML = "Подходящих клеток: <b>" + cnt + "</b>" + (pairs.length && pairs.length <= 6 ? " (" + pairs.join(", ") + ")" : "") + " из <b>36</b>.<br>P = " + frac(cnt, 36) + (fin ? " = <b>" + dec(cnt, 36) + "</b>" : " ≈ <b>" + RU(cnt / 36, 2) + "</b> <span class=\"tw-mute\">(округлили до сотых)</span>");
    };
    inp.addEventListener("input", function () { sum = +inp.value; paint(); });
    sel.addEventListener("change", function () { op = sel.value; paint(); });
    paint();
  };

  /* ---------- дробь → десятичная ---------- */
  W.frac = function (box) {
    box.innerHTML = '<div class="tw-fin"><input type="number" min="0" value="' + (box.dataset.a || 46) + '" aria-label="Числитель"><span>/</span><input type="number" min="1" value="' + (box.dataset.b || 50) + '" aria-label="Знаменатель"></div><ol class="tw-how"></ol>';
    var ins = box.querySelectorAll("input"), how = box.querySelector(".tw-how");
    var paint = function () {
      var a = Math.max(0, Math.round(+ins[0].value || 0)), b = Math.max(1, Math.round(+ins[1].value || 1)), st = [];
      if (a > b) { how.innerHTML = '<li class="bad">Числитель больше знаменателя — вероятность так не получится. Проверьте, не перепутали ли «нужные» и «все».</li>'; return; }
      var g = gcd(a, b) || 1, p = a / g, q = b / g;
      if (g > 1) st.push("Сокращаем на " + g + ": " + frac(a, b) + " = " + frac(p, q));
      var t = q, two = 0, five = 0; while (t % 2 === 0) { t /= 2; two++; } while (t % 5 === 0) { t /= 5; five++; }
      if (t === 1 && q > 1) {
        var k = Math.max(two, five), m = Math.pow(10, k) / q;
        if (m > 1) st.push("Умножаем верх и низ на " + m + ": " + frac(p * m, q * m));
        st.push("Записываем: <b>" + RU(p / q, k) + "</b>");
      } else if (q === 1) st.push("Ответ: <b>" + p + "</b>");
      else st.push("Знаменатель " + q + " не довести до 10, 100, 1000 — дробь бесконечная. В таких задачах ЕГЭ просят округлить: ≈ <b>" + RU(p / q, 2) + "</b> (до сотых).");
      how.innerHTML = st.map(function (x) { return "<li>" + x + "</li>"; }).join("");
    };
    ins.forEach(function (x) { x.addEventListener("input", paint); });
    paint();
  };

  var init = function (root) { root.querySelectorAll(".tw[data-w]").forEach(function (b) { if (W[b.dataset.w] && !b.dataset.on) { b.dataset.on = 1; W[b.dataset.w](b); } }); };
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
        if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([lock]).catch(function () {});
        else window.addEventListener("load", function () { if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([lock]); });
        if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
      } else if (x.st === 403 && msg) {
        msg.innerHTML = "Вы вошли, но Plus пока не подключён. Он открывается один раз и навсегда.";
      }
    }).catch(function () { if (msg) msg.textContent = "Не удалось связаться с сервером — обновите страницу."; });
})();
