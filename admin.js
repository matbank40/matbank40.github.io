/* matbank: админ-панель — графики, пользователи, Plus, приглашения, оплаты, выгрузка в CSV.
   Подключается только на странице /admin/. Все данные — из server/app.py (/api/admin/…). */
(function () {
  "use strict";
  var B = document.body, API = B.getAttribute("data-api"), ROOT = B.getAttribute("data-root") || "";
  var root = document.getElementById("adm"), sub = document.getElementById("admSub");
  if (!API || !root) return;

  /* ---------- общее ---------- */
  var token = function () { try { return localStorage.getItem("mb-token"); } catch (e) { return null; } };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var api = function (path, opt) {
    opt = opt || {};
    var h = { "Content-Type": "application/json" }, t = token();
    if (t) h.Authorization = "Bearer " + t;
    var ctl = window.AbortController && !opt.method ? new AbortController() : null, lim = ctl && setTimeout(function () { ctl.abort(); }, 20000);
    return fetch(API + path, { method: opt.method || "GET", headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, signal: ctl ? ctl.signal : undefined })
      .catch(function () { throw new Error("Сервер не ответил. Проверьте связь и повторите."); })
      .finally(function () { clearTimeout(lim); })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "Сервер недоступен"); e.status = r.status; throw e; } return j; }); });
  };
  var num = function (x) { return Math.round(x || 0).toLocaleString("ru-RU"); };
  var pct = function (a, b) { return b ? Math.round(100 * a / b) : 0; };
  var FOREVER = 4102444800, NOW = function () { return Date.now() / 1000; };
  var MON = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  var WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"], WDL = ["понедельник", "вторник", "среда", "четверг", "пятница", "суббота", "воскресенье"];
  var PRV = { yandex: "Яндекс", vk: "VK", email: "Почта", dev: "Тест" };
  var dShort = function (d) { var p = d.split("-"); return +p[2] + " " + MON[+p[1] - 1]; };
  var dt = function (t) { return t ? new Date(t * 1000).toLocaleString("ru-RU", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"; };
  var dDay = function (t) { return t ? new Date(t * 1000).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" }) : "—"; };
  var ago = function (t) {
    if (!t) return "никогда";
    var s = NOW() - t;
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + " мин назад";
    if (s < 86400) return Math.round(s / 3600) + " ч назад";
    if (s < 30 * 86400) return Math.round(s / 86400) + " дн. назад";
    return dDay(t);
  };
  var word = function (n, a, b, c) { n = Math.abs(n); var x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c; };
  var accCls = function (a) { return a >= 80 ? "hi" : a >= 50 ? "mid" : "lo"; };
  var plusState = function (u) {
    if (u.plus_until >= FOREVER) return { on: true, txt: "Навсегда", cls: "forever" };
    if (u.plus_until > NOW()) { var d = Math.ceil((u.plus_until - NOW()) / 86400); return { on: true, txt: "до " + dDay(u.plus_until), left: d + " " + word(d, "день", "дня", "дней"), cls: "on" }; }
    return { on: false, txt: "Нет", cls: "off" };
  };
  var ymd = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
  var fillDays = function (rows, n) {   // непрерывный ряд дней (дни без данных — нули)
    var m = {}; rows.forEach(function (r) { m[r.d] = r; });
    var out = [], t = new Date();
    for (var i = n - 1; i >= 0; i--) { var d = ymd(new Date(t.getTime() - i * 864e5)); out.push(m[d] || { d: d, n: 0, good: 0, users: 0, reg: 0 }); }
    return out;
  };

  /* ---------- графики (SVG) ---------- */
  var tip = document.createElement("div"); tip.className = "adm-tip"; tip.hidden = true; document.body.appendChild(tip);
  var tipAt = function (e, html) { tip.innerHTML = html; tip.hidden = false; var w = tip.offsetWidth, x = e.clientX + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; tip.style.left = x + "px"; tip.style.top = (e.clientY + 14) + "px"; };
  document.addEventListener("mousemove", function (e) {
    var el = e.target.closest && e.target.closest("[data-tip]");
    if (el) tipAt(e, el.getAttribute("data-tip")); else tip.hidden = true;
  });
  var nice = function (v) {   // верх шкалы: 4 деления по «круглому» шагу
    var st = Math.max(1, v / 4), p = Math.pow(10, Math.floor(Math.log10(st))), k = st / p;
    return 4 * (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p;
  };
  var showLab = function (i, n, step) { return i === n - 1 || (i % step === 0 && n - 1 - i >= step * 0.6); };
  /* столбики + линия: bars — значения столбиков, line — значения линии (своя шкала справа не нужна: подписи в подсказке) */
  var chart = function (o) {
    var W = o.w || 760, H = o.h || 230, L = 40, R = o.line ? 36 : 12, T = 14, Bm = 28, n = o.labels.length;
    var maxB = nice(Math.max.apply(null, o.bars.concat([1]))), maxL = o.line ? nice(Math.max.apply(null, o.line.concat([1]))) : 1;
    var cw = (W - L - R) / n, bw = Math.max(2, Math.min(26, cw * 0.62));
    var X = function (i) { return L + cw * i + cw / 2; }, Y = function (v) { return T + (H - T - Bm) * (1 - v / maxB); }, YL = function (v) { return T + (H - T - Bm) * (1 - v / maxL); };
    var s = '<svg class="adm-ch" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(o.title || "график") + '">';
    for (var g = 0; g <= 4; g++) {
      var v = maxB * g / 4, y = Y(v);
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="gl"/><text x="' + (L - 8) + '" y="' + (y + 4).toFixed(1) + '" class="ax" text-anchor="end">' + num(v) + "</text>";
      if (o.line) s += '<text x="' + (W - R + 8) + '" y="' + (y + 4).toFixed(1) + '" class="ax axl">' + num(maxL * g / 4) + "</text>";
    }
    var step = Math.ceil(n / 8);
    o.bars.forEach(function (v, i) {
      var x = X(i) - bw / 2, y = Y(v), hh = Math.max(v ? 2 : 0, H - Bm - y);
      s += '<rect x="' + x.toFixed(1) + '" y="' + (H - Bm - hh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="' + Math.min(4, bw / 3).toFixed(1) + '" class="' + (o.barCls ? o.barCls(i) : "b") + '"/>';
      if (showLab(i, n, step)) s += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 9) + '" class="ax" text-anchor="' + (i === n - 1 && n > 12 ? "end" : "middle") + '">' + esc(o.labels[i]) + "</text>";
    });
    if (o.line) {
      var pts = o.line.map(function (v, i) { return X(i).toFixed(1) + "," + YL(v).toFixed(1); });
      s += '<polyline points="' + pts.join(" ") + '" class="ln"/>';
      o.line.forEach(function (v, i) { if (n <= 40) s += '<circle cx="' + X(i).toFixed(1) + '" cy="' + YL(v).toFixed(1) + '" r="2.6" class="lp"/>'; });
    }
    o.bars.forEach(function (v, i) { s += '<rect x="' + (L + cw * i).toFixed(1) + '" y="' + T + '" width="' + cw.toFixed(1) + '" height="' + (H - T - Bm) + '" class="hit" data-tip="' + esc(o.tip(i)) + '"/>'; });
    return s + "</svg>";
  };
  var area = function (vals, labels, tipf) {
    var W = 760, H = 200, L = 40, R = 12, T = 14, Bm = 28, n = vals.length;
    var max = nice(Math.max.apply(null, vals.concat([1]))), min = 0;
    var X = function (i) { return L + (W - L - R) * (n === 1 ? .5 : i / (n - 1)); }, Y = function (v) { return T + (H - T - Bm) * (1 - (v - min) / (max - min)); };
    var s = '<svg class="adm-ch" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none">';
    for (var g = 0; g <= 4; g++) { var v = max * g / 4, y = Y(v); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="gl"/><text x="' + (L - 8) + '" y="' + (y + 4).toFixed(1) + '" class="ax" text-anchor="end">' + num(v) + "</text>"; }
    var pts = vals.map(function (v, i) { return X(i).toFixed(1) + "," + Y(v).toFixed(1); });
    s += '<polygon points="' + X(0).toFixed(1) + "," + (H - Bm) + " " + pts.join(" ") + " " + X(n - 1).toFixed(1) + "," + (H - Bm) + '" class="ar"/><polyline points="' + pts.join(" ") + '" class="ln2"/>';
    var step = Math.ceil(n / 8), cw = (W - L - R) / n;
    labels.forEach(function (l, i) { if (showLab(i, n, step)) s += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 9) + '" class="ax" text-anchor="' + (i === n - 1 ? "end" : i === 0 ? "start" : "middle") + '">' + esc(l) + "</text>"; });
    vals.forEach(function (v, i) { s += '<rect x="' + (X(i) - cw / 2).toFixed(1) + '" y="' + T + '" width="' + cw.toFixed(1) + '" height="' + (H - T - Bm) + '" class="hit" data-tip="' + esc(tipf(i)) + '"/>'; });
    return s + "</svg>";
  };
  var spark = function (vals) {
    if (!vals || vals.length < 2) return "";
    var W = 110, H = 32, max = Math.max.apply(null, vals.concat([1]));
    var pts = vals.map(function (v, i) { return (W * i / (vals.length - 1)).toFixed(1) + "," + (H - 3 - (H - 6) * v / max).toFixed(1); });
    return '<svg class="adm-spark" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none"><polyline points="' + pts.join(" ") + '"/></svg>';
  };
  var meter = function (a) { return '<span class="adm-meter ' + accCls(a) + '"><s style="width:' + a + '%"></s></span>'; };

  /* ---------- CSV ---------- */
  var csv = function (name, cols, rows, times, heads) {
    var tm = {}; (times || []).forEach(function (k) { tm[cols.indexOf(k)] = 1; });
    var cell = function (v, i) {
      if (v == null) v = "";
      if (tm[i] && v) v = v >= FOREVER ? "навсегда" : new Date(v * 1000).toLocaleString("ru-RU");
      v = String(v);
      return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    var text = "﻿" + (heads || cols).join(";") + "\n" + rows.map(function (r) { return r.map(cell).join(";"); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = "matbank-" + name + "-" + ymd(new Date()) + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  };
  var HEADS = {
    users: ["ID", "Имя", "Вход", "Почта", "Создан", "Был на сайте", "Ответов", "Верных", "Последний ответ", "Plus до", "Plus: откуда", "Пригласил (ID)", "Привёл друзей", "Засчитано"],
    attempts: ["ID", "Пользователь", "Экзамен", "Номер", "Задача", "Верно", "Ответ", "Источник", "Повтор", "Время"],
    days: ["День", "Ответов", "Верных", "Учеников", "Новых аккаунтов"],
    refs: ["ID нового", "Имя", "Когда", "Засчитан", "ID пригласившего", "Пригласил", "Ответов у нового"],
    payments: ["Платёж", "ID", "Имя", "Сумма, ₽", "Статус", "Создан", "Оплачен"],
    tasks: ["Экзамен", "Номер", "Задача", "Источник", "Ответов", "Верных", "Учеников"]
  };
  var exportWhat = function (what, btn) {
    if (btn) { btn.disabled = true; btn.textContent = "Готовлю…"; }
    return api("/api/admin/export?what=" + what).then(function (j) { csv(what, j.columns, j.rows, j.time, HEADS[what]); })
      .catch(function (e) { alert(e.message); })
      .then(function () { if (btn) { btn.disabled = false; btn.textContent = "Скачать CSV"; } });
  };

  /* ---------- каркас: вкладки ---------- */
  var TABS = [["over", "Обзор"], ["users", "Пользователи"], ["tasks", "Задания"], ["refs", "Приглашения"], ["plus", "Plus и оплаты"], ["export", "Выгрузка"]];
  var state = { tab: "over", period: 30 };
  try { state.tab = sessionStorage.getItem("adm-tab") || "over"; state.period = +sessionStorage.getItem("adm-period") || 30; } catch (e) {}
  if (location.hash.length > 1 && TABS.some(function (t) { return t[0] === location.hash.slice(1); })) state.tab = location.hash.slice(1);
  root.innerHTML = '<nav class="adm-tabs" id="admTabs">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '">' + t[1] + "</button>"; }).join("") + "</nav>" +
    TABS.map(function (t) { return '<div class="adm-pane" data-pane="' + t[0] + '" hidden></div>'; }).join("");
  var pane = function (k) { return root.querySelector('[data-pane="' + k + '"]'); };
  var loaded = {};
  var show = function (k) {
    state.tab = k;
    try { sessionStorage.setItem("adm-tab", k); } catch (e) {}
    history.replaceState(null, "", "#" + k);
    root.querySelectorAll("#admTabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === k); });
    root.querySelectorAll(".adm-pane").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== k; });
    if (!loaded[k]) { loaded[k] = 1; LOAD[k](); }
  };
  root.querySelector("#admTabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) show(b.getAttribute("data-tab")); });
  var wait = function (k) { pane(k).innerHTML = '<section class="card adm-card"><p class="wait">Загружаю…</p></section>'; };
  var fail = function (k, e) { pane(k).innerHTML = '<section class="card adm-card"><p class="bad">' + esc(e.message) + '</p><button type="button" class="btn ghost sm" data-retry>Повторить</button></section>';
    pane(k).querySelector("[data-retry]").onclick = function () { LOAD[k](); };
  };
  var card = function (title, body, extra, cls) {
    return '<section class="card adm-card' + (cls ? " " + cls : "") + '"><div class="adm-ch-h"><h2>' + title + "</h2>" + (extra || "") + "</div>" + body + "</section>";
  };

  /* ---------- Обзор ---------- */
  var LOAD = {};
  LOAD.over = function () {
    wait("over");
    api("/api/admin/stats?days=" + state.period).then(function (s) {
      sub.innerHTML = "Обновлено " + new Date(s.now * 1000).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) + " · время московское";
      var u = s.users, a = s.attempts, days = fillDays(s.days, s.period);
      var cum = [], acc0 = s.base; days.forEach(function (d) { acc0 += d.reg || 0; cum.push(acc0); });
      var dlt = a.prev_day ? Math.round(100 * (a.day - a.prev_day) / a.prev_day) : null;
      var kpi = [
        { v: num(u.total), l: "аккаунтов", s: "+" + num(u.new_week) + " за неделю", sp: cum },
        { v: num(u.day), l: "заходили сегодня", s: num(u.week) + " за неделю · " + num(u.month) + " за месяц", sp: days.map(function (d) { return d.users; }) },
        { v: num(a.day), l: "ответов за сутки", s: dlt == null ? "вчера ответов не было" : (dlt >= 0 ? "▲ " : "▼ ") + Math.abs(dlt) + "% к вчера", up: dlt == null ? null : dlt >= 0, sp: days.map(function (d) { return d.n; }) },
        { v: pct(a.good, a.total) + "%", l: "верных ответов", s: num(a.total) + " ответов всего", sp: days.map(function (d) { return d.n ? pct(d.good, d.n) : 0; }) },
        { v: num(u.plus), l: "с Plus сейчас", s: num(u.plus_forever) + " навсегда", plus: true },
        { v: num(s.pay.sum) + " ₽", l: "выручка", s: num(s.pay.count) + " " + word(s.pay.count, "оплата", "оплаты", "оплат") + (s.pay.pending ? " · ждут " + s.pay.pending : "") }
      ];
      var periodSw = '<div class="adm-seg" id="admPeriod">' + [7, 30, 90, 365].map(function (p) { return '<button type="button" data-p="' + p + '"' + (p === s.period ? ' class="on"' : "") + ">" + (p === 365 ? "год" : p + " дн.") + "</button>"; }).join("") + "</div>";
      var html = '<div class="adm-bar"><span>Период для графиков</span>' + periodSw + "</div>";
      html += '<section class="adm-kpi">' + kpi.map(function (k) {
        return '<div class="card adm-k' + (k.plus ? " plus" : "") + '"><b>' + k.v + "</b><span>" + k.l + "</span><small" + (k.up === true ? ' class="up"' : k.up === false ? ' class="down"' : "") + ">" + k.s + "</small>" + spark(k.sp) + "</div>";
      }).join("") + "</section>";
      var lab = days.map(function (d) { return dShort(d.d); });
      html += card("Ответы по дням", '<div class="adm-legend"><span><i class="lg-b"></i>ответов</span><span><i class="lg-l"></i>учеников</span></div>' +
        chart({ labels: lab, bars: days.map(function (d) { return d.n; }), line: days.map(function (d) { return d.users; }), title: "Ответы по дням",
          tip: function (i) { var d = days[i]; return "<b>" + dShort(d.d) + "</b><br>ответов: " + num(d.n) + (d.n ? " · верно " + pct(d.good, d.n) + "%" : "") + "<br>учеников: " + d.users + "<br>новых аккаунтов: " + (d.reg || 0); } }));
      html += '<div class="adm-two">' + card("Рост аккаунтов", area(cum, lab, function (i) { return "<b>" + dShort(days[i].d) + "</b><br>всего: " + num(cum[i]) + "<br>новых за день: " + (days[i].reg || 0); }),
        '<span class="adm-note">всего ' + num(u.total) + "</span>");
      var prov = Object.keys(u.by_provider).sort(function (x, y) { return u.by_provider[y] - u.by_provider[x]; });
      html += card("Как входят", '<div class="adm-stack">' + prov.map(function (k, i) { return '<s class="c' + i + '" style="flex:' + u.by_provider[k] + '" data-tip="' + esc(PRV[k] || k) + ": " + u.by_provider[k] + '"></s>'; }).join("") + "</div>" +
        '<ul class="adm-list">' + prov.map(function (k, i) { return '<li><i class="dot c' + i + '"></i>' + esc(PRV[k] || k) + "<b>" + num(u.by_provider[k]) + "</b><em>" + pct(u.by_provider[k], u.total) + "%</em></li>"; }).join("") +
        '<li><i class="dot c9"></i>Пришли по приглашению<b>' + num(u.ref) + "</b><em>" + pct(u.ref, u.total) + "%</em></li></ul>") + "</div>";
      // тепловая карта: день недели × час
      var mx = 1, tot = 0, best = [0, 0];
      s.heat.forEach(function (r, w) { r.forEach(function (v, h) { tot += v; if (v > mx) { mx = v; best = [w, h]; } }); });
      var hm = '<div class="adm-heat"><span></span>' + Array.apply(null, Array(24)).map(function (_, h) { return "<em>" + (h % 3 ? "" : h) + "</em>"; }).join("") +
        s.heat.map(function (r, w) {
          return "<span>" + WD[w] + "</span>" + r.map(function (v, h) {
            var k = v ? 0.12 + 0.88 * v / mx : 0;
            return '<i style="--k:' + k.toFixed(2) + '" data-tip="' + WDL[w] + ", " + h + ":00–" + (h + 1) + ":00<br>ответов: " + v + '"></i>';
          }).join("");
        }).join("") + "</div>";
      var hrs = s.hours, hb = hrs.indexOf(Math.max.apply(null, hrs));
      var peakTxt = tot ? "Больше всего решают в " + ["понедельник", "вторник", "среду", "четверг", "пятницу", "субботу", "воскресенье"][best[0]] + " с " + best[1] + ":00 до " + (best[1] + 1) + ":00. " +
        "По всем дням самый активный час — " + hb + ":00–" + (hb + 1) + ":00 (" + pct(hrs[hb], tot) + "% ответов)." : "Пока нет ответов за этот период.";
      html += card("Когда решают", '<p class="adm-lead">' + peakTxt + "</p>" + hm +
        '<div class="adm-heat-l"><span>меньше</span><i style="--k:.15"></i><i style="--k:.4"></i><i style="--k:.7"></i><i style="--k:1"></i><span>больше</span></div>');
      pane("over").innerHTML = html;
      pane("over").querySelector("#admPeriod").onclick = function (e) {
        var b = e.target.closest("[data-p]"); if (!b) return;
        state.period = +b.getAttribute("data-p"); try { sessionStorage.setItem("adm-period", state.period); } catch (er) {}
        loaded.tasks = 0; statsCache = null; LOAD.over();
      };
      statsCache = s;
      getUsers().catch(function () {});
    }).catch(function (e) {
      if (e.status === 403) { sub.innerHTML = "Этот аккаунт не администратор. Добавьте его ID в <code>ADMIN_IDS</code> в файле <code>.env</code> на сервере и перезапустите сервис."; root.hidden = true; return; }
      fail("over", e);
    });
  };
  var statsCache = null;

  /* ---------- Пользователи ---------- */
  var U = { all: [], q: "", plus: "all", prov: "all", act: "all", sort: "seen_at", dir: -1, page: 0 };
  var PER = 50;
  // список загружаем заранее, сразу после «Обзора»: вкладка открывается без ожидания
  var usersReq = null;
  var getUsers = function () {
    if (!usersReq) usersReq = api("/api/admin/users").catch(function (e) { usersReq = null; throw e; });
    return usersReq;
  };
  LOAD.users = function () {
    wait("users");
    getUsers().then(function (j) { U.all = j.users; drawUsers(true); }).catch(function (e) { fail("users", e); });
  };
  var filtered = function () {
    var q = U.q.toLowerCase(), t = NOW();
    var l = U.all.filter(function (x) {
      if (q && !(String(x.id) === q || (x.name || "").toLowerCase().indexOf(q) >= 0 || (x.email || "").toLowerCase().indexOf(q) >= 0)) return false;
      var on = x.plus_until > t;
      if (U.plus === "on" && !on) return false;
      if (U.plus === "off" && on) return false;
      if (U.plus === "forever" && x.plus_until < FOREVER) return false;
      if (U.prov !== "all" && x.provider !== U.prov) return false;
      var seen = t - x.seen_at;
      if (U.act === "day" && seen > 86400) return false;
      if (U.act === "week" && seen > 7 * 86400) return false;
      if (U.act === "month" && seen > 30 * 86400) return false;
      if (U.act === "gone" && seen <= 30 * 86400) return false;
      if (U.act === "never" && x.attempts) return false;
      return true;
    });
    var k = U.sort, d = U.dir;
    l.sort(function (a, b) {
      var va = k === "acc" ? (a.attempts ? a.good / a.attempts : -1) : a[k], vb = k === "acc" ? (b.attempts ? b.good / b.attempts : -1) : b[k];
      if (typeof va === "string") return d * va.localeCompare(vb || "", "ru");
      return d * ((va || 0) - (vb || 0)) || b.id - a.id;
    });
    return l;
  };
  var seg = function (name, cur, opts) {
    return '<div class="adm-seg" data-f="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (o[0] === cur ? ' class="on"' : "") + ">" + o[1] + "</button>"; }).join("") + "</div>";
  };
  var drawUsers = function (full) {
    var p = pane("users");
    if (full) {
      var provs = {}; U.all.forEach(function (x) { provs[x.provider] = 1; });
      p.innerHTML = '<section class="card adm-card adm-uq">' +
        '<div class="adm-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="uQ" type="search" placeholder="Имя, почта или ID" autocomplete="off" value="' + esc(U.q) + '"></div>' +
        '<div class="adm-filters"><label>Plus</label>' + seg("plus", U.plus, [["all", "Все"], ["on", "Активен"], ["forever", "Навсегда"], ["off", "Нет"]]) +
        "<label>Вход</label>" + seg("prov", U.prov, [["all", "Все"]].concat(Object.keys(provs).map(function (k) { return [k, PRV[k] || k]; }))) +
        "<label>Был на сайте</label>" + seg("act", U.act, [["all", "Когда угодно"], ["day", "Сегодня"], ["week", "За неделю"], ["month", "За месяц"], ["gone", "Давно"], ["never", "Не решал"]]) + "</div>" +
        '<div id="uList"></div></section>';
      var inp = p.querySelector("#uQ"), tm = 0;
      inp.addEventListener("input", function () { clearTimeout(tm); tm = setTimeout(function () { U.q = inp.value.trim(); U.page = 0; drawUsers(); }, 150); });
      p.querySelectorAll(".adm-filters .adm-seg").forEach(function (sg) {
        sg.onclick = function (e) {
          var b = e.target.closest("[data-v]"); if (!b) return;
          U[sg.getAttribute("data-f")] = b.getAttribute("data-v"); U.page = 0;
          sg.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
          drawUsers();
        };
      });
    }
    var l = filtered(), pages = Math.max(1, Math.ceil(l.length / PER));
    if (U.page >= pages) U.page = pages - 1;
    var cols = [["id", "ID"], ["name", "Имя"], ["provider", "Вход"], ["created_at", "Создан"], ["seen_at", "Был"], ["attempts", "Ответов", 1], ["acc", "Точность", 1], ["counted", "Привёл", 1], ["plus_until", "Plus"]];
    var th = cols.map(function (c) {
      return '<th class="' + (c[2] ? "nr " : "") + (U.sort === c[0] ? "on" : "") + '"><button type="button" data-sort="' + c[0] + '">' + c[1] + (U.sort === c[0] ? (U.dir > 0 ? " ↑" : " ↓") : "") + "</button></th>";
    }).join("");
    var rows = l.slice(U.page * PER, U.page * PER + PER).map(function (x) {
      var ps = plusState(x), ac = x.attempts ? pct(x.good, x.attempts) : null;
      return '<tr data-user="' + x.id + '"><td class="mono">' + x.id + (x.admin ? ' <span class="adm-tag">админ</span>' : "") + '</td><td><b class="un">' + esc(x.name || "—") + "</b>" +
        (x.email ? '<small class="sub">' + esc(x.email) + "</small>" : "") + "</td><td>" + esc(PRV[x.provider] || x.provider) + "</td><td>" + dDay(x.created_at) + '</td><td title="' + esc(dt(x.seen_at)) + '">' + ago(x.seen_at) + '</td><td class="nr">' + num(x.attempts) +
        '</td><td class="nr">' + (ac == null ? '<span class="mute">—</span>' : '<span class="acc ' + accCls(ac) + '">' + ac + "%</span>") + '</td><td class="nr">' + (x.invited ? x.counted + '<small class="mute"> / ' + x.invited + "</small>" : '<span class="mute">—</span>') +
        '</td><td><span class="adm-pl ' + ps.cls + '">' + (ps.on ? '<svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9"/><path d="M13.6 7.5h4.8v6.1h6.1v4.8h-6.1v6.1h-4.8v-6.1H7.5v-4.8h6.1z"/></svg>' : "") + ps.txt + "</span></td></tr>";
    }).join("");
    var box = pane("users").querySelector("#uList");
    box.innerHTML = '<div class="adm-tl"><span>Найдено <b>' + num(l.length) + "</b> из " + num(U.all.length) + '</span><button type="button" class="btn ghost sm" id="uCsv">Выгрузить найденных в CSV</button></div>' +
      '<div class="adm-tw"><table class="adm-t adm-users"><thead><tr>' + th + "</tr></thead><tbody>" + (rows || '<tr><td colspan="9" class="mute adm-empty">Никого не нашлось — измените фильтры.</td></tr>') + "</tbody></table></div>" +
      (pages > 1 ? '<div class="adm-pg"><button type="button" class="btn ghost sm" data-pg="-1"' + (U.page ? "" : " disabled") + '>← Назад</button><span>' + (U.page + 1) + " из " + pages +
        '</span><button type="button" class="btn ghost sm" data-pg="1"' + (U.page < pages - 1 ? "" : " disabled") + ">Дальше →</button></div>" : "");
    box.onclick = function (e) {
      var s = e.target.closest("[data-sort]");
      if (s) { var k = s.getAttribute("data-sort"); if (U.sort === k) U.dir = -U.dir; else { U.sort = k; U.dir = k === "name" || k === "provider" ? 1 : -1; } drawUsers(); return; }
      var pg = e.target.closest("[data-pg]");
      if (pg) { U.page += +pg.getAttribute("data-pg"); drawUsers(); box.scrollIntoView({ block: "start" }); return; }
      if (e.target.closest("#uCsv")) {
        var c = ["id", "name", "provider", "email", "created_at", "seen_at", "attempts", "good", "last_at", "plus_until", "plus_src", "ref_by", "invited", "counted"];
        csv("polzovateli", c, l.map(function (x) { return c.map(function (k) { return x[k]; }); }), ["created_at", "seen_at", "last_at", "plus_until"], HEADS.users);
        return;
      }
      var tr = e.target.closest("[data-user]"); if (tr) openUser(+tr.getAttribute("data-user"));
    };
  };

  /* ---------- карточка пользователя (панель справа) ---------- */
  var drawer = document.createElement("div"); drawer.className = "adm-dr"; drawer.hidden = true;
  drawer.innerHTML = '<div class="adm-dr-bg" data-close></div><aside class="adm-dr-p" role="dialog" aria-modal="true" aria-label="Пользователь"><button type="button" class="adm-x" data-close aria-label="Закрыть">×</button><div id="drBody"></div></aside>';
  document.body.appendChild(drawer);
  var closeDr = function () { drawer.hidden = true; document.documentElement.classList.remove("adm-lock"); };
  drawer.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeDr(); var o = e.target.closest("[data-open-user]"); if (o) openUser(+o.getAttribute("data-open-user")); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !drawer.hidden) closeDr(); });
  var openUser = function (id) {
    drawer.hidden = false; document.documentElement.classList.add("adm-lock");
    var b = drawer.querySelector("#drBody"); b.innerHTML = '<p class="wait">Загружаю…</p>';
    api("/api/admin/user?id=" + id).then(function (d) { drawUser(d); }).catch(function (e) { b.innerHTML = '<p class="bad">' + esc(e.message) + "</p>"; });
  };
  var drawUser = function (d) {
    var u = d.user, ps = plusState(u), b = drawer.querySelector("#drBody");
    var ac = u.attempts ? pct(u.good, u.attempts) : 0;
    var days = fillDays(d.days.map(function (x) { return { d: x.d, n: x.n, good: x.good }; }), 30);
    var html = '<div class="ud-h"><span class="ud-ava">' + esc((u.name || "?").charAt(0).toUpperCase()) + '</span><div><h2>' + esc(u.name || "Без имени") + "</h2><p>ID " + u.id + " · " + esc(PRV[u.provider] || u.provider) +
      (u.email ? " · " + esc(u.email) : "") + "</p></div></div>" +
      '<dl class="ud-meta"><div><dt>Создан</dt><dd>' + dt(u.created_at) + "</dd></div><div><dt>Был на сайте</dt><dd>" + ago(u.seen_at) + "</dd></div><div><dt>Последний ответ</dt><dd>" + (u.last_at ? ago(u.last_at) : "—") + "</dd></div>" +
      (d.ref_by ? '<div><dt>Пригласил его</dt><dd><button type="button" class="au-link" data-open-user="' + d.ref_by.id + '">' + esc(d.ref_by.name) + " · ID " + d.ref_by.id + "</button></dd></div>" : "") + "</dl>";
    // Plus
    html += '<section class="ud-sec ud-plus ' + ps.cls + '"><div class="ud-plus-h"><div><span class="adm-pl ' + ps.cls + '">' + "matbank Plus" + "</span>" +
      "<b>" + (ps.cls === "forever" ? "Навсегда" : ps.on ? "до " + dDay(u.plus_until) : "Не активен") + "</b>" + (ps.left ? "<small>осталось " + ps.left + "</small>" : "") + (u.plus_src ? "<small>откуда: " + esc(u.plus_src) + "</small>" : "") + "</div></div>" +
      '<div class="ud-act"><span class="ud-l">Добавить</span><div class="ud-chips">' + [7, 30, 90, 365].map(function (n) { return '<button type="button" data-pd="' + n + '">+' + n + " дн.</button>"; }).join("") + "</div>" +
      '<form class="ud-row" id="drDays"><input name="n" type="number" min="1" max="3650" value="14" aria-label="Сколько дней"><button class="btn ghost sm" type="submit" name="add" value="1">Добавить дни</button><button class="btn ghost sm" type="submit" name="sub" value="1"' + (ps.cls === "forever" ? " disabled" : "") + ">Убрать дни</button></form>" +
      '<form class="ud-row" id="drUntil"><input name="d" type="date" aria-label="До какой даты"><button class="btn ghost sm" type="submit">Plus до этой даты</button></form>' +
      '<div class="ud-row"><button type="button" class="btn plus sm" data-pf="1"' + (ps.cls === "forever" ? " disabled" : "") + '>Выдать навсегда</button>' + (ps.on ? '<button type="button" class="btn ghost sm danger" data-prm="1">Снять Plus</button>' : "") + "</div>" +
      '<p class="ud-msg" id="drMsg"></p></div>' +
      (d.plus_log.length ? '<details class="ud-log"><summary>История Plus · ' + d.plus_log.length + "</summary><ul>" + d.plus_log.map(function (x) {
        return "<li><span>" + dt(x.at) + "</span>" + (x.until >= FOREVER ? "навсегда" : x.until ? "до " + dDay(x.until) : "снят") + (x.note ? " — " + esc(x.note) : "") + (x.by_user ? ' <em>админ ' + x.by_user + "</em>" : "") + "</li>";
      }).join("") + "</ul></details>" : "") + "</section>";
    // статистика
    html += '<section class="ud-sec"><h3>Решения</h3><div class="ud-k"><div><b>' + num(u.attempts) + "</b><span>ответов</span></div><div><b>" + (u.attempts ? ac + "%" : "—") + "</b><span>верных</span></div><div><b>" + num(d.marks) + "</b><span>отмечено трудными</span></div></div>" +
      (u.attempts ? chart({ w: 480, h: 170, labels: days.map(function (x) { return dShort(x.d); }), bars: days.map(function (x) { return x.n; }), tip: function (i) { var x = days[i]; return "<b>" + dShort(x.d) + "</b><br>ответов: " + x.n + (x.n ? " · верно " + pct(x.good, x.n) + "%" : ""); } }) : '<p class="mute">Ещё ничего не решал.</p>') +
      (d.per.length ? '<div class="ud-per">' + d.per.map(function (x) { var a = pct(x.good, x.n); return "<div><span>" + (x.exam === "oge" ? "ОГЭ " : "№ ") + x.no + "</span>" + meter(a) + '<b class="acc ' + accCls(a) + '">' + a + "%</b><small>" + x.n + "</small></div>"; }).join("") + "</div>" : "") + "</section>";
    // приглашения
    html += '<section class="ud-sec"><h3>Приглашения</h3><div class="ud-k"><div><b>' + num(d.visits) + "</b><span>переходов по ссылке</span></div><div><b>" + d.invited.length + "</b><span>пришли</span></div><div><b>" + num(u.counted) + "</b><span>засчитано</span></div></div>" +
      (d.invited.length ? '<ul class="ud-inv">' + d.invited.map(function (x) {
        return '<li><button type="button" class="au-link" data-open-user="' + x.id + '">' + esc(x.name || "—") + '</button><span>' + dDay(x.ref_at) + "</span><span>" + num(x.attempts) + " отв.</span><em class=\"" + (x.ref_paid ? "ok" : "no") + "\">" + (x.ref_paid ? "засчитан" : "сверх лимита") + "</em></li>";
      }).join("") + "</ul>" : '<p class="mute">Никого не приглашал.</p>') + "</section>";
    if (d.payments.length) html += '<section class="ud-sec"><h3>Оплаты</h3><ul class="ud-inv">' + d.payments.map(function (x) { return "<li><span>" + dt(x.created_at) + "</span><b>" + num(x.amount) + ' ₽</b><em class="' + (x.status === "succeeded" ? "ok" : "no") + '">' + payStatus(x.status) + "</em></li>"; }).join("") + "</ul></section>";
    b.innerHTML = html;
    var msg = b.querySelector("#drMsg");
    var send = function (body, q) {
      if (q && !confirm(q)) return;
      msg.textContent = "Сохраняю…";
      api("/api/admin/plus", { method: "POST", body: Object.assign({ user_id: u.id, note: "вручную" }, body) }).then(function (j) {
        U.all.forEach(function (x) { if (x.id === u.id) x.plus_until = j.plus_until; });
        if (loaded.users) drawUsers();
        openUser(u.id);
      }).catch(function (e) { msg.textContent = e.message; });
    };
    b.querySelectorAll("[data-pd]").forEach(function (x) { x.onclick = function () { send({ days: +x.getAttribute("data-pd"), delta: true }); }; });
    b.querySelector("#drDays").addEventListener("submit", function (e) {
      e.preventDefault(); var n = Math.abs(+e.target.n.value || 0); if (!n) return;
      var sub = e.submitter && e.submitter.name === "sub";
      send({ days: sub ? -n : n, delta: true }, sub ? "Убрать " + n + " " + word(n, "день", "дня", "дней") + " Plus у «" + u.name + "»?" : null);
    });
    b.querySelector("#drUntil").addEventListener("submit", function (e) {
      e.preventDefault(); var v = e.target.d.value; if (!v) return;
      var t = Math.floor(new Date(v + "T23:59:59").getTime() / 1000);
      if (t <= NOW()) { msg.textContent = "Дата должна быть в будущем."; return; }
      send({ until: t });
    });
    var pf = b.querySelector("[data-pf]"); if (pf) pf.onclick = function () { send({ forever: true }, "Выдать Plus навсегда «" + u.name + "»?"); };
    var rm = b.querySelector("[data-prm]"); if (rm) rm.onclick = function () { send({ remove: true }, "Снять Plus у «" + u.name + "»?"); };
  };
  var payStatus = function (s) { return { succeeded: "оплачен", pending: "ожидает", canceled: "отменён", waiting_for_capture: "ждёт подтверждения" }[s] || s; };

  /* ---------- Задания ---------- */
  var T = { exam: "ege", sort: "no", f: "all", shown: 10 };
  LOAD.tasks = function () {
    wait("tasks");
    (statsCache ? Promise.resolve(statsCache) : api("/api/admin/stats?days=" + state.period)).then(function (s) { statsCache = s; drawTasks(s); }).catch(function (e) { fail("tasks", e); });
  };
  var taskCache = {};
  var taskData = function (exam, no) {
    var k = exam + no;
    if (!taskCache[k]) taskCache[k] = fetch(ROOT + (exam === "oge" ? "oge/" : "") + "data/" + no + ".json").then(function (r) { return r.json(); }).catch(function () { return []; })
      .then(function (l) { var m = {}; l.forEach(function (t) { m[t.id] = t; }); return m; });
    return taskCache[k];
  };
  var drawTasks = function (s) {
    var exams = {}; s.per.forEach(function (p) { exams[p.exam] = 1; });
    if (!exams[T.exam]) T.exam = Object.keys(exams)[0] || "ege";
    var per = s.per.filter(function (p) { return p.exam === T.exam; });
    var l = per.slice().sort(function (a, b) { return T.sort === "acc" ? pct(a.good, a.n) - pct(b.good, b.n) : T.sort === "n" ? b.n - a.n : a.no - b.no; });
    var maxN = Math.max.apply(null, per.map(function (p) { return p.n; }).concat([1]));
    var html = Object.keys(exams).length > 1 ? '<div class="adm-bar"><span>Экзамен</span>' + seg("exam", T.exam, Object.keys(exams).map(function (k) { return [k, k === "oge" ? "ОГЭ" : "ЕГЭ"]; })) + "</div>" : "";
    html += card("Точность по номерам", '<div class="adm-nums">' + (l.length ? l.map(function (p) {
      var a = pct(p.good, p.n);
      return '<div class="an" data-tip="№ ' + p.no + "<br>ответов: " + num(p.n) + "<br>учеников: " + p.users + "<br>верно: " + a + '%"><span class="an-no">№ ' + p.no + "</span>" + meter(a) +
        '<b class="acc ' + accCls(a) + '">' + a + '%</b><span class="an-n"><s style="width:' + Math.round(100 * p.n / maxN) + '%"></s></span><small>' + num(p.n) + " отв. · " + p.users + " уч.</small></div>";
    }).join("") : '<p class="mute">Пока нет ответов.</p>') + "</div>",
      seg("tsort", T.sort, [["no", "По номеру"], ["acc", "Сначала трудные"], ["n", "Популярные"]]));
    var hard = s.hard.filter(function (t) { return t.exam === T.exam; }), nos = {};
    hard.forEach(function (t) { nos[t.no] = (nos[t.no] || 0) + 1; });
    var hl = hard.filter(function (t) { return T.f === "all" || String(t.no) === T.f; });
    html += card("Самые трудные задачи", '<p class="adm-lead">Задачи, на которые ответили хотя бы 4 раза, — от самой низкой доли верных ответов. Нажмите, чтобы открыть задачу на сайте.</p>' +
      (Object.keys(nos).length > 1 ? '<div class="mist-chips" id="hardF"><button type="button" data-hf="all"' + (T.f === "all" ? ' class="on"' : "") + ">Все <i>" + hard.length + "</i></button>" +
        Object.keys(nos).sort(function (a, b) { return a - b; }).map(function (n) { return '<button type="button" data-hf="' + n + '"' + (T.f === n ? ' class="on"' : "") + ">№ " + n + " <i>" + nos[n] + "</i></button>"; }).join("") + "</div>" : "") +
      '<div class="adm-hard" id="hardL">' + (hl.length ? "" : '<p class="mute">Пока мало данных: нужны задачи хотя бы с 4 ответами.</p>') + "</div>" +
      (hl.length > T.shown ? '<button type="button" class="btn ghost mist-more" id="hardMore">Показать ещё <span>' + (hl.length - T.shown) + "</span></button>" : ""));
    pane("tasks").innerHTML = html;
    var p = pane("tasks");
    p.querySelectorAll(".adm-seg").forEach(function (sg) {
      sg.onclick = function (e) {
        var b = e.target.closest("[data-v]"); if (!b) return;
        if (sg.getAttribute("data-f") === "exam") { T.exam = b.getAttribute("data-v"); T.f = "all"; T.shown = 10; }
        else T.sort = b.getAttribute("data-v");
        drawTasks(s);
      };
    });
    var hf = p.querySelector("#hardF"); if (hf) hf.onclick = function (e) { var b = e.target.closest("[data-hf]"); if (b) { T.f = b.getAttribute("data-hf"); T.shown = 10; drawTasks(s); } };
    var hm = p.querySelector("#hardMore"); if (hm) hm.onclick = function () { T.shown += 10; drawTasks(s); };
    var box = p.querySelector("#hardL"), part = hl.slice(0, T.shown);
    if (!part.length) return;
    function archiveLink(t) {
      var m = /^v(54[34]|95[1-7])-(20|1[0-9]|[1-9])$/.exec(t.task_id);
      if (!m || t.exam === "oge") return null;
      var l = m[1][0] === "5";
      if (!l && m[2] === "20") return null;
      return { href: ROOT + (l ? "larin/" : "egkr/") + "#t" + t.task_id, no: m[2],
        label: (l ? "Ларин" : "ЕГКР") + " · Вариант " + m[1] + " · Задание " + m[2] };
    }
    var need = {}; part.forEach(function (t) { if (!archiveLink(t)) need[t.no] = 1; });
    Promise.all(Object.keys(need).map(function (no) { return taskData(T.exam, no).then(function (m) { return [no, m]; }); })).then(function (res) {
      var data = {}; res.forEach(function (x) { data[x[0]] = x[1]; });
      box.innerHTML = part.map(function (t, i) {
        var own = t.src && t.src !== "fipi", a = pct(t.good, t.n);
        var href = ROOT + (t.exam === "oge" ? "oge/" : "") + "zadanie-" + t.no + "/" + (own ? "analogi/" : "") + "#t" + t.task_id;
        var dd = (data[t.no] || {})[t.task_id], tmp = document.createElement("div"); tmp.innerHTML = dd ? dd.html : "";
        tmp.querySelectorAll(".qf, img, script, style, table.data").forEach(function (x) { x.remove(); });
        var snip = tmp.textContent.trim() ? tmp.innerHTML : esc((own ? "Аналог matbank" : "Задача банка ФИПИ") + " · " + t.task_id);
        var archive = archiveLink(t);
        if (archive) { href = archive.href; snip = archive.label; }
        return '<a class="ah" href="' + esc(href) + '" target="_blank" rel="noopener"><span class="ah-r">' + (i + 1) + '</span><span class="ah-no">№ ' + (archive ? archive.no : t.no) + '</span><span class="ah-t tex">' + snip + "</span>" +
          '<span class="ah-s"><b class="acc ' + accCls(a) + '">' + a + "%</b>" + meter(a) + "<small>" + t.good + " из " + t.n + " верно · " + t.users + " " + word(t.users, "ученик", "ученика", "учеников") + "</small></span></a>";
      }).join("");
      if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([box]).catch(function () {});
    });
  };

  /* ---------- Приглашения ---------- */
  LOAD.refs = function () {
    wait("refs");
    api("/api/admin/refs").then(drawRefs).catch(function (e) { fail("refs", e); });
  };
  var drawRefs = function (r) {
    var days = fillDays(r.days, 90), goal = r.rules.goal;
    var k = [[num(r.with_link), "взяли свою ссылку"], [num(r.visits), "переходов по ссылкам"], [num(r.invited), "пришли по приглашению"], [num(r.counted), "засчитано"],
      [num(r.reached), "получили Plus навсегда за " + goal + " друзей"], [r.visits ? pct(r.invited, r.visits) + "%" : "—", "переходов стали аккаунтами"]];
    var html = '<section class="adm-kpi">' + k.map(function (x) { return '<div class="card adm-k"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</section>";
    html += card("Новые по приглашению, 90 дней", chart({ h: 190, labels: days.map(function (d) { return dShort(d.d); }), bars: days.map(function (d) { return d.n; }), barCls: function () { return "b plus"; },
      tip: function (i) { return "<b>" + dShort(days[i].d) + "</b><br>пришли: " + days[i].n; } }));
    html += card("Кто приглашает", r.top.length ? '<div class="adm-tw"><table class="adm-t"><thead><tr><th>Пригласивший</th><th class="nr">Переходов</th><th class="nr">Пришли</th><th class="nr">Засчитано</th><th>До Plus навсегда</th><th>Последний</th></tr></thead><tbody>' +
      r.top.map(function (x) {
        var steps = ""; for (var i = 0; i < goal; i++) steps += "<i" + (i < x.counted ? ' class="on"' : "") + "></i>";
        return '<tr data-user="' + x.id + '"><td><b class="un">' + esc(x.name || "—") + '</b><small class="sub">ID ' + x.id + '</small></td><td class="nr">' + num(x.visits) + '</td><td class="nr">' + x.invited + '</td><td class="nr"><b>' + x.counted + "</b></td><td>" +
          (x.plus_until >= FOREVER && x.counted >= goal ? '<span class="adm-pl forever">навсегда</span>' : '<span class="adm-steps">' + steps + "</span> " + Math.min(x.counted, goal) + " из " + goal) + "</td><td>" + ago(x.last_at) + "</td></tr>";
      }).join("") + "</tbody></table></div>" : '<p class="mute">Пока никто никого не пригласил.</p>');
    html += card("Все приглашения", r.recent.length ? '<div class="adm-tw"><table class="adm-t"><thead><tr><th>Кто пригласил</th><th></th><th>Кто пришёл</th><th>Когда</th><th class="nr">Ответов у нового</th><th>Статус</th></tr></thead><tbody id="refRows"></tbody></table></div>' +
      '<button type="button" class="btn ghost mist-more" id="refMore"></button>' : '<p class="mute">Пока пусто.</p>',
      r.recent.length ? '<button type="button" class="btn ghost sm" id="refCsv">CSV</button>' : "");
    pane("refs").innerHTML = html;
    var p = pane("refs");
    var shown = Math.min(20, r.recent.length), step = 30;
    var paint = function () {
      var rows = p.querySelector("#refRows"); if (!rows) return;
      rows.innerHTML = r.recent.slice(0, shown).map(function (x) {
        return '<tr><td><button type="button" class="au-link" data-u="' + x.by_id + '">' + esc(x.by_name || "—") + '</button></td><td class="mute">→</td><td><button type="button" class="au-link" data-u="' + x.id + '">' + esc(x.name || "—") + "</button></td><td>" + dt(x.ref_at) +
          '</td><td class="nr">' + num(x.attempts) + '</td><td><span class="adm-st ' + (x.ref_paid ? "ok" : "no") + '">' + (x.ref_paid ? "засчитан" : "сверх лимита дня") + "</span></td></tr>";
      }).join("");
      var m = p.querySelector("#refMore"), left = r.recent.length - shown;
      if (left <= 0) { m.remove(); return; }
      m.innerHTML = "Показать ещё <span>" + Math.min(step, left) + "</span>";
    };
    paint();
    p.onclick = function (e) {
      var u = e.target.closest("[data-u]"); if (u) { openUser(+u.getAttribute("data-u")); return; }
      var tr = e.target.closest("tr[data-user]"); if (tr) { openUser(+tr.getAttribute("data-user")); return; }
      if (e.target.closest("#refMore")) { shown = Math.min(shown + step, r.recent.length); paint(); }
      if (e.target.closest("#refCsv")) exportWhat("refs");
    };
  };

  /* ---------- Plus и оплаты ---------- */
  LOAD.plus = function () {
    wait("plus");
    Promise.all([api("/api/admin/payments"), U.all.length ? Promise.resolve({ users: U.all }) : getUsers()]).then(function (r) {
      if (!U.all.length) U.all = r[1].users;
      drawPlus(r[0].payments, U.all);
    }).catch(function (e) { fail("plus", e); });
  };
  var drawPlus = function (pays, users) {
    var t = NOW(), act = users.filter(function (u) { return u.plus_until > t; });
    var src = { "оплата": 0, "приглашение": 0, "вручную": 0, "": 0 };
    act.forEach(function (u) { src[u.plus_src || ""] = (src[u.plus_src || ""] || 0) + 1; });
    var ok = pays.filter(function (p) { return p.status === "succeeded"; }), sum = ok.reduce(function (a, p) { return a + p.amount; }, 0);
    var soon = act.filter(function (u) { return u.plus_until < FOREVER && u.plus_until - t < 7 * 86400; });
    var k = [[num(act.length), "Plus активен"], [num(act.filter(function (u) { return u.plus_until >= FOREVER; }).length), "навсегда"], [num(soon.length), "закончится за 7 дней"],
      [num(sum) + " ₽", "выручка"], [num(ok.length), word(ok.length, "оплата", "оплаты", "оплат")], [pct(act.length, users.length) + "%", "аккаунтов с Plus"]];
    var html = '<section class="adm-kpi">' + k.map(function (x) { return '<div class="card adm-k plus"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</section>";
    var srcL = [["оплата", "Оплатили"], ["приглашение", "За приглашения"], ["вручную", "Выдано вручную"], ["", "Без записи (админ и др.)"]].filter(function (x) { return src[x[0]]; });
    html += '<div class="adm-two">' + card("Откуда Plus", act.length ? '<div class="adm-stack">' + srcL.map(function (x, i) { return '<s class="c' + i + '" style="flex:' + src[x[0]] + '" data-tip="' + x[1] + ": " + src[x[0]] + '"></s>'; }).join("") + "</div>" +
      '<ul class="adm-list">' + srcL.map(function (x, i) { return '<li><i class="dot c' + i + '"></i>' + x[1] + "<b>" + src[x[0]] + "</b><em>" + pct(src[x[0]], act.length) + "%</em></li>"; }).join("") + "</ul>" : '<p class="mute">Пока ни у кого нет Plus.</p>');
    html += card("Скоро закончится", soon.length ? '<ul class="ud-inv">' + soon.sort(function (a, b) { return a.plus_until - b.plus_until; }).map(function (u) {
      return '<li><button type="button" class="au-link" data-u="' + u.id + '">' + esc(u.name || "—") + "</button><span>до " + dDay(u.plus_until) + "</span></li>";
    }).join("") + "</ul>" : '<p class="mute">Ни у кого Plus не заканчивается в ближайшую неделю.</p>') + "</div>";
    html += card("Оплаты", pays.length ? '<div class="adm-tw"><table class="adm-t"><thead><tr><th>Дата</th><th>Пользователь</th><th class="nr">Сумма</th><th>Статус</th><th>Платёж ЮKassa</th></tr></thead><tbody>' +
      pays.map(function (p) {
        return "<tr><td>" + dt(p.created_at) + '</td><td><button type="button" class="au-link" data-u="' + p.user_id + '">' + esc(p.name || "ID " + p.user_id) + '</button></td><td class="nr"><b>' + num(p.amount) + ' ₽</b></td><td><span class="adm-st ' + (p.status === "succeeded" ? "ok" : p.status === "pending" ? "wait" : "no") + '">' + payStatus(p.status) + '</span></td><td class="mono mute">' + esc(p.id) + "</td></tr>";
      }).join("") + "</tbody></table></div>" : '<p class="mute">Оплат пока не было.</p>', pays.length ? '<button type="button" class="btn ghost sm" id="payCsv">CSV</button>' : "");
    html += card("У кого Plus", act.length ? '<div class="adm-tw"><table class="adm-t"><thead><tr><th>Пользователь</th><th>Срок</th><th>Откуда</th><th class="nr">Ответов</th></tr></thead><tbody>' +
      act.sort(function (a, b) { return b.plus_until - a.plus_until; }).map(function (u) {
        var ps = plusState(u);
        return '<tr data-user="' + u.id + '"><td><b class="un">' + esc(u.name || "—") + '</b><small class="sub">ID ' + u.id + '</small></td><td><span class="adm-pl ' + ps.cls + '">' + ps.txt + "</span>" + (ps.left ? ' <small class="mute">ещё ' + ps.left + "</small>" : "") + "</td><td>" + esc(u.plus_src || "—") + '</td><td class="nr">' + num(u.attempts) + "</td></tr>";
      }).join("") + "</tbody></table></div>" : '<p class="mute">Пока пусто.</p>');
    pane("plus").innerHTML = html;
    pane("plus").onclick = function (e) {
      var u = e.target.closest("[data-u]"); if (u) { openUser(+u.getAttribute("data-u")); return; }
      var tr = e.target.closest("tr[data-user]"); if (tr) { openUser(+tr.getAttribute("data-user")); return; }
      if (e.target.closest("#payCsv")) exportWhat("payments");
    };
  };

  /* ---------- Выгрузка ---------- */
  LOAD.export = function () {
    var items = [["users", "Пользователи", "Все аккаунты: имя, вход, даты, ответы и точность, Plus и откуда он, кого пригласил."],
      ["attempts", "Все ответы", "Каждая попытка: кто, какой номер и задача, верно или нет, введённый ответ, время. Самая большая таблица."],
      ["days", "Активность по дням", "За год: ответов, верных, учеников и новых аккаунтов в каждый день."],
      ["tasks", "Задачи", "По каждой задаче: сколько раз отвечали, сколько верно, сколько учеников."],
      ["refs", "Приглашения", "Кто кого пригласил, когда и засчитано ли."],
      ["payments", "Оплаты", "Платежи ЮKassa: сумма, статус, даты."]];
    pane("export").innerHTML = '<section class="card adm-card"><div class="adm-ch-h"><h2>Выгрузка данных</h2></div><p class="adm-lead">Файлы CSV открываются в Excel, Google Таблицах и LibreOffice: разделитель — точка с запятой, кодировка UTF-8, даты — по московскому времени вашего браузера.</p>' +
      '<div class="adm-exp">' + items.map(function (x) {
        return '<div class="ae"><div><b>' + x[1] + "</b><span>" + x[2] + '</span></div><button type="button" class="btn ghost sm" data-exp="' + x[0] + '">Скачать CSV</button></div>';
      }).join("") + "</div></section>";
    pane("export").onclick = function (e) { var b = e.target.closest("[data-exp]"); if (b) exportWhat(b.getAttribute("data-exp"), b); };
  };

  /* ---------- старт ---------- */
  if (!token()) { sub.innerHTML = 'Нужно <a href="' + ROOT + 'vhod/?next=/admin/">войти</a>.'; root.hidden = true; return; }
  show(state.tab);
  if (state.tab !== "over") { loaded.over = 1; LOAD.over(); }
})();
