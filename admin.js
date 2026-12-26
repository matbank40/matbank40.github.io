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
    var h = opt.body ? { "Content-Type":"application/json" } : {}, t = token();
    pending++; status();
    if (t) h.Authorization = "Bearer " + t;
    var ctl = window.AbortController && !opt.method ? new AbortController() : null, lim = ctl && setTimeout(function () { ctl.abort(); }, 20000);
    return fetch(API + path, { cache:"no-store", method: opt.method || "GET", headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, signal: ctl ? ctl.signal : undefined })
      .catch(function () { throw new Error("Сервер не ответил. Проверьте связь и повторите."); })
      .finally(function () { clearTimeout(lim); pending--; status(); })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "Сервер недоступен"); e.status = r.status;
          if (r.status === 401 || r.status === 403) {
            root.hidden = true; reload.hidden = true;
            if (drawer) closeDr();
            sub.innerHTML = r.status === 401 ? 'Сессия истекла. <a href="' + ROOT + 'vhod/?next=/admin/">Войти снова</a>' : 'Нет доступа к админ-панели.';
          } throw e; } return j; }); });
  };
  var num = function (x) { return Math.round(x || 0).toLocaleString("ru-RU"); };
  var pct = function (a, b) { return b ? Math.round(100 * a / b) : 0; };
  var FOREVER = 4102444800, NOW = function () { return Date.now() / 1000; };
  var MON = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  var WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"], WDL = ["понедельник", "вторник", "среда", "четверг", "пятница", "суббота", "воскресенье"];
  var PRV = { yandex: "Яндекс", vk: "VK", email: "Почта", dev: "Тест" };
  var dShort = function (d) { var p = d.split("-"); return +p[2] + " " + MON[+p[1] - 1]; };
  var zone = "Europe/Moscow";
  var fullFmt = new Intl.DateTimeFormat("ru-RU",{timeZone:zone,day:"numeric",month:"short",year:"2-digit",hour:"2-digit",minute:"2-digit"});
  var dayFmt = new Intl.DateTimeFormat("ru-RU",{timeZone:zone,day:"numeric",month:"short",year:"numeric"});
  var dt = function(t){return t ? fullFmt.format(t*1000) : "—";};
  var dDay = function(t){return t ? dayFmt.format(t*1000) : "—";};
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
  var ymd = function (d) { return new Date(d.getTime()+10800000).toISOString().slice(0,10); };
  var fillDays = function (rows, n, now) {   // непрерывный ряд дней (дни без данных — нули)
    var m = {}; rows.forEach(function (r) { m[r.d] = r; });
    var out = [], t = new Date((now || NOW()) * 1000);
    for (var i = n - 1; i >= 0; i--) { var d = ymd(new Date(t.getTime() - i * 864e5)); out.push(m[d] || { d: d, n: 0, good: 0, users: 0, reg: 0 }); }
    return out;
  };
  /* ---------- графики (SVG) ---------- */
  var tip = document.createElement("div"); tip.className = "adm-tip"; tip.hidden = true; document.body.appendChild(tip);
  var tipTarget = null, frame = 0, posX, posY, tipW, tipH;
  function hideTip(){ tip.hidden = true; tipTarget = null; }
  function tipAt(e) {
    var el = e.target.closest && e.target.closest("[data-tip]");
    if (!el) { if (tipTarget) hideTip(); return; }
    if (el !== tipTarget) {
      tipTarget = el;
      tip.textContent = el.getAttribute("data-tip").replace(/<br>/g,"\n").replace(/<\/?b>/g,"");
      tip.hidden = false; tipW = tip.offsetWidth; tipH = tip.offsetHeight;
    }
    posX = e.clientX; posY = e.clientY;
    if (!frame) frame = requestAnimationFrame(function(){
      frame = 0; if (!tipTarget) return;
      var x = posX + tipW + 22 > innerWidth ? posX - tipW - 14 : posX + 14;
      var y = posY + tipH + 22 > innerHeight ? posY - tipH - 14 : posY + 14;
      tip.style.transform = "translate3d("+Math.max(6,x)+"px,"+Math.max(6,y)+"px,0)";
    });
  }
  document.addEventListener("pointermove",tipAt,{passive:true});
  document.addEventListener("pointerdown",tipAt,{passive:true});
  document.addEventListener("mouseleave",hideTip);
  window.addEventListener("scroll",hideTip,{passive:true});
  window.addEventListener("blur",hideTip);
  var nice = function (v) {   // верх шкалы: 4 деления по «круглому» шагу
    var st = Math.max(1, v / 4), p = Math.pow(10, Math.floor(Math.log10(st))), k = st / p;
    return 4 * (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p;
  };
  var showLab = function (i, n, step) { return i === n - 1 || (i % step === 0 && n - 1 - i >= step * 0.6); };
  /* столбики + линия: bars — значения столбиков, line — значения линии (своя шкала справа не нужна: подписи в подсказке) */
  var chart = function (o) {
    var W = o.w || 760, H = o.h || 230, L = 40, R = o.line && !o.same ? 40 : 17, T = 14, Bm = 28, n = o.labels.length;
    var maxB = nice(Math.max.apply(null, o.bars.concat([1]))), maxL = o.same ? maxB : o.line ? nice(Math.max.apply(null, o.line.concat([1]))) : 1;
    var cw = (W - L - R) / n, bw = Math.max(2, Math.min(26, cw * 0.62));
    var X = function (i) { return L + cw * i + cw / 2; }, Y = function (v) { return T + (H - T - Bm) * (1 - v / maxB); }, YL = function (v) { return T + (H - T - Bm) * (1 - v / maxL); };
    var s = '<svg class="adm-ch" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(o.title || "график") + '">';
    for (var g = 0; g <= 4; g++) {
      var v = maxB * g / 4, y = Y(v);
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="gl"/><text x="' + (L - 8) + '" y="' + (y + 4).toFixed(1) + '" class="ax" text-anchor="end">' + num(v) + "</text>";
      if (o.line && !o.same) s += '<text x="' + (W - R + 8) + '" y="' + (y + 4).toFixed(1) + '" class="ax axl">' + num(maxL * g / 4) + "</text>";
    }
    var step = Math.ceil(n / (W < 500 ? 4 : 8));
    o.bars.forEach(function (v, i) {
      var x = X(i) - bw / 2, y = Y(v), hh = Math.max(v ? 2 : 0, H - Bm - y);
      s += '<rect x="' + x.toFixed(1) + '" y="' + (H - Bm - hh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="' + Math.min(4, bw / 3).toFixed(1) + '" class="' + (o.barCls ? o.barCls(i) : "b") + '"/>';
      if (showLab(i, n, step) && (i === n-1 || X(n-1) - X(i) > (n > 12 ? 66 : 45))) s += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 9) + '" class="ax" text-anchor="' + (i === n - 1 && n > 12 ? "end" : "middle") + '">' + esc(o.labels[i]) + "</text>";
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
      if (tm[i] && v) v = v >= FOREVER ? "навсегда" : new Date(v * 1000).toLocaleString("ru-RU",{timeZone:zone});
      var textCell = typeof v === "string";
      v = String(v);
      if (textCell && /^[\s]*[=+@-]/.test(v)) v = "'" + v;
      return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    var text = "﻿" + (heads || cols).join(";") + "\n" + rows.map(function (r) { return r.map(cell).join(";"); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = "matbank-" + name + "-" + ymd(new Date()) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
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
  var SUBJ = [["ege", "Математика"], ["rus", "Русский"]];
  var state = { tab: "over", period: 30, exam: "" };   // exam: "" — все предметы
  var EXN = { ege: "Математика", rus: "Русский", oge: "ОГЭ" }, EXH = { ege: "", rus: "rus/", oge: "oge/" };
  function exn(k) { return EXN[k] || k; }
  function exh(k) { return ROOT + (EXH[k] || ""); }
  try { state.tab = sessionStorage.getItem("adm-tab") || "over"; state.period = +sessionStorage.getItem("adm-period") || 30; state.exam = sessionStorage.getItem("adm-exam") || ""; if (state.exam && !EXN[state.exam]) state.exam = ""; } catch (e) {}
  if (location.hash.length > 1 && TABS.some(function (t) { return t[0] === location.hash.slice(1); })) state.tab = location.hash.slice(1);
  var symbols = {
    over:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    users:"M3 21v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 3.5a4 4 0 0 1 0 7.2 M18 14a5 5 0 0 1 3.5 4.8V21",
    tasks:"M9 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-4 M9 3h6v4H9z M8 14l3 3 5-6",
    refs:"M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 0 0-7-7L11.3 5M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 1 0 7 7l1.7-1.8",
    plus:"M3 6h18v13H3zM3 10h18M7 15h3",
    export:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    reload:"M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-14-4M4 13a8 8 0 0 0 14 4",
    arrow:"M5 12h14m-6-6 6 6-6 6",
    star:"M12 2l3.2 6.5 7.1 1-5.2 5 1.3 7-6.4-3.3-6.4 3.3 1.3-7-5.2-5 7.1-1z",
    clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
    pulse:"M2 12h5l3-9 4 18 3-9h5",
    wallet:"M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8M20 12h-4a2 2 0 0 0 0 4h4"
  };
  function icon(k) {
    return '<svg class="am-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + symbols[k === "save" ? "export" : k] + '"/></svg>';
  }
  var reload = document.getElementById("admRefresh"), pending = 0, updated = {};
  var clockFmt = new Intl.DateTimeFormat("ru-RU", {timeZone:"Europe/Moscow", hour:"2-digit", minute:"2-digit"});
  function status() {
    var when = updated[state.tab];
    if (state.tab === "export") sub.textContent = "Выгрузка данных в CSV";
    else if (when) sub.textContent = "Обновлено в " + clockFmt.format(when * 1000) + " МСК";
    else sub.textContent = "Загружаю…";
    reload.disabled = pending > 0;
    reload.hidden = state.tab === "export";
    reload.classList.toggle("is-loading", pending > 0);
  }
  function markUpdated(tab, now) {
    updated[tab] = now || NOW();
    status();
  }
  function jump(key) {
    if (key === "pay" || key === "tasks") { show(key === "pay" ? "plus" : "tasks"); return; }
    var hours = key === "new" ? "24" : /^(1|2|168)$/.test(key) ? key : "all";
    Object.assign(U, { q:"", exam:key === "who" ? state.exam : "all", plus:key === "active" ? "on" : "all", prov:"all", act:key === "seen" ? "day" : "all",
      joined:hours, sort:key === "who" ? "attempts" : hours === "all" ? "seen_at" : "created_at", dir:-1, page:0 });
    if (loaded.users && usersReq && updated.users) drawUsers(true);
    else loaded.users = 0;
    show("users");
  }
  function invalidate() {
    statsRun++; statsReq = null; pairReq = null; usersReq = null; U.all = [];
    updated = {}; loaded = {};
    // Re-fetch just the current tab. User filters and the selected period stay in place.
    show(state.tab);
  }
  reload.innerHTML = icon("reload") + "<span>Обновить</span>";
  reload.onclick = invalidate;
  if (!TABS.some(function (t) { return t[0] === state.tab; })) state.tab = "over";
  if ([7,30,90,365].indexOf(state.period) < 0) state.period = 30;
  root.innerHTML = '<nav class="adm-tabs" id="admTabs">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '">' + icon(t[0]) + "<span>" + t[1] + "</span>" + "</button>"; }).join("") + "</nav>" +
    TABS.map(function (t) { return '<div class="adm-pane" data-pane="' + t[0] + '" hidden></div>'; }).join("");
  var pane = function (k) { return root.querySelector('[data-pane="' + k + '"]'); };
  var loaded = {};
  var show = function (k) {
    state.tab = k; hideTip(); status();
    try { sessionStorage.setItem("adm-tab", k); } catch (e) {}
    history.replaceState(null, "", "#" + k);
    root.querySelectorAll("#admTabs button").forEach(function (b) { b.setAttribute("aria-pressed",b.dataset.tab === k); b.classList.toggle("on", b.getAttribute("data-tab") === k); });
    root.querySelectorAll(".adm-pane").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== k; });
    var active = root.querySelector("#admTabs .on");
    if (active && active.parentElement.scrollWidth > active.parentElement.clientWidth) active.parentElement.scrollLeft = active.offsetLeft - 16;
    if (!loaded[k]) { loaded[k] = 1; LOAD[k](); }
  };
  root.querySelector("#admTabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) show(b.getAttribute("data-tab")); });
  var wait = function (k) { pane(k).innerHTML = '<section class="card adm-card"><p class="wait">Загружаю…</p></section>'; };
  var fail = function (k, e) { if (root.hidden) return; if (state.tab === k) sub.textContent = "Не удалось обновить данные"; pane(k).innerHTML = '<section class="card adm-card"><p class="bad">' + esc(e.message) + '</p><button type="button" class="btn ghost sm" data-retry>Повторить</button></section>';
    pane(k).querySelector("[data-retry]").onclick = function () { LOAD[k](); };
  };
  var card = function (title, body, extra, cls) {
    return '<section class="card adm-card' + (cls ? " " + cls : "") + '"><div class="adm-ch-h"><h2>' + title + "</h2>" + (extra || "") + "</div>" + body + "</section>";
  };
  /* ---------- Обзор ---------- */
  var LOAD = {};
  // Запрос общий для обзора и заданий. Ответ живёт только в этой вкладке.
  var statsReq = null, statsPeriod = "", statsRun = 0, activityView = "n";
  // те же цифры отдельно по каждому предмету: для таблицы «По предметам»
  var pairReq = null, pairPeriod = 0;
  function pair() {
    if (!pairReq || pairPeriod !== state.period) {
      pairPeriod = state.period;
      var req = Promise.all(SUBJ.map(function (e) { return api("/api/admin/stats?days=" + state.period + "&exam=" + e[0]); })).catch(function (e) { if (pairReq === req) pairReq = null; throw e; });
      pairReq = req;
    }
    return pairReq;
  }
  function subjBar(cur, all) {
    return '<div class="am-subj" data-f="subject" role="group" aria-label="Предмет">' + (all ? [["", "Все предметы"]] : []).concat(SUBJ).map(function (o) {
      return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '"' + (o[0] === cur ? ' class="on"' : "") + ">" + o[1] + "</button>";
    }).join("") + "</div>";
  }
  function setExam(v) { state.exam = v; try { sessionStorage.setItem("adm-exam", v); } catch (ignore) {} }
  // сколько людей открывали раздел предмета: ex — предмет, day — один день или весь период
  function opens(s, ex, day) {
    var r = { user: 0, guest: 0, tried: 0, has: !!(s.visits && s.visits.ex) };
    if (r.has) s.visits.ex.forEach(function (d) { if (d.ex === ex && (!day || d.d === day)) { r.user += d.user; r.guest += d.guest; r.tried += d.tried; } });
    r.all = r.user + r.guest; return r;
  }
  function sumDays(s) { return fillDays(s.days, s.period, s.now).reduce(function (a, d) { a.n += d.n; a.good += d.good; return a; }, { n: 0, good: 0 }); }
  function pairTable(s, two) {
    var L = two.concat([s]), P = L.map(sumDays), per = s.period === 365 ? "за год" : "за " + s.period + " дн.", C = SUBJ.map(function (e) { return e[1]; }).concat(["Всего"]);
    var row = function (name, note, f) { return '<tr><th scope="row">' + name + (note ? "<small>" + note + "</small>" : "") + "</th>" + L.map(function (x, i) { return '<td data-l="' + C[i] + '">' + f(x, i) + "</td>"; }).join("") + "</tr>"; };
    var v = s.visits, today = v && v.today, whole = function (day) { return v.days.reduce(function (a, d) { return a + (!day || d.d === day ? d.user + d.guest : 0); }, 0); };
    var vis = v && v.ex ? row("Посетителей сегодня", "", function (x, i) { return "<b>" + num(i < 2 ? opens(s, SUBJ[i][0], today).all : whole(today)) + "</b>"; }) +
      row("Посещений " + per, "сумма по дням", function (x, i) { return "<b>" + num(i < 2 ? opens(s, SUBJ[i][0]).all : whole()) + "</b>"; }) : "";
    return '<table class="am-pair"><thead><tr><td></td>' + SUBJ.map(function (e) { return '<th scope="col"><button type="button" data-subj="' + e[0] + '">' + e[1] + icon("arrow") + "</button></th>"; }).join("") + '<th scope="col">Всего</th></tr></thead><tbody>' + vis +
      row("Ответов за 24 ч", "", function (x) { return "<b>" + num(x.attempts.day) + "</b>"; }) +
      row("Ответов " + per, "", function (x, i) { return "<b>" + num(P[i].n) + "</b>"; }) +
      row("Решали " + per, "с аккаунтом", function (x) { return "<b>" + num(x.users.active_solvers) + "</b>"; }) +
      row("Верных " + per, "", function (x, i) { return P[i].n ? '<b class="acc ' + accCls(pct(P[i].good, P[i].n)) + '">' + pct(P[i].good, P[i].n) + "%</b>" : "<b>—</b>"; }) +
      row("Ответов за всё время", "", function (x) { return "<b>" + num(x.attempts.total) + "</b>"; }) + "</tbody></table>" +
      '<p class="am-pairnote">Кто открывал или решал оба предмета, считается в обоих столбцах, а в «Всего» — один раз.' + (vis ? " Главная сайта относится к математике." + (v.ex.length ? " Посетители по предметам считаются с " + dShort(v.ex[0].d) + ", раньше был только общий счётчик." : "") : "") + "</p>";
  }
  function stats() {
    var p = state.period + "|" + state.exam;
    if (!statsReq || statsPeriod !== p) {
      statsPeriod = p;
      var req = api("/api/admin/stats?days=" + state.period + (state.exam ? "&exam=" + state.exam : "")).catch(function (e) {
        if (statsReq === req) statsReq = null;
        throw e;
      });
      statsReq = req;
    }
    return statsReq;
  }
  function chartData(days, cum, view) {
    // Use daily unique counts as-is. Never add unique users across dates.
    var mobile = matchMedia("(max-width: 640px)").matches;
    var step = days.length > 100 ? 14 : days.length > 45 ? (mobile ? 5 : 3) : 1;
    var rows = [], label = view === "v" ? "Посетители" : view === "n" ? "Ответы" : view === "reg" ? "Регистрации" : "Всего аккаунтов";
    for (var i = 0; i < days.length; i += step) {
      var slice = days.slice(i, i + step), end = slice[slice.length - 1];
      var d = { n: 0, good: 0, reg: 0, total: cum[i + slice.length - 1], users: end.users, v: 0, vg: 0, vs: 0, vb: 0 };
      slice.forEach(function (r) { ["v", "vg", "vs", "vb"].forEach(function (k) { d[k] += r[k] || 0; }); d.n += r.n; d.good += r.good; d.reg += r.reg || 0; });
      d.date = dShort(end.d);
      d.range = slice.length === 1 ? d.date : dShort(slice[0].d) + " – " + d.date;
      rows.push(d);
    }
    var lines = step === 1 && view === "n", vis = view === "v";
    var columns = view === "total" ? "reg" : view;
    var data = chart({ w: mobile ? 368 : 680, h: mobile ? 205 : 236, title: label,
      labels: rows.map(function (d) { return d.date; }),
      same: vis, bars: rows.map(function (d) { return d[columns]; }),
      line: lines || vis || view === "total" ? rows.map(function (d) { return vis ? d.vg : lines ? d.users : d.total; }) : null,
      tip: function (i) {
        var d = rows[i];
        if (vis) return "<b>" + d.range + "</b><br>Посетителей " + num(d.v) + "<br>Без аккаунта " + num(d.vg) + (d.vs ? " · решали " + num(d.vs) : "") + "<br>С аккаунтом " + num(d.v - d.vg) + (state.exam ? "" : "<br>Уже бывали раньше " + num(d.vb));
        return "<b>" + d.range + "</b><br>Ответов " + num(d.n) + (d.n ? " · верно " + pct(d.good, d.n) + "%" : "") +
          (step === 1 ? "<br>Решали " + num(d.users) : "") + (state.exam ? "" : "<br>Регистраций " + num(d.reg) + "<br>Аккаунтов к концу дня " + num(d.total));
      } });
    return '<div class="adm-legend"><span><i class="lg-b"></i>' + (vis ? "Посетители" : view === "n" ? "Ответы" : "Регистрации") + '</span>' +
      (lines || vis || view === "total" ? '<span><i class="lg-l"></i>' + (vis ? "Из них без аккаунта" : lines ? "Решали за день" : "Всего аккаунтов") + '</span>' : "") +
      (step > 1 ? '<small>по ' + step + ' дн. · даты конца интервала</small>' : "") + '</div>' + data;
  }
  function metric(to, symbol, label, value, note, extra) {
    return '<button type="button" class="card am-m am-' + symbol + '" data-jump="' + to + '">' +
      '<span class="am-label"><i>' + icon(symbol) + '</i>' + label + icon("arrow") + '</span>' +
      '<b>' + value + '</b><small>' + note + '</small>' + (extra || "") + '</button>';
  }
  // посетители: сервер хранит только количество за день, поэтому «за период» — сумма по дням, а не разные люди
  function visitsRow(s) {
    var v = s.visits; if (!v) return "";
    if (s.exam) {
      if (!v.ex) return "";
      var o = opens(s, s.exam, v.today), li2 = function (n, a, b, i) { return '<li><i class="dot c' + i + '"></i>' + n + "<b>" + num(a) + "</b><em>" + (b ? pct(a, b) + "%" : "—") + "</em></li>"; };
      return card("Посетители раздела сегодня", '<div class="am-count"><b>' + num(o.all) + "</b> " + word(o.all, "человек", "человека", "человек") + "</div>" +
        '<ul class="adm-list">' + li2("Без аккаунта", o.guest, o.all, 1) + li2("С аккаунтом", o.user, o.all, 0) + li2("Гости, которые решали", o.tried, o.guest, 3) + "</ul>");
    }
    var t = v.days.filter(function (d) { return d.d === v.today; })[0] || { user: 0, guest: 0, solve: 0, back: 0 }, all = t.user + t.guest;
    var N = { direct: "Напрямую или из закладок", yandex: "Яндекс", google: "Google", search: "Другие поисковики", vk: "ВКонтакте", tg: "Telegram", max: "MAX", tiktok: "TikTok", youtube: "YouTube", dzen: "Дзен", other: "Другие сайты" };
    var K = Object.keys(v.src).sort(function (a, b) { return v.src[b] - v.src[a]; }), sum = K.reduce(function (a, k) { return a + v.src[k]; }, 0);
    var li = function (n, a, b, i) { return '<li><i class="dot c' + i + '"></i>' + n + "<b>" + num(a) + "</b><em>" + (b ? pct(a, b) + "%" : "—") + "</em></li>"; };
    return '<div class="adm-two am-detail">' + card("Посетители сегодня", '<div class="am-count"><b>' + num(all) + "</b> " + word(all, "человек", "человека", "человек") + "</div>" +
        '<ul class="adm-list">' + li("Без аккаунта", t.guest, all, 1) + li("С аккаунтом", t.user, all, 0) + li("Уже бывали раньше", t.back, all, 2) + li("Гости, которые решали", t.solve, t.guest, 3) + "</ul>") +
      card("Откуда приходят · " + s.period + " дн.", K.length ? '<ul class="adm-list">' + K.map(function (k, i) { return li(N[k] || k, v.src[k], sum, i % 6); }).join("") + "</ul>" : '<p class="adm-lead">Счётчик только включился, скоро здесь появятся первые цифры.</p>') + "</div>";
  }
  function overviewTop(s, days, cum) {
    var u = s.users, a = s.attempts, pay = s.pay;
    var change = a.prev_day ? Math.round((a.day - a.prev_day) * 100 / a.prev_day) : null;
    var pills = '<div class="adm-seg" id="admPeriod">' + [7, 30, 90, 365].map(function (p) {
      return '<button type="button" data-p="' + p + '" aria-pressed="' + (p === s.period) + '"' +
        (p === s.period ? ' class="on"' : '') + '>' + (p === 365 ? "Год" : p + " дн.") + '</button>';
    }).join("") + '</div>';
    var accuracy = a.total ? pct(a.good, a.total) : null, ex = s.exam, sum = ex && sumDays(s), op = ex && opens(s, ex, s.visits && s.visits.today), pn = s.period === 365 ? "за год" : "за " + s.period + " дн.";
    var kpi = ex ? '<section class="am-metrics' + (op.has ? "" : " am-three") + '">' +
      metric("tasks","users","Решали",num(u.active_solvers),pn + ", с аккаунтом") +
      metric("tasks","pulse","Ответы",num(sum.n),pn + " · " + num(a.day) + " за 24 ч") +
      metric("tasks","star","Верных",sum.n ? pct(sum.good, sum.n) + "%" : "—",pn) +
      (op.has ? metric("stay","wallet","Посетители сегодня",num(op.all),num(opens(s, ex).all) + " посещений " + pn) : "") + "</section>" : '<section class="am-metrics">' +
      metric("all","users","Аккаунты",num(u.total),"+" + num(u.new_week) + " за неделю",spark(cum)) +
      metric("seen","pulse","Заходили за 24 ч",num(u.day),num(u.week) + " за неделю · " + num(u.month) + " за 30 дн.") +
      metric("active","star","Matbank Plus",num(u.plus),num(u.plus_forever) + " навсегда") +
      metric("pay","wallet","Вся выручка",num(pay.sum) + " ₽",num(pay.count) + " " + word(pay.count, "оплата", "оплаты", "оплат") + (pay.pending ? " · ожидают " + pay.pending : "")) + "</section>";
    var plots = card("Активность", '<div class="am-chartbar">' +
      seg("view", activityView, [["n","Ответы"]].concat(s.visits && (!ex || op.has) ? [["v","Посетители"]] : [], ex ? [] : [["reg","Регистрации"],["total","Рост базы"]])) +
      '<button class="am-csv" type="button" id="amCsv" title="Выгрузить по дням" aria-label="Скачать по дням в CSV">' + icon("save") + 'CSV</button></div>' +
      '<div id="amGraph">' + chartData(days, cum, activityView) + '</div>', pills, "am-plots");
    var delta = change === null ? "" : '<em class="am-delta' + (change < 0 ? ' down' : '') + '">' + (change > 0 ? "+" : "") + change + '%</em>';
    var side = card("За 24 часа",'<div class="am-count"><b>' + num(a.day) + '</b> ' + word(a.day, "ответ", "ответа", "ответов") + delta + '</div>' +
      '<div class="am-was">За предыдущие сутки — ' + num(a.prev_day) + '</div>' +
      (ex ? '<div class="am-new"><span>За неделю</span><strong>' + num(a.week) + '</strong></div>' + (op.has ? '<button type="button" class="am-jump" data-jump="who">Кто решает этот предмет' + icon("arrow") + '</button>' : '') :
      '<div class="am-new"><span>Новые аккаунты</span><strong>+' + num(u.new_day) + '</strong></div>' +
      '<button type="button" class="am-jump" data-jump="new">Кто зарегистрировался' + icon("arrow") + '</button>' +
      '<div class="am-quick"><span>За&nbsp;последние</span><button type="button" data-jump="1">1 ч</button><button type="button" data-jump="2">2 ч</button><button type="button" data-jump="168">7 дн.</button></div>'),
      icon("clock"),"am-day");
    var result = card("Точность ответов",'<div class="am-score"><b style="--pct:' + (accuracy || 0) + '%"><span>' + (accuracy === null ? "—" : accuracy + "%") + '</span></b>' +
      '<div><strong>' + num(a.good) + '</strong> верных из ' + num(a.total) + '<br><span>За всё время</span></div></div>' +
      '<button type="button" class="am-jump secondary" data-jump="tasks">Трудные задания' + icon("arrow") + '</button>',"","am-accuracy");
    // переключатель предмета: отвечает сервер, поэтому показываем, только когда он это умеет
    var subj = s.exams ? subjBar(ex || "", true) : "";
    var both = s.exams && !ex ? card("По предметам", '<div id="amPair"><p class="wait">Загружаю…</p></div>', "", "am-paircard") : "";
    if (ex) return subj + kpi + '<div class="am-main">' + plots + side + '</div><div class="' + (op.has ? "adm-two am-detail" : "am-detail am-one") + '">' + visitsRow(s) + result;
    return subj + kpi + both + '<div class="am-main">' + plots + side + '</div>' + visitsRow(s) + '<div class="adm-two am-detail">' + result;
  }
  LOAD.over = function () {
    var run = ++statsRun;
    wait("over");
    stats().then(function (s) {
      if (run !== statsRun) return;
      var u = s.users, days = fillDays(s.days, s.period, s.now);
      // API returns a rolling window, including part of the day before the first calendar day.
      var acc = u.total;
      if (s.exam && (activityView === "reg" || activityView === "total" || !opens(s, s.exam).has)) activityView = "n";
      if (s.visits) {
        var vd = {}; if (s.exam) (s.visits.ex || []).forEach(function (d) { if (d.ex === s.exam) vd[d.d] = { user: d.user, guest: d.guest, solve: d.tried, back: 0 }; }); else s.visits.days.forEach(function (d) { vd[d.d] = d; });
        days.forEach(function (d) { var x = vd[d.d]; d.v = x ? x.user + x.guest : 0; d.vg = x ? x.guest : 0; d.vs = x ? x.solve : 0; d.vb = x ? x.back : 0; });
      }
      var cum = days.map(function () { return 0; });
      for (var i = days.length - 1; i >= 0; i--) { cum[i] = acc; acc -= days[i].reg || 0; }
      var html = overviewTop(s, days, cum);
      var prov = Object.keys(u.by_provider).sort(function (x, y) { return u.by_provider[y] - u.by_provider[x]; });
      html += s.exam ? "</div>" : card("Как входят", '<div class="adm-stack">' + prov.map(function (k, i) { return '<s class="c' + i + '" style="flex:' + u.by_provider[k] + '" data-tip="' + esc(PRV[k] || k) + ": " + u.by_provider[k] + '"></s>'; }).join("") + "</div>" +
        '<ul class="adm-list">' + prov.map(function (k, i) { return '<li><i class="dot c' + i + '"></i>' + esc(PRV[k] || k) + "<b>" + num(u.by_provider[k]) + "</b><em>" + pct(u.by_provider[k], u.total) + "%</em></li>"; }).join("") +
        '<li><i class="dot c9"></i>Пришли по приглашению<b>' + num(u.ref) + "</b><em>" + pct(u.ref, u.total) + "%</em></li></ul>") + "</div>";
      // тепловая карта: день недели × час
      var mx = 0, tot = 0, best = [0, 0];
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
      html += card("Когда решают · " + s.period + " дн.", '<p class="adm-lead">' + peakTxt + "</p>" + hm +
        '<div class="adm-heat-l"><span>меньше</span><i style="--k:.15"></i><i style="--k:.4"></i><i style="--k:.7"></i><i style="--k:1"></i><span>больше</span></div>');
      var target = pane("over");
      target.innerHTML = html;
      markUpdated("over",s.now);
      if (target.querySelector("#amPair")) pair().then(function (two) { var box = target.querySelector("#amPair"); if (run === statsRun && box) box.innerHTML = pairTable(s, two); })
        .catch(function (e) { var box = target.querySelector("#amPair"); if (run === statsRun && box) box.innerHTML = '<p class="bad">' + esc(e.message) + "</p>"; });
      target.onclick = function (e) {
        var b = e.target.closest("button"); if (!b) return;
        if (b.dataset.jump === "stay") { var vb = target.querySelector('[data-f=view] [data-v="v"]'); if (vb) { vb.click(); vb.scrollIntoView({ block: "center" }); } return; }
        if (b.dataset.jump) { jump(b.dataset.jump); return; }
        if (b.dataset.subj) { setExam(b.dataset.subj); T.exam = state.exam; LOAD.over(); window.scrollTo(0, 0); return; }
        if (b.dataset.p) {
          if (+b.dataset.p === state.period) return;
          state.period = +b.dataset.p;
          try { sessionStorage.setItem("adm-period",state.period); } catch (ignore) {}
          LOAD.over(); return;
        }
        if (b.closest("[data-f=subject]")) {
          if (b.dataset.v === state.exam) return;
          setExam(b.dataset.v); T.exam = state.exam || T.exam;
          loaded.tasks = 0; LOAD.over(); return;
        }
        if (b.dataset.v) {
          if (activityView === b.dataset.v) return;
          activityView = b.dataset.v;
          target.querySelectorAll("[data-f=view] button").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
          target.querySelector("#amGraph").innerHTML = chartData(days,cum,activityView);
        }
        if (b.id === "amCsv") csv("aktivnost-" + (s.exam ? (s.exam === "rus" ? "russkiy-" : "matematika-") : "") + s.period, ["date","answers","good","solvers","new","total","visitors","guests"], days.map(function(d,i) {
          return [d.d,d.n,d.good,d.users,d.reg || 0,cum[i],d.v || 0,d.vg || 0];
        }), [], ["Дата (МСК)","Ответов","Верных","Решали","Регистраций","Аккаунтов на конец дня"]);
      };
    }).catch(function (e) { if (run === statsRun) fail("over", e); });
  };
  /* ---------- Пользователи ---------- */
  var U = { all: [], q: "", joined:"all", exam:"all", plus: "all", prov: "all", act: "all", sort: "seen_at", dir: -1, page: 0 };
  var PER = 50;
  // Загружать список только для «Пользователей» или «Plus». Не сохранять в браузере.
  var usersReq = null, usersAt = 0, searchTimer = 0;
  var getUsers = function () {
    if (!usersReq) {
      var req = api("/api/admin/users").then(function(j) {
        if (usersReq === req) usersAt = NOW();
        return j;
      }).catch(function (e) { if(usersReq === req) usersReq = null; throw e; });
      usersReq = req;
    }
    return usersReq;
  };
  LOAD.users = function () {
    wait("users");
    getUsers().then(function (j) { U.all = j.users; drawUsers(true); markUpdated("users",usersAt); }).catch(function (e) { fail("users", e); });
  };
  // ответы ученика: все или только по выбранному предмету
  var uAll = function (x) { return U.exam === "rus" ? x.rus : U.exam === "ege" ? x.ege : x.attempts; }, uGood = function (x) { return U.exam === "rus" ? x.rus_good : U.exam === "ege" ? x.ege_good : x.good; };
  var filtered = function () {
    var q = U.q.toLowerCase(), t = usersAt || NOW();
    var l = U.all.filter(function (x) {
      if (U.joined !== "all" && (!x.created_at || x.created_at <= t - Number(U.joined)*3600)) return false;
      if (q && !(String(x.id) === q || (x.name || "").toLowerCase().indexOf(q) >= 0 || (x.email || "").toLowerCase().indexOf(q) >= 0)) return false;
      if (U.exam !== "all" && !uAll(x)) return false;
      var on = x.plus_until > NOW();
      if (U.plus === "on" && !on) return false;
      if (U.plus === "off" && on) return false;
      if (U.plus === "forever" && x.plus_until < FOREVER) return false;
      if (U.prov !== "all" && x.provider !== U.prov) return false;
      var seen = t - x.seen_at;
      if (U.act === "day" && seen >= 86400) return false;
      if (U.act === "week" && seen >= 7 * 86400) return false;
      if (U.act === "month" && seen >= 30 * 86400) return false;
      if (U.act === "gone" && seen < 30 * 86400) return false;
      if (U.act === "never" && x.attempts) return false;
      return true;
    });
    var k = U.sort, d = U.dir;
    l.sort(function (a, b) {
      var va = k === "acc" ? (uAll(a) ? uGood(a) / uAll(a) : -1) : k === "attempts" ? uAll(a) : a[k], vb = k === "acc" ? (uAll(b) ? uGood(b) / uAll(b) : -1) : k === "attempts" ? uAll(b) : b[k];
      if (typeof va === "string") return d * va.localeCompare(vb || "", "ru");
      return d * ((va || 0) - (vb || 0)) || b.id - a.id;
    });
    return l;
  };
  var seg = function (name, cur, opts) {
    return '<div class="adm-seg" data-f="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + esc(o[0]) + '"' + ' aria-pressed="' + (o[0] === cur) + '"' + (o[0] === cur ? ' class="on"' : "") + ">" + esc(o[1]) + "</button>"; }).join("") + "</div>";
  };
  var drawUsers = function (full) {
    var p = pane("users");
    if (full) {
      clearTimeout(searchTimer);
      var hasEx = U.all.length && U.all[0].rus !== undefined; if (!hasEx) U.exam = "all";
      var provs = {}; U.all.forEach(function (x) { provs[x.provider] = 1; });
      p.innerHTML = '<section class="card adm-card adm-uq">' +
        '<div class="adm-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="uQ" type="search" placeholder="Имя, почта или ID" autocomplete="off" value="' + esc(U.q) + '"></div>' +
        '<div class="adm-filters"><label>Регистрация</label>' + seg("joined", U.joined, [["all","За всё время"],["1","За час"],["2","За 2 часа"],["24","За сутки"],["168","За 7 дней"]]) +
        (hasEx ? "<label>Решал</label>" + seg("exam", U.exam, [["all", "Любой предмет"]].concat(SUBJ)) : "") +
        '<label>Plus</label>' + seg("plus", U.plus, [["all", "Все"], ["on", "Активен"], ["forever", "Навсегда"], ["off", "Нет"]]) +
        "<label>Вход</label>" + seg("prov", U.prov, [["all", "Все"]].concat(Object.keys(provs).map(function (k) { return [k, PRV[k] || k]; }))) +
        "<label>Активность</label>" + seg("act", U.act, [["all", "Когда угодно"], ["day", "За сутки"], ["week", "За неделю"], ["month", "За месяц"], ["gone", "Более 30 дней назад"], ["never", "Без ответов"]]) + "</div>" +
        '<div class="am-filterline"><span id="uSummary" role="status"></span><button type="button" class="am-reset" id="uReset">Сбросить фильтры</button></div><div id="uList"></div></section>';
      var inp = p.querySelector("#uQ");
      inp.setAttribute("aria-label","Имя, почта или ID");
      inp.addEventListener("input", function () { clearTimeout(searchTimer); U.q = inp.value.trim(); U.page = 0; searchTimer = setTimeout(function () { drawUsers(); }, 120); });
      p.querySelector("#uReset").onclick = function(){ jump("all"); };
      p.querySelectorAll(".adm-filters .adm-seg").forEach(function (sg) {
        var select = document.createElement('select'), group = sg.previousElementSibling;
        select.id = 'select-' + sg.dataset.f;
        select.setAttribute('aria-label',group.textContent);
        sg.querySelectorAll('button').forEach(function(b) {
          select.add(new Option(b.textContent,b.dataset.v,false,b.classList.contains('on')));
        });
        select.onchange = function(){ sg.querySelectorAll('button')[select.selectedIndex].click(); };
        group.appendChild(select);
        sg.onclick = function (e) {
          var b = e.target.closest("[data-v]"); if (!b) return;
          U[sg.getAttribute("data-f")] = b.getAttribute("data-v"); U.page = 0; select.value = b.dataset.v;
          sg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed",x===b); x.classList.toggle("on", x === b); });
          drawUsers();
        };
      });
    }
    clearTimeout(searchTimer);
    var l = filtered(), pages = Math.max(1, Math.ceil(l.length / PER));
    var started = l.reduce(function(n,x){return n + (x.attempts > 0 ? 1 : 0);},0);
    p.querySelector("#uSummary").textContent = "С ответами " + num(started) + "   ·   Без ответов " + num(l.length - started) + (U.all.length >= 5000 ? "   ·   По загруженным аккаунтам" : "");
    if (U.page >= pages) U.page = pages - 1;
    var cols = [["id", "ID"], ["name", "Имя"], ["provider", "Вход"], ["created_at", "Создан"], ["seen_at", "Был"], ["attempts", "Ответов", 1], ["acc", "Точность", 1], ["counted", "Привёл", 1], ["plus_until", "Plus"]];
    var th = cols.map(function (c) {
      return '<th class="' + (c[2] ? "nr " : "") + (U.sort === c[0] ? "on" : "") + '"><button type="button" data-sort="' + c[0] + '">' + c[1] + (U.sort === c[0] ? (U.dir > 0 ? " ↑" : " ↓") : "") + "</button></th>";
    }).join("");
    var rows = l.slice(U.page * PER, U.page * PER + PER).map(function (x) {
      var ps = plusState(x), ac = uAll(x) ? pct(uGood(x), uAll(x)) : null;
      return '<tr tabindex="0" data-user="' + x.id + '"><td class="mono">' + x.id + (x.admin ? ' <span class="adm-tag">админ</span>' : "") + '</td><td><b class="un">' + esc(x.name || "—") + "</b>" +
        (x.email ? '<small class="sub">' + esc(x.email) + "</small>" : "") + "</td><td>" + esc(PRV[x.provider] || x.provider) + '</td><td title="' + esc(dt(x.created_at)) + '">' + (U.joined !== "all" ? dt(x.created_at) : dDay(x.created_at)) + '</td><td title="' + esc(dt(x.seen_at)) + '">' + ago(x.seen_at) + '</td><td class="nr">' + num(uAll(x)) + (U.exam === "all" && x.rus ? '<small class="sub">мат. ' + num(x.ege) + " · рус. " + num(x.rus) + "</small>" : "") +
        '</td><td class="nr">' + (ac == null ? '<span class="mute">—</span>' : '<span class="acc ' + accCls(ac) + '">' + ac + "%</span>") + '</td><td class="nr">' + (x.invited ? x.counted + '<small class="mute"> / ' + x.invited + "</small>" : '<span class="mute">—</span>') +
        '</td><td><span class="adm-pl ' + ps.cls + '">' + (ps.on ? '<svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9"/><path d="M13.6 7.5h4.8v6.1h6.1v4.8h-6.1v6.1h-4.8v-6.1H7.5v-4.8h6.1z"/></svg>' : "") + ps.txt + "</span></td></tr>";
    }).join("");
    var box = pane("users").querySelector("#uList");
    box.innerHTML = '<div class="adm-tl"><span>Найдено <b>' + num(l.length) + "</b> из " + num(U.all.length) + '</span><button type="button" class="btn ghost sm" id="uCsv">Скачать выборку в CSV</button></div>' +
      '<div class="adm-tw"><table class="adm-t adm-users"><thead><tr>' + th + "</tr></thead><tbody>" + (rows || '<tr><td colspan="9" class="mute adm-empty">Никого не нашлось — измените фильтры.</td></tr>') + "</tbody></table></div>" +
      (pages > 1 ? '<div class="adm-pg"><button type="button" class="btn ghost sm" data-pg="-1"' + (U.page ? "" : " disabled") + '>← Назад</button><span>' + (U.page + 1) + " из " + pages +
        '</span><button type="button" class="btn ghost sm" data-pg="1"' + (U.page < pages - 1 ? "" : " disabled") + ">Дальше →</button></div>" : "");
    box.onkeydown = function(e){if (e.key==="Enter" && e.target.matches("tr[data-user]")) openUser(+e.target.dataset.user);};
    box.onclick = function (e) {
      var s = e.target.closest("[data-sort]");
      if (s) { var k = s.getAttribute("data-sort"); if (U.sort === k) U.dir = -U.dir; else { U.sort = k; U.dir = k === "name" || k === "provider" ? 1 : -1; } drawUsers(); return; }
      var pg = e.target.closest("[data-pg]");
      if (pg) { U.page += +pg.getAttribute("data-pg"); drawUsers(); box.scrollIntoView({ block: "start" }); return; }
      if (e.target.closest("#uCsv")) {
        var c = ["id", "name", "provider", "email", "created_at", "seen_at", "attempts", "good", "last_at", "plus_until", "plus_src", "ref_by", "invited", "counted"];
        var hd = HEADS.users.slice();
        if (l.length && l[0].rus !== undefined) { c.push("ege", "ege_good", "rus", "rus_good"); hd.push("Ответов: математика", "Верных: математика", "Ответов: русский", "Верных: русский"); }
        csv("polzovateli", c, l.map(function (x) { return c.map(function (k) { return x[k]; }); }), ["created_at", "seen_at", "last_at", "plus_until"], hd);
        return;
      }
      var tr = e.target.closest("[data-user]"); if (tr) openUser(+tr.getAttribute("data-user"));
    };
  };
  /* ---------- карточка пользователя (панель справа) ---------- */
  var drawer = document.createElement("div"); drawer.className = "adm-dr"; drawer.hidden = true;
  drawer.innerHTML = '<div class="adm-dr-bg" data-close></div><aside class="adm-dr-p" role="dialog" aria-modal="true" aria-label="Пользователь"><button type="button" class="adm-x" data-close aria-label="Закрыть">×</button><div id="drBody"></div></aside>';
  document.body.appendChild(drawer);
  var drawerRun = 0;
  var closeDr = function () { drawerRun++; drawer.hidden = true; document.documentElement.classList.remove("adm-lock"); };
  drawer.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeDr(); var o = e.target.closest("[data-open-user]"); if (o) openUser(+o.getAttribute("data-open-user")); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !drawer.hidden) closeDr(); });
  var openUser = function (id) {
    var run = ++drawerRun;
    drawer.hidden = false; document.documentElement.classList.add("adm-lock");
    var b = drawer.querySelector("#drBody"); b.innerHTML = '<p class="wait">Загружаю…</p>';
    api("/api/admin/user?id=" + id).then(function (d) { if (run === drawerRun) drawUser(d,run); }).catch(function (e) { if (run === drawerRun) b.innerHTML = '<p class="bad">' + esc(e.message) + "</p>"; });
  };
  var drawUser = function (d,run) {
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
      '<form class="ud-row" id="drUntil"><input name="d" type="date" aria-label="До какой даты (МСК)"><button class="btn ghost sm" type="submit">Plus до этой даты</button></form>' +
      '<div class="ud-row"><button type="button" class="btn plus sm" data-pf="1"' + (ps.cls === "forever" ? " disabled" : "") + '>Выдать навсегда</button>' + (ps.on ? '<button type="button" class="btn ghost sm danger" data-prm="1">Снять Plus</button>' : "") + "</div>" +
      '<p class="ud-msg" id="drMsg"></p></div>' +
      (d.plus_log.length ? '<details class="ud-log"><summary>История Plus · ' + d.plus_log.length + "</summary><ul>" + d.plus_log.map(function (x) {
        return "<li><span>" + dt(x.at) + "</span>" + (x.until >= FOREVER ? "навсегда" : x.until ? "до " + dDay(x.until) : "снят") + (x.note ? " — " + esc(x.note) : "") + (x.by_user ? ' <em>админ ' + x.by_user + "</em>" : "") + "</li>";
      }).join("") + "</ul></details>" : "") + "</section>";
    // статистика
    html += '<section class="ud-sec"><h3>Решения</h3><div class="ud-k"><div><b>' + num(u.attempts) + "</b><span>ответов</span></div><div><b>" + (u.attempts ? ac + "%" : "—") + "</b><span>верных</span></div><div><b>" + num(d.marks) + "</b><span>отмечено трудными</span></div></div>" +
      (u.attempts ? chart({ w: 480, h: 170, labels: days.map(function (x) { return dShort(x.d); }), bars: days.map(function (x) { return x.n; }), tip: function (i) { var x = days[i]; return "<b>" + dShort(x.d) + "</b><br>ответов: " + x.n + (x.n ? " · верно " + pct(x.good, x.n) + "%" : ""); } }) : '<p class="mute">Ещё ничего не решал.</p>') +
      (d.per.length ? '<div class="ud-per">' + d.per.map(function (x) { var a = pct(x.good, x.n); return "<div><span>" + (x.exam === "ege" ? "№ " : x.exam === "rus" ? "Рус. № " : exn(x.exam) + " ") + x.no + "</span>" + meter(a) + '<b class="acc ' + accCls(a) + '">' + a + "%</b><small>" + x.n + "</small></div>"; }).join("") + "</div>" : "") + "</section>";
    // приглашения
    html += '<section class="ud-sec"><h3>Приглашения</h3><div class="ud-k"><div><b>' + num(d.visits) + "</b><span>переходов по ссылке</span></div><div><b>" + d.invited.length + "</b><span>пришли</span></div><div><b>" + num(u.counted) + "</b><span>засчитано</span></div></div>" +
      (d.invited.length ? '<ul class="ud-inv">' + d.invited.map(function (x) {
        return '<li><button type="button" class="au-link" data-open-user="' + x.id + '">' + esc(x.name || "—") + '</button><span>' + dDay(x.ref_at) + "</span><span>" + num(x.attempts) + " отв.</span><em class=\"" + (x.ref_paid ? "ok" : "no") + "\">" + (x.ref_paid ? "засчитан" : "сверх лимита") + "</em></li>";
      }).join("") + "</ul>" : '<p class="mute">Никого не приглашал.</p>') + "</section>";
    if (d.payments.length) html += '<section class="ud-sec"><h3>Оплаты</h3><ul class="ud-inv">' + d.payments.map(function (x) { return "<li><span>" + dt(x.created_at) + "</span><b>" + num(x.amount) + ' ₽</b><em class="' + (x.status === "succeeded" ? "ok" : "no") + '">' + payStatus(x.status) + "</em></li>"; }).join("") + "</ul></section>";
    b.innerHTML = html;
    var msg = b.querySelector("#drMsg");
    var saving = false;
    var send = function (body, q) {
      if (saving || (q && !confirm(q))) return;
      saving = true;
      msg.textContent = "Сохраняю…";
      api("/api/admin/plus", { method: "POST", body: Object.assign({ user_id: u.id, note: "вручную" }, body) }).then(function (j) {
        invalidate();
        if (run === drawerRun) openUser(u.id);
      }).catch(function (e) { saving = false; msg.textContent = e.message; });
    };
    b.querySelectorAll("[data-pd]").forEach(function (x) { x.onclick = function () { send({ days: +x.getAttribute("data-pd"), delta: true }); }; });
    b.querySelector("#drDays").addEventListener("submit", function (e) {
      e.preventDefault(); var n = Math.abs(+e.target.n.value || 0); if (!n) return;
      var sub = e.submitter && e.submitter.name === "sub";
      send({ days: sub ? -n : n, delta: true }, sub ? "Убрать " + n + " " + word(n, "день", "дня", "дней") + " Plus у «" + u.name + "»?" : null);
    });
    b.querySelector("#drUntil").addEventListener("submit", function (e) {
      e.preventDefault(); var v = e.target.d.value; if (!v) return;
      var t = Math.floor(new Date(v + "T23:59:59+03:00").getTime() / 1000);
      if (t <= NOW()) { msg.textContent = "Дата должна быть в будущем."; return; }
      send({ until: t });
    });
    var pf = b.querySelector("[data-pf]"); if (pf) pf.onclick = function () { send({ forever: true }, "Выдать Plus навсегда «" + u.name + "»?"); };
    var rm = b.querySelector("[data-prm]"); if (rm) rm.onclick = function () { send({ remove: true }, "Снять Plus у «" + u.name + "»?"); };
  };
  var payStatus = function (s) { return { succeeded: "оплачен", pending: "ожидает", canceled: "отменён", waiting_for_capture: "ждёт подтверждения" }[s] || s; };
  /* ---------- Задания ---------- */
  var hardMath = Promise.resolve(), hardObserver;
  var T = { exam: state.exam || "ege", source: "all", sort: "no", f: "all", shown: 10 };
  LOAD.tasks = function () {
    wait("tasks");
    stats().then(function (s) { drawTasks(s); markUpdated("tasks",s.now); }).catch(function (e) { fail("tasks", e); });
  };
  var taskCache = {};
  var taskData = function (exam, no) {
    var k = exam + no;
    if (!taskCache[k]) taskCache[k] = fetch(exh(exam) + "data/" + no + ".json").then(function (r) { if(!r.ok) throw Error(); return r.json(); }).catch(function () { delete taskCache[k]; return []; })
      .then(function (l) { var m = {}; l.forEach(function (t) { m[t.id] = t; }); return m; });
    return taskCache[k];
  };
  var drawTasks = function (s) {
    if (hardObserver) hardObserver.disconnect();
    var oldList = pane("tasks").querySelector("#hardL");
    if (oldList && window.MathJax && MathJax.typesetClear) MathJax.typesetClear([oldList]);
    var exams = { ege: 1, rus: 1 }; s.per.forEach(function (p) { exams[p.exam] = 1; });
    if (!exams[T.exam]) T.exam = Object.keys(exams)[0] || "ege";
    var per = s.per.filter(function (p) { return p.exam === T.exam; });
    var l = per.slice().sort(function (a, b) { return T.sort === "acc" ? pct(a.good, a.n) - pct(b.good, b.n) : T.sort === "n" ? b.n - a.n : a.no - b.no; });
    var maxN = Math.max.apply(null, per.map(function (p) { return p.n; }).concat([1]));
    var html = subjBar(T.exam, false);
    html += card("Точность по номерам · за всё время", '<div class="adm-nums">' + (l.length ? l.map(function (p) {
      var a = pct(p.good, p.n);
      return '<div class="an" data-tip="№ ' + p.no + "<br>ответов: " + num(p.n) + "<br>учеников: " + p.users + "<br>верно: " + a + '%"><span class="an-no">№ ' + p.no + "</span>" + meter(a) +
        '<b class="acc ' + accCls(a) + '">' + a + '%</b><span class="an-n"><s style="width:' + Math.round(100 * p.n / maxN) + '%"></s></span><small>' + num(p.n) + " отв. · " + p.users + " уч.</small></div>";
    }).join("") : '<p class="mute">Пока нет ответов.</p>') + "</div>",
      seg("tsort", T.sort, [["no", "По номеру"], ["acc", "Сначала трудные"], ["n", "Популярные"]]));
    var hard = s.hard.filter(function (t) { return t.exam === T.exam; }), nos = {};
    function sourceKey(t) {
      var link = archiveLink(t);
      if (link) return link.href.indexOf("larin/") >= 0 ? "larin" : "egkr";
      return t.src && t.src !== "fipi" ? "own" : "fipi";
    }
    function number(t) { var link = archiveLink(t); return link ? link.no : String(t.no); }
    var kinds = [["all","Все источники"],["fipi","ФИПИ"],["own","Аналоги"],["egkr","ЕГКР"],["larin","Ларин"]].filter(function(pair){
      return pair[0] === "all" || hard.some(function(t){return sourceKey(t)===pair[0];});
    });
    if (!kinds.some(function(k){return k[0] === T.source;})) T.source = "all";
    if (T.source !== "all") hard = hard.filter(function(t){return sourceKey(t) === T.source;});
    hard.forEach(function (t) { var n = number(t); nos[n] = (nos[n] || 0) + 1; });
    if (!nos[T.f]) T.f = "all";
    var hl = hard.filter(function (t) { return T.f === "all" || number(t) === T.f; });
    html += card("Самые трудные задачи", '<p class="adm-lead">В списке задачи с четырьмя и более ответами. Сначала идут те, где ошибались чаще всего. Фильтры действуют в пределах 60 задач из общей сводки.</p>' +
      (kinds.length > 2 ? seg("source",T.source,kinds) : "") +
      (Object.keys(nos).length > 1 ? '<div class="mist-chips" id="hardF"><button type="button" data-hf="all"' + (T.f === "all" ? ' class="on"' : "") + ">Все <i>" + hard.length + "</i></button>" +
        Object.keys(nos).sort(function (a, b) { return a - b; }).map(function (n) { return '<button type="button" data-hf="' + n + '"' + (T.f === n ? ' class="on"' : "") + ">№ " + n + " <i>" + nos[n] + "</i></button>"; }).join("") + "</div>" : "") +
      '<div class="adm-hard" id="hardL">' + (hl.length ? "" : '<p class="mute">Пока мало данных: нужны задачи хотя бы с 4 ответами.</p>') + "</div>" +
      (hl.length > T.shown ? '<button type="button" class="btn ghost mist-more" id="hardMore">Показать ещё <span>' + (Math.min(10,hl.length - T.shown)) + "</span></button>" : ""));
    pane("tasks").innerHTML = html;
    var p = pane("tasks");
    p.querySelector(".am-subj").onclick = function (e) { var b = e.target.closest("[data-v]"); if (!b || b.dataset.v === T.exam) return; T.exam = b.dataset.v; T.source = "all"; T.f = "all"; T.shown = 10; if (state.exam) { setExam(T.exam); loaded.over = 0; } drawTasks(s); };
    p.querySelectorAll(".adm-seg").forEach(function (sg) {
      sg.onclick = function (e) {
        var b = e.target.closest("[data-v]"); if (!b) return;
        if (sg.dataset.f === "source") { T.source = b.dataset.v; T.f = "all"; T.shown = 10; }
        else T.sort = b.getAttribute("data-v");
        drawTasks(s);
      };
    });
    var hf = p.querySelector("#hardF"); if (hf) hf.onclick = function (e) { var b = e.target.closest("[data-hf]"); if (b) { T.f = b.getAttribute("data-hf"); T.shown = 10; drawTasks(s); } };
    var hm = p.querySelector("#hardMore"); if (hm) hm.onclick = function () { T.shown += 10; drawTasks(s); };
    var box = p.querySelector("#hardL"), part = hl.slice(0, T.shown);
    if (!part.length) return;
    function archiveLink(t) {
      var m = /^v(5[4-9][0-9]|95[1-7]|2512)-(20|1[0-9]|[1-9])$/.exec(t.task_id);
      if (!m || t.exam !== "ege") return null;
      var l = m[1][0] === "5";
      if (!l && m[2] === "20") return null;
      return { href: ROOT + (l ? "larin/" : "egkr/") + "#t" + t.task_id, no: m[2],
        label: (l ? "Ларин · Вариант " + m[1] : m[1] === "2512" ? "ЕГКР · декабрь 2025" : "ЕГКР · Вариант " + m[1]) + " · Задание " + m[2] };
    }
    // Ссылки и числа доступны сразу. Условия подтягиваются при приближении к списку.
    var rows = part.map(function (t, i) {
      var own = t.src && t.src !== "fipi", a = pct(t.good, t.n), archive = archiveLink(t);
      var href = archive ? archive.href : exh(t.exam) + (t.exam === "rus" && t.no < 4 ? "zadaniya-1-3" : t.exam === "rus" && t.no === 27 ? "sochinenie" : t.exam === "rus" && t.no > 22 ? "zadaniya-23-26" : "zadanie-" + t.no) + "/" + (own && t.exam !== "rus" ? "analogi/" : "") + "#t" + t.task_id;
      var snip = archive ? archive.label : esc((own ? "Аналог matbank" : "Задача банка ФИПИ") + " · " + t.task_id);
      return '<a class="ah" href="' + esc(href) + '" target="_blank" rel="noopener"><span class="ah-r">' + (i + 1) + '</span><span class="ah-no">№ ' +
        (archive ? archive.no : t.no) + '</span><span class="ah-t tex" data-row="' + i + '">' + snip + "</span>" +
        '<span class="ah-s"><b class="acc ' + accCls(a) + '">' + a + "%</b>" + meter(a) + "<small>" + t.good + " из " + t.n +
        " верно · " + t.users + " " + word(t.users,"ученик","ученика","учеников") + "</small></span></a>";
    });
    box.innerHTML = rows.join("");
    function preview(node) {
      var t = part[+node.dataset.row];
      if (archiveLink(t)) return;
      taskData(t.exam,t.no).then(function (map) {
        if (!node.isConnected || !map[t.task_id]) return;
        if (map[t.task_id].s) { node.textContent = map[t.task_id].s; return; }
        var tmp = document.createElement("template");
        tmp.innerHTML = map[t.task_id].html || "";
        tmp.content.querySelectorAll(".qf, img, script, style, table.data").forEach(function (x) { x.remove(); });
        if (!tmp.content.textContent.trim()) return;
        node.replaceChildren(tmp.content);
        if (!node.querySelector("math") && !/\$|\\\(|\\\[/.test(node.textContent)) return;
        hardMath = hardMath.then(function () {
          if (node.isConnected && window.MathJax && MathJax.typesetPromise) return MathJax.typesetPromise([node]);
        }).catch(function () {});
      });
    }
    hardObserver = window.IntersectionObserver ? new IntersectionObserver(function (entries, self) {
      entries.forEach(function (e) {
        if (e.isIntersecting && e.target.isConnected) { self.unobserve(e.target); preview(e.target); }
      });
    }, { rootMargin: "200px 0px" }) : null;
    box.querySelectorAll("[data-row]").forEach(function (node) {
      if (hardObserver) hardObserver.observe(node); else preview(node);
    });
  };
  /* ---------- Приглашения ---------- */
  LOAD.refs = function () {
    wait("refs");
    api("/api/admin/refs").then(function(r){drawRefs(r); markUpdated("refs");}).catch(function (e) { fail("refs", e); });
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
      drawPlus(r[0].payments, U.all); markUpdated("plus",usersAt);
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
})();
