/* matbank: вход через VK ID / Яндекс ID, сохранение попыток, личный кабинет.
   Работает, только если в странице задан data-api (адрес server/app.py). */
(function () {
  "use strict";
  var B = document.body, API = B.getAttribute("data-api");
  if (!API) return;
  var EXAM = B.getAttribute("data-exam") || "ege";
  var ROOT = B.getAttribute("data-root") || "";
  var EXN = { ege: "ЕГЭ", oge: "ОГЭ", rus: "Русский язык" };
  function exn(k) { return EXN[k] || EXN.ege; }
  // Пока на сервере нет нового предмета, он отвечает статистикой математики. Такую не показываем,
  // а ответы по этому предмету не отправляем, чтобы ничего не перемешалось.
  function statsOf(k) {
    return api("/api/stats?exam=" + k).then(function (s) {
      if (s.exam === k) { if (k !== "ege") ss("mb-exam-" + k, "1"); return s; }
      return { exam: k, off: true, per: {}, mistakes: [], days: [], total: { tries: 0, good: 0, solved: 0 } };
    });
  }
  var examReq = {};
  function examOn(k) {
    if (k === "ege" || k === "oge" || ss("mb-exam-" + k)) return Promise.resolve(true);
    if (!examReq[k]) examReq[k] = statsOf(k).then(function (s) { if (s.off) delete examReq[k]; return !s.off; }, function (e) { delete examReq[k]; throw e; });
    return examReq[k];
  }

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { return null; }
  }
  function ss(k, v) {
    try {
      if (v === undefined) return sessionStorage.getItem(k);
      if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v);
    } catch (e) { return null; }
  }
  var token = function () { return ls("mb-token"); };
  var me = function () { try { return JSON.parse(ls("mb-user") || "null"); } catch (e) { return null; } };
  function setUser(t, u) { ls("mb-token", t); ls("mb-user", u ? JSON.stringify(u) : null); paintHeader(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function dateRu(t) { return new Date(t * 1000).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }); }
  function balls(k) { k = Math.round(k); var m = k % 10, h = k % 100; return k + (m === 1 && h !== 11 ? " балл" : m >= 2 && m <= 4 && (h < 12 || h > 14) ? " балла" : " баллов"); }

  function api(path, opt) {
    opt = opt || {};
    var h = { "Content-Type": "application/json" }, t = token();
    if (t) h.Authorization = "Bearer " + t;
    return fetch(API + path, { method: opt.method || "GET", headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401 && t && token() === t) setUser(null, null);
          if (!r.ok) { var e = new Error(j.error || "Сервер недоступен"); e.status = r.status; throw e; }
          return j;
        });
      });
  }

  /* ---------- счётчик посещений: сервер складывает только количество за день, без имён, адресов и меток ---------- */
  var visit = (function () {
    var day = new Date(Date.now() + 108e5).toISOString().slice(0, 10), v = null;
    function src() {
      var m = /[?&](?:utm_source|from)=([a-z0-9_.-]+)/i.exec(location.search), h = "";
      try { h = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch (e) {}
      var t = m ? m[1].toLowerCase() : h; if (!t || (!m && h === location.hostname)) return "direct";
      var L = [["yandex", /yandex|^ya\.ru/], ["google", /google/], ["search", /bing|duckduckgo|(^|\.)go\.mail\.ru|rambler/], ["vk", /(^|\.)vk\.(com|ru)|^vk|vkvideo/], ["tg", /telegram|^t\.me|^tg/],
        ["max", /(^|\.)max\.ru|^max$/], ["tiktok", /tiktok|^tt$/], ["youtube", /youtu/], ["dzen", /dzen|^zen/]];
      for (var i = 0; i < L.length; i++) if (L[i][1].test(t)) return L[i][0];
      return "other";
    }
    function send(k, ex) { api("/api/visit", { method: "POST", body: ex ? { k: k, ex: ex, acc: token() ? 1 : 0 } : { k: k, src: v.s, back: v.b } }).catch(function () {}); }
    // раздел предмета открыт (open) и гость в нём решал (try): по одному разу за день с одного браузера
    function mark(k) {
      var ex = B.getAttribute("data-exam"), id = k + ":" + ex; v.x = v.x || {};
      if (!ex || v.x[id] || /\bk-(admin|cabinet|doc|login|plus|news)\b/.test(B.className)) return;
      v.x[id] = 1; save(); send(k, ex);
    }
    function save() { ls("mb-visit", JSON.stringify(v)); }
    if (navigator.webdriver && !window.mbCountTest) return function () {};   // роботов не считаем
    try { v = JSON.parse(ls("mb-visit") || "null"); } catch (e) {}
    if (!v || v.d !== day) {
      v = { d: day, s: src(), b: v ? 1 : 0, w: token() ? "user" : "guest" }; save();
      if (!ls("mb-visit")) return function () {};   // память браузера закрыта: не считаем, иначе каждая страница стала бы новым человеком
      send(v.w);
    } else if (v.w === "guest" && token()) { v.w = "user"; save(); send("login"); }
    mark("open");
    return function () { if (token()) return; mark("try"); if (v.w === "guest" && !v.t) { v.t = 1; save(); send("solve"); } };
  })();

  /* ---------- пригласительная ссылка: ?r=код ---------- */
  (function () {
    var m = /[?&]r=([a-z0-9]{4,12})(?:&|$)/i.exec(location.search);
    if (!m) return;
    var code = m[1].toLowerCase();
    if (!token()) {
      ls("mb-ref", JSON.stringify({ c: code, t: Date.now() }));
      api("/api/ref/visit", { method: "POST", body: { code: code } }).catch(function () {});
    }
    try {
      var q = new URLSearchParams(location.search); q.delete("r");
      history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
    } catch (e) {}
  })();
  function refCode() {
    try { var r = JSON.parse(ls("mb-ref") || "null"); return r && Date.now() - r.t < 30 * 864e5 ? r.c : ""; } catch (e) { return ""; }
  }

  /* ---------- кнопка в шапке ---------- */
  function initials(u) { return ((u && u.name) || "?").trim().charAt(0).toUpperCase() || "?"; }
  function paintHeader() {
    var a = document.getElementById("acct"); if (!a) return;
    var u = me(), ava = a.querySelector(".acct-ava"), t = a.querySelector(".acct-t");
    if (u && token()) {
      a.href = ROOT + "kabinet/"; a.classList.add("in"); a.classList.remove("out");
      t.textContent = (u.name || "Кабинет").split(" ")[0];
      a.title = "Аккаунт"; a.setAttribute("aria-haspopup", "true"); a.setAttribute("aria-expanded", "false");
      ava.innerHTML = u.avatar ? '<img src="' + esc(u.avatar) + '" alt="" referrerpolicy="no-referrer">' : esc(initials(u));
      a.classList.toggle("plus", !!u.plus);
    } else {
      a.href = ROOT + "vhod/?next=" + encodeURIComponent(location.pathname + location.hash);
      a.classList.remove("in"); a.classList.add("out"); t.textContent = "Войти";
      a.title = "Войти: прогресс, статистика и решения"; a.removeAttribute("aria-haspopup"); ava.innerHTML = "";
      closePop();
    }
  }

  /* ---------- меню аккаунта (выпадает из кнопки в шапке) ---------- */
  var pop = null;
  function closePop() {
    if (!pop) return;
    pop.classList.remove("on");
    var a = document.getElementById("acct"); if (a) a.setAttribute("aria-expanded", "false");
    var p0 = pop; pop = null;
    setTimeout(function () { p0.remove(); }, 180);
  }
  var IC = {
    cab: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-3.6 3.8-5.8 7.5-5.8s6.7 2.2 7.5 5.8"/>',
    mist: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8h7M8.5 16h7"/><ellipse cx="12" cy="12" rx="6.2" ry="2.4" class="r"/>',
    ref: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.5-3.2 2.8-5.2 5.5-5.2s5 2 5.5 5.2"/><path d="M18 7v6M15 10h6" class="r"/>',
    adm: '<path d="M12 3.5 19 6v5.5c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    out: '<path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7M10.5 12h9m-3-3.5 3.5 3.5-3.5 3.5"/>'
  };
  function ic(k) { return '<svg class="mi" viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + "</svg>"; }
  var BADGE = '<svg class="plus-badge" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9"/><path d="M13.6 7.5h4.8v6.1h6.1v4.8h-6.1v6.1h-4.8v-6.1H7.5v-4.8h6.1z"/></svg>';
  function plusLine(u) {
    if (!u.plus) return "200 ₽ навсегда или 4 друга";
    if (u.plus_forever) return "подключён навсегда";
    if (u.plus_until * 1000 > Date.now()) return "подключён до " + new Date(u.plus_until * 1000).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
    return "включён для администратора";
  }
  function plusCard(u, cls) {
    return '<a class="' + cls + (u.plus ? " on" : "") + '" href="' + ROOT + (u.plus ? "kabinet/#cabPlus" : "plus/") + '">' + BADGE +
      "<span><b>matbank Plus</b><small>" + esc(plusLine(u)) + "</small></span>" + (u.plus ? "" : "<i>Открыть</i>") + "</a>";
  }

  function openPop(a) {
    var u = me(); if (!u) return;
    pop = document.createElement("div");
    pop.className = "acct-pop" + (u.plus ? " is-plus" : ""); pop.setAttribute("role", "menu");
    var exk = EXAM === "hub" ? "ege" : EXAM;
    pop.innerHTML =
      '<div class="ap-head"><span class="cab-ava">' + (u.avatar ? '<img src="' + esc(u.avatar) + '" alt="" referrerpolicy="no-referrer">' : esc(initials(u))) + '</span>' +
      '<div><b>' + esc(u.name || "Ученик") + (u.plus ? ' <span class="plus-chip">Plus</span>' : "") + '</b><small>' + esc(u.provider === "vk" ? "VK ID" : u.provider === "yandex" ? "Яндекс ID" : u.provider === "email" ? "вход по почте" : "аккаунт") + '</small></div></div>' +
      '<div class="ap-stats" id="apStats"><div><b>—</b><span>решено</span></div><div><b>—</b><span>верно</span></div><div><b>—</b><span>ошибок</span></div></div>' +
      plusCard(u, "ap-plus") +
      '<a role="menuitem" href="' + ROOT + 'kabinet/">' + ic("cab") + "Личный кабинет</a>" +
      '<a role="menuitem" href="' + ROOT + (u.plus ? "kabinet/#cabPlus" : "kabinet/#cabMist") + '">' + ic("mist") + 'Работа над ошибками<em id="apMist"></em></a>' +
      '<a role="menuitem" href="' + ROOT + 'kabinet/#ref">' + ic("ref") + "Пригласить друзей</a>" +
      (u.admin ? '<a role="menuitem" href="' + ROOT + 'admin/">' + ic("adm") + "Админ-панель</a>" : "") +
      '<button role="menuitem" type="button" class="ap-out">' + ic("out") + "Выйти</button>";
    document.body.appendChild(pop);
    var r = a.getBoundingClientRect();
    pop.style.top = (r.bottom + 10) + "px";
    var cw = document.documentElement.clientWidth;
    pop.style.right = (cw < 520 ? 10 : Math.max(10, cw - r.right)) + "px";
    requestAnimationFrame(function () { if (pop) pop.classList.add("on"); });
    a.setAttribute("aria-expanded", "true");
    pop.querySelector(".ap-out").addEventListener("click", function () {
      api("/api/logout", { method: "POST" }).catch(function () {}).then(function () { setUser(null, null); location.reload(); });
    });
    statsOf(exk).then(function (st) {
      var tt = st.total, el = document.getElementById("apStats"); if (!el) return;
      var v = [tt.solved, (tt.tries ? Math.round(100 * tt.good / tt.tries) : 0) + "%", st.mistakes ? st.mistakes.length : 0];
      el.querySelectorAll("b").forEach(function (b, i) { b.textContent = v[i]; });
      var am = document.getElementById("apMist"); if (am && v[2] && !u.plus) am.textContent = v[2];
      if (u.plus && !st.off) api("/api/plus/marks?exam=" + exk).then(function (j) {   // у Plus «ошибки» — задачи в работе над ошибками
        var n = (j.open || []).length, b3 = el.querySelectorAll("b")[2], am2 = document.getElementById("apMist");
        if (b3) b3.textContent = n; if (am2) am2.textContent = n || "";
      }).catch(function () {});
    }).catch(function () {});
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("#acct");
    if (a && a.classList.contains("in")) {
      e.preventDefault();
      if (pop) closePop(); else openPop(a);
      return;
    }
    if (pop && !e.target.closest(".acct-pop")) closePop();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePop(); });
  window.addEventListener("resize", closePop);
  window.addEventListener("scroll", function () { if (pop) closePop(); }, { passive: true });
  paintHeader();
  // из русского в кабинет — сразу на вкладку русского, из математики — на математику
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href*="kabinet/"]');
    if (a && EXAM !== "hub" && /\bk-(index|task|train|variant|search|egkr)\b/.test(B.className)) ls("mb-cab-exam", EXAM);
  }, true);

  /* ---------- меню-шторка: блок аккаунта ---------- */
  var dra = document.getElementById("drAcct");
  if (dra && token() && me()) {
    var u0 = me(), exk = EXAM === "hub" ? "ege" : EXAM;
    dra.classList.add("in");
    dra.innerHTML = '<div class="dr-user"><span class="cab-ava">' + (u0.avatar ? '<img src="' + esc(u0.avatar) + '" alt="" referrerpolicy="no-referrer">' : esc(initials(u0))) +
      '</span><div><b>' + esc(u0.name || "Ученик") + '</b><small id="drStat">' + exn(exk) + ' · загружаю…</small></div></div>' +
      '<div class="dr-links"><a href="' + ROOT + 'kabinet/">' + ic("cab") + 'Личный кабинет</a><a href="' + ROOT + (u0.plus ? "kabinet/#cabPlus" : "kabinet/#cabMist") + '">' + ic("mist") + "Работа над ошибками</a>" +
      plusCard(u0, "dr-plus") + "</div>";
    if (u0.plus) dra.classList.add("is-plus");
    statsOf(exk).then(function (s) {
      var tt = s.total, el = document.getElementById("drStat");
      if (el) el.textContent = exn(exk) + " · решено " + tt.solved + " · верно " + (tt.tries ? Math.round(100 * tt.good / tt.tries) : 0) + "%" +
        (s.mistakes && s.mistakes.length ? " · ошибок " + s.mistakes.length : "");
    }).catch(function () {});
  }

  /* ---------- попытки решения ---------- */
  function mark(art, ok) {
    art.classList.remove("done-ok", "done-bad");
    art.classList.add(ok ? "done-ok" : "done-bad");
    var idx = art.querySelector(".idx");
    if (idx) idx.setAttribute("data-mark", ok ? "решено верно" : "была ошибка");
    if (chips.length) { clearTimeout(chipT); chipT = setTimeout(drawChips, 30); }
  }
  // русский язык: номера текстов вверху страницы показывают, что уже решено
  var chips = document.querySelectorAll(".ru-nav a.pill"), chipT = 0;
  function drawChips() {
    var full = 0;
    chips.forEach(function (c) {
      var set = document.getElementById(c.getAttribute("href").slice(1)); if (!set) return;
      var n = set.querySelectorAll("article.task").length, ok = set.querySelectorAll("article.task.done-ok").length, bad = set.querySelectorAll("article.task.done-bad").length;
      var st = bad ? "has-bad" : ok && ok === n ? "is-ok" : ok ? "is-part" : "";
      if (st === "is-ok") full++;
      c.classList.remove("has-bad", "is-ok", "is-part"); if (st) c.classList.add(st);
      if (!c.hasAttribute("data-t")) c.setAttribute("data-t", c.title || c.textContent);
      var t = c.getAttribute("data-t"), say = bad ? "верно " + ok + " из " + n + ", есть ошибка" : st === "is-ok" ? "решено всё" : ok ? "верно " + ok + " из " + n : "";
      c.title = t + (say ? " — " + say : "");
      if (say) c.setAttribute("aria-label", c.textContent + ", " + say); else c.removeAttribute("aria-label");
    });
    var cnt = document.querySelector(".page-head .count");
    if (cnt) {
      var b = cnt.querySelector(".ru-full"); if (!b) { b = document.createElement("span"); b.className = "ru-full"; cnt.appendChild(b); }
      b.textContent = full ? " · решено полностью: " + full : "";
    }
  }
  var hinted = false;
  document.addEventListener("mb:check", function (e) {
    var art = e.target.closest ? e.target.closest(".task") : null;
    if (!art) return;
    visit();
    var ln = +art.getAttribute("data-no"), mix = taskList || /\bk-(train|variant)\b/.test(B.className);   // из подборки ведём на страницу номера
    if (ln) ls("mb-last-" + EXAM, JSON.stringify({ no: ln, id: art.id.replace(/^t/, ""), p: mix ? "" : location.pathname, u: (me() || {}).id || 0, t: Math.round(Date.now() / 1000) }));
    if (!token()) {
      var cnt = (+ss("mb-cnt") || 0) + 1; ss("mb-cnt", String(cnt));
      if (cnt > 2 && !hinted && !ss("mb-hint")) { hinted = true; ss("mb-hint", "1"); toast('Войдите, чтобы сайт запоминал решённые задачи. <a href="' + ROOT + "vhod/?next=" + encodeURIComponent(location.pathname + "#" + art.id) + '">Войти</a>'); }
      return;
    }
    var no = +art.getAttribute("data-no");
    if (!no) return;
    var tid = art.id.replace(/^t/, ""), retry = ss("mb-retry") === tid;
    if (retry) ss("mb-retry", null);   // «Решить заново»: засчитывается только первый ответ
    examOn(EXAM).then(function (on) {
      if (!on) throw Error("off");
      return api("/api/attempt", { method: "POST", body: { exam: EXAM, no: no, task_id: tid, ok: e.detail.ok, retry: retry,
      answer: e.detail.answer, src: art.getAttribute("data-src") || "fipi" } }); })
      .then(function () {
        if (taskUser !== token()) return;
        recent[tid] = e.detail.ok ? 1 : 0;
        mark(art, e.detail.ok);
      }).catch(function () {});
  });

  // «Решить заново» из работы над ошибками: первый ответ на эту задачу — новый подход
  document.addEventListener("click", function (e) {
    var m = e.target.closest && e.target.closest("a.mist[data-id]");
    if (m) ss("mb-retry", m.getAttribute("data-id"));
  });

  // Plus: кнопка «Трудная» — ученик сам добавляет задачу в работу над ошибками
  var marks = null;
  var FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4.5M6 5h10.5l-2 4 2 4H6"/></svg>';
  function hardBtns(root) {
    if (!marks) return;
    var list = root.matches && root.matches("article.task[data-no]") ? [root] : root.querySelectorAll("article.task[data-no]");
    list.forEach(function (a) {
      var tools = a.querySelector(".tools"); if (!tools) return;
      var b = tools.querySelector(".hard-btn"), id = a.id.replace(/^t/, "");
      if (!b) {
        b = document.createElement("button"); b.type = "button"; b.className = "pill hard-btn";
        b.title = "Добавить задачу в работу над ошибками matbank Plus";
        var rep = tools.querySelector(".report"); tools.insertBefore(b, rep);
      }
      var on = marks.marked.indexOf(id) >= 0, open = marks.open.indexOf(id) >= 0;
      var st = on ? "on" : open ? "open" : "off";
      if (b.getAttribute("data-st") === st) return;   // без лишних изменений DOM — иначе наблюдатель зациклится
      b.setAttribute("data-st", st);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("in-list", open && !on);
      b.innerHTML = FLAG + (on ? "Трудная" : open ? "В работе над ошибками" : "Отметить трудной");
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".hard-btn"); if (!b || !marks) return;
    var a = b.closest("article.task"), id = a.id.replace(/^t/, ""), on = b.getAttribute("aria-pressed") !== "true";
    b.disabled = true;
    examOn(EXAM).then(function (ok) {
      if (!ok) throw Error("Отметки по этому предмету ещё подключаются");
      return api("/api/mark", { method: "POST", body: { exam: EXAM, no: +a.getAttribute("data-no"), task_id: id, src: a.getAttribute("data-src") || "fipi", on: on } });
    })
      .then(function () {
        var i = marks.marked.indexOf(id);
        if (on && i < 0) { marks.marked.push(id); if (marks.open.indexOf(id) < 0) marks.open.push(id); }
        if (!on && i >= 0) marks.marked.splice(i, 1);
        hardBtns(a);
        toast(on ? 'Задача в работе над ошибками. Решите её заново позже — уберём, когда ответите верно с первого раза. <a href="' + ROOT + 'kabinet/#cabPlus">Открыть</a>' : "Отметка снята.");
      }).catch(function (er) { toast(esc(er.message)); }).then(function () { b.disabled = false; });
  });
  // Наблюдаем только за списками, где задачи меняются без перезагрузки.
  // Формулы, кнопки и черновики не должны запускать повторный обход всего документа.
  var taskList = document.querySelector("#variant, #trList, #sList, #taskList");
  var taskUser = token(), progress, recent = Object.create(null);
  if (taskUser && EXAM !== "hub" && (taskList || document.querySelector("article.task[data-no]"))) {
    examOn(EXAM).then(function (on) { return on ? api("/api/plus/marks?exam=" + EXAM) : {}; }).then(function (j) {
      if (!j.plus || token() !== taskUser) return;
      marks = j; hardBtns(document);
    }).catch(function () {});
  }

  function progressForPage(no) {
    if (!progress) {
      progress = examOn(EXAM).then(function (on) { return on ? api("/api/solved?exam=" + EXAM + (no ? "&no=" + no : "")) : {}; })
        .then(function (j) { return j.solved || {}; })
        .catch(function () { progress = null; return {}; });
    }
    return progress;
  }
  function markTasks(articles, no) {
    if (!articles.length || token() !== taskUser) return;
    progressForPage(no).then(function (solved) {
      if (token() !== taskUser) return;
      articles.forEach(function (a) {
        if (!a.isConnected) return;
        var id = a.id.replace(/^t/, "");
        var value = recent[id] !== undefined ? recent[id] : solved[id];
        if (value !== undefined) mark(a, value === 1);
      });
    });
  }
  if (taskUser) {
    if (taskList) {
      markTasks(taskList.querySelectorAll("article.task"));
      new MutationObserver(function (records) {
        var added = [];
        records.forEach(function (m) {
          if (m.target !== taskList && !m.target.classList.contains("vslot")) return;
          m.addedNodes.forEach(function (el) {
            if (el.nodeType !== 1) return;
            var a = el.matches(".vslot") ? el.querySelector("article.task") : el;
            if (a && a.matches("article.task")) { added.push(a); hardBtns(a); }
          });
        });
        markTasks(added);
      }).observe(taskList, { childList: true, subtree: taskList.id === "variant" });
    } else {
      var examArchive = document.body.classList.contains("k-egkr");
      var multi = examArchive || B.classList.contains("k-multi");   // на странице задания с разными номерами
      var arts = document.querySelectorAll(examArchive ? "article.task[data-no]" : "section.doc article.task[data-no]");
      if (arts.length) markTasks(arts, multi ? null : arts[0].getAttribute("data-no"));
    }
  }

  // прогресс по номеру: числитель и знаменатель — из одного набора. n — сколько задач в этом наборе:
  // у математики это банк ФИПИ, у русского — все задания номера вместе с аналогами
  function prog(p, n, exam) {
    var all = exam === "rus", done = all ? p.solved : p.fipi;
    if (done == null || done > n) return { n: p.solved, text: "решено " + p.solved, bar: null, own: 0 };   // разбивки нет: полосу не рисуем, чтобы не обманывать
    var w = done ? Math.max(2, Math.floor(100 * done / n)) : 0;
    return { n: done, text: (all ? "решено " : "ФИПИ · ") + done + " из " + n, bar: w, own: all ? 0 : p.own || 0 };
  }

  // общая главная: прогресс на плитках выбранного экзамена
  var hubCache = {};
  document.addEventListener("mb:hub", function (ev) {
    if (!token()) return;
    var k = ev.detail.exam;
    (hubCache[k] ? Promise.resolve(hubCache[k]) : statsOf(k).then(function (s) { hubCache[k] = s; return s; }))
      .then(function (s) {
        document.querySelectorAll(".hb-n[data-no]").forEach(function (t) {
          var p = s.per[t.getAttribute("data-no")], n = +t.getAttribute("data-n");
          if (!p || !n || t.querySelector(".hb-p")) return;
          var g = prog(p, n, k);
          if (g.bar != null) t.insertAdjacentHTML("beforeend", '<span class="hb-p" title="' + g.text + '"><s style="width:' + g.bar + '%"></s></span>');
        });
      }).catch(function () {});
  });

  // главная экзамена: «Продолжить» с того места, где остановились
  function resume(s) {
    var hero = document.querySelector("body.k-index .card.hero"); if (!hero) return;
    var l = null, old = document.getElementById("resume"), uid = (me() || {}).id || 0;
    try { l = JSON.parse(ls("mb-last-" + EXAM) || "null"); } catch (e) {}
    if (l && token() && (l.u || 0) !== uid) l = null;   // на общем компьютере чужое место не показываем
    if (s && s.last && (!l || s.last.at > l.t + 120)) l = { no: s.last.no, id: s.last.id, p: "", t: s.last.at };
    var tile = null;
    if (l) document.querySelectorAll(".tile[data-no]").forEach(function (t) { if ((t.getAttribute("data-nos") || t.getAttribute("data-no")).split(",").indexOf(String(l.no)) >= 0) tile = t; });
    var open = tile && tile.querySelector(".open"), nm = tile && tile.querySelector(".name");
    var href = !l || !/^[\w-]+$/.test(l.id) ? "" : /^\/[\w\/-]+\/$/.test(l.p || "") ? l.p : open ? open.getAttribute("href") : "";
    if (!href) { if (old) old.remove(); return; }
    var bad = s && s.mistakes ? s.mistakes.length : 0, el = old || document.createElement("section"); el.id = "resume"; el.className = "card resume";
    el.innerHTML = '<div><b>№ ' + (+l.no) + (nm ? " · " + esc(nm.textContent.trim()) : "") + '</b><span>Последнее задание</span></div><div class="resume-a">' +
      (bad ? '<a class="btn ghost" href="' + ROOT + 'kabinet/#cabMist">Разобрать ' + bad + " " + (bad % 10 === 1 && bad % 100 !== 11 ? "ошибку" : bad % 10 >= 2 && bad % 10 <= 4 && (bad % 100 < 12 || bad % 100 > 14) ? "ошибки" : "ошибок") + "</a>" : "") + '<a class="btn" href="' + esc(href) + "#t" + esc(l.id) + '">Продолжить</a></div>';
    if (!old) hero.insertAdjacentElement("afterend", el);
  }
  resume(null);

  // главная экзамена: на плитках номеров — сколько уже решено
  var tiles = document.querySelectorAll(".tile[data-no]");
  if (tiles.length && token()) {
    statsOf(EXAM).then(function (s) {
      if (!s.off) resume(s);
      tiles.forEach(function (t) {
        var p = null, n = +t.getAttribute("data-n");
        (t.getAttribute("data-nos") || t.getAttribute("data-no")).split(",").forEach(function (k) { var x = s.per[k]; if (x) p = { solved: (p ? p.solved : 0) + x.solved, fipi: x.fipi, own: x.own }; });
        if (!p || !n) return;
        var g = prog(p, n, EXAM);
        t.querySelector(".count").insertAdjacentHTML("beforeend", '<span class="tile-done">' + g.text + "</span>" +
          (g.bar == null ? "" : '<span class="tile-prog" aria-hidden="true"><s style="width:' + g.bar + '%"></s></span>') +
          (g.own ? '<span class="tile-own" aria-label="Решено аналогов: ' + g.own + '">Аналоги · ' + g.own + "</span>" : ""));
      });
    }).catch(function () {});
  }

  function toast(html) {
    var t = document.createElement("div");
    t.className = "toast"; t.innerHTML = html + '<button type="button" aria-label="Закрыть">×</button>';
    document.body.appendChild(t);
    t.querySelector("button").onclick = function () { t.remove(); };
    setTimeout(function () { t.classList.add("on"); }, 20);
    setTimeout(function () { t.remove(); }, 9000);
  }

  if (ss("mb-flash")) { var fl = ss("mb-flash"); ss("mb-flash", null); setTimeout(function () { toast(fl); }, 400); }

  /* ---------- страница входа и регистрации ---------- */
  var login = document.getElementById("login");
  if (login) {
    var msg = document.getElementById("authMsg"), cfg = null;
    var q = new URLSearchParams(location.search);
    var say = function (t, bad) { msg.textContent = t || ""; msg.className = "auth-msg" + (bad ? " bad" : t ? " ok" : ""); };
    var nextUrl = function () {
      var n = q.get("next") || ss("mb-next") || "";
      return /^\/[^\/]/.test(n) || n === "/" ? n : ROOT + "kabinet/";
    };
    var views = login.querySelectorAll(".au-view");
    var show = function (v) {
      views.forEach(function (x) { x.hidden = x.getAttribute("data-v") !== v; });
      say("");
      var f = login.querySelector('.au-view[data-v="' + v + '"] input:not([type=checkbox]):not([readonly])');
      if (f && window.innerWidth > 720) setTimeout(function () { f.focus(); }, 30);
    };
    var consentOk = function (scope) {
      var box = (scope || login).querySelector("[data-consent]");
      if (!box) return true;
      var ok = [].every.call(box.querySelectorAll("input"), function (i) { return i.checked; });
      if (!ok) {
        box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
        say("Отметьте оба пункта: соглашение и согласие на обработку данных.", true);
      }
      return ok;
    };
    var busy = function (btn, on, text) {
      if (!btn) return;
      if (on) { btn.dataset.t = btn.textContent; btn.textContent = text || "Подождите…"; btn.disabled = true; }
      else { btn.textContent = btn.dataset.t || btn.textContent; btn.disabled = false; }
    };
    var isMail = function (v) { return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v); };

    // глазик в поле пароля
    login.addEventListener("click", function (e) {
      var eye = e.target.closest("[data-eye]");
      if (eye) { var inp = eye.parentNode.querySelector("input"); inp.type = inp.type === "password" ? "text" : "password"; eye.classList.toggle("on"); return; }
      var go = e.target.closest("[data-go]");
      if (go) {
        var v = go.getAttribute("data-go"), em = document.getElementById("fIn").email.value;
        if ((v === "up" || v === "forgot") && em) login.querySelector('[data-v="' + v + '"] input[name=email]').value = em;
        show(v); return;
      }
      var dev = e.target.closest(".au-dev");
      if (dev && cfg) { var nm = prompt("Имя для тестового входа:", "Тестовый ученик"); if (nm) finish("dev", { name: nm }); }
    });

    if (token() && me() && !q.get("code") && !q.get("t")) { location.replace(nextUrl()); return; }
    if (q.get("next")) ss("mb-next", q.get("next"));

    api("/api/config").then(function (c) {
      cfg = c;
      var recovery = document.getElementById("authRecovery");
      if (recovery) recovery.textContent = c.email
        ? "После обновления сервера войдите заново. Если входите по почте, рекомендуем сменить пароль через «Забыли пароль?»."
        : "Вход по почте временно недоступен. Если вы регистрировались по почте, дождитесь восстановления этого способа входа, чтобы не создать второй аккаунт.";
      login.querySelectorAll(".prov").forEach(function (b) { b.hidden = !c[b.getAttribute("data-p")]; });
      var anyProv = !!login.querySelector(".prov:not([hidden])");
      document.getElementById("providers").hidden = !anyProv;
      document.getElementById("fIn").hidden = document.getElementById("auUp").hidden = !c.email;
      document.getElementById("auOr").hidden = !c.email || !anyProv;
      login.querySelector(".au-dev").hidden = !c.dev;
      if (c.email && c.email_domains && c.email_domains !== "*") {
        login.querySelector("[data-domains]").textContent = "Подойдёт почта Яндекса, Mail.ru или Рамблера. Пришлём письмо со ссылкой, по ней вы придумаете пароль.";
      }
      if (!c.vk && !c.yandex && !c.email && !c.dev) say("Вход временно недоступен.", true);
    }).catch(function () { say("Сервер входа недоступен. Попробуйте позже.", true); });

    var b64url = function (buf) {
      return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    };
    var rnd = function (n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a); };

    var done = function (j) {
      setUser(j.token, j.user);
      ls("mb-ref", null);
      if (j.ref) ss("mb-flash", "Вы пришли по приглашению друга — дарим <b>" + j.ref.days + " дней matbank Plus</b>. <a href=\"" + ROOT + "kabinet/\">Открыть кабинет</a>");
      var n = nextUrl(); ss("mb-next", null);
      location.replace(n);
    };
    var finish = function (p, body) {
      body.consent = true;
      if (refCode()) body.ref = refCode();
      say("Входим…");
      return api("/api/auth/" + p, { method: "POST", body: body }).then(done)
        .catch(function (err) { say(err.message, true); });
    };

    // VK ID и Яндекс ID
    document.getElementById("providers").addEventListener("click", function (e) {
      var b = e.target.closest(".prov"); if (!b || b.disabled || !cfg) return;
      var p = b.getAttribute("data-p");
      if (ls("mb-consent") === "1") { startProv(p); return; }
      pendingProv = p;
      login.querySelector("[data-pname]").textContent = p === "vk" ? "VK" : "Яндекса";
      login.querySelector("[data-consent-go]").textContent = "Продолжить с " + (p === "vk" ? "VK ID" : "Яндекс ID");
      show("consent");
    });
    var pendingProv = null;
    login.querySelector("[data-consent-go]").addEventListener("click", function () {
      if (!pendingProv || !consentOk(login.querySelector('[data-v="consent"]'))) return;
      ls("mb-consent", "1"); startProv(pendingProv);
    });
    var startProv = function (p) {
      var state = rnd(16), verifier = rnd(48);
      ss("mb-oauth", JSON.stringify({ p: p, state: state, verifier: verifier }));
      if (p === "yandex") {
        location.href = "https://oauth.yandex.ru/authorize?" + new URLSearchParams({ response_type: "code", client_id: cfg.yandex,
          redirect_uri: cfg.redirect, state: state, force_confirm: "no" }).toString();
        return;
      }
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)).then(function (h) {
        location.href = "https://id.vk.com/authorize?" + new URLSearchParams({ response_type: "code", client_id: cfg.vk,
          redirect_uri: cfg.redirect, state: state, code_challenge: b64url(h), code_challenge_method: "S256",
          scope: "vkid.personal_info" }).toString();
      });
    };

    // вход по почте и паролю
    document.getElementById("fIn").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, em = f.email.value.trim(), pw = f.password.value, btn = f.querySelector(".au-go");
      if (!isMail(em)) { say("Проверьте адрес почты.", true); f.email.focus(); return; }
      if (!pw) { say("Введите пароль.", true); f.password.focus(); return; }
      busy(btn, true, "Входим…");
      api("/api/auth/email", { method: "POST", body: { email: em, password: pw } }).then(done)
        .catch(function (err) { busy(btn, false); say(err.message, true); });
    });

    // письмо со ссылкой: регистрация и «забыли пароль»
    var sentTo = "", timer = null;
    var resendBtn = login.querySelector("[data-resend]");
    var countdown = function () {
      var left = 60; resendBtn.disabled = true; clearInterval(timer);
      timer = setInterval(function () {
        left--; resendBtn.textContent = left > 0 ? "Отправить ещё раз · " + left : "Отправить ещё раз";
        if (left <= 0) { clearInterval(timer); resendBtn.disabled = false; }
      }, 1000);
    };
    var sendLink = function (em, btn) {
      if (!isMail(em)) { say("Проверьте адрес почты.", true); return; }
      busy(btn, true, "Отправляем…");
      api("/api/email/start", { method: "POST", body: { email: em } }).then(function () {
        busy(btn, false); sentTo = em;
        login.querySelectorAll('[data-v="sent"] [data-email]').forEach(function (x) { x.textContent = em; });
        show("sent"); countdown();
      }).catch(function (err) { busy(btn, false); say(err.message, true); });
    };
    document.getElementById("fUp").addEventListener("submit", function (e) {
      e.preventDefault(); sendLink(e.target.email.value.trim(), e.target.querySelector(".au-go"));
    });
    document.getElementById("fForgot").addEventListener("submit", function (e) {
      e.preventDefault(); sendLink(e.target.email.value.trim(), e.target.querySelector(".au-go"));
    });
    resendBtn.addEventListener("click", function () { if (sentTo) sendLink(sentTo, resendBtn); });

    // по ссылке из письма: ?t=…
    var fSet = document.getElementById("fSet");
    var meter = function () {
      var v = fSet.password.value, sc = 0;
      if (v.length >= 8) sc++; if (v.length >= 12) sc++;
      if (/[a-zа-я]/i.test(v) && /\d/.test(v)) sc++; if (/[^a-zа-я0-9]/i.test(v) || /[A-ZА-Я]/.test(v)) sc++;
      var w = ["", "слабый", "нормальный", "хороший", "отличный"][sc] || "";
      fSet.querySelector(".au-meter").className = "au-meter m" + sc;
      fSet.querySelector(".au-mtext").textContent = v ? "Пароль: " + (w || "слишком короткий") : "Не короче 8 символов, буквы и цифры";
    };
    fSet.password.addEventListener("input", meter);
    var linkT = q.get("t");
    if (linkT) {
      history.replaceState(null, "", location.pathname);
      show("set");
      fSet.querySelector("[data-set-b]").disabled = true;
      api("/api/email/link?t=" + encodeURIComponent(linkT)).then(function (j) {
        login.querySelector('[data-v="set"] [data-email]').textContent = (j.exists ? "Для аккаунта " : "Аккаунт для ") + j.email;
        fSet.dataset.exists = j.exists ? "1" : "";
        login.querySelector("[data-set-h]").textContent = j.exists ? "Новый пароль" : "Создание аккаунта";
        fSet.querySelector("[data-set-b]").textContent = j.exists ? "Сохранить и войти" : "Создать аккаунт";
        fSet.querySelectorAll("[data-new]").forEach(function (x) { x.hidden = !!j.exists; });
        fSet.querySelector("[data-set-b]").disabled = false;
      }).catch(function (err) {
        show("main"); say(err.message, true);
      });
    }
    fSet.addEventListener("submit", function (e) {
      e.preventDefault();
      var pw = fSet.password.value, btn = fSet.querySelector("[data-set-b]"), isNew = !fSet.dataset.exists;
      if (pw.length < 8) { say("Пароль — не короче 8 символов.", true); fSet.password.focus(); return; }
      if (pw !== fSet.password2.value) { say("Пароли не совпадают.", true); fSet.password2.focus(); return; }
      if (isNew && !consentOk(fSet)) return;
      busy(btn, true, isNew ? "Создаём аккаунт…" : "Сохраняем…");
      api("/api/email/finish", { method: "POST", body: { t: linkT, password: pw, name: fSet.name.value.trim(), consent: isNew } })
        .then(done).catch(function (err) { busy(btn, false); say(err.message, true); });
    });

    // возврат от VK или Яндекса: ?code=…&state=…
    if (q.get("code") || q.get("error")) {
      var st = null; try { st = JSON.parse(ss("mb-oauth") || "null"); } catch (e2) {}
      ss("mb-oauth", null);
      history.replaceState(null, "", location.pathname);
      if (q.get("error")) say("Вход отменён.", true);
      else if (!st || st.state !== q.get("state")) say("Не удалось войти: устаревшая ссылка. Попробуйте ещё раз.", true);
      else finish(st.p, { code: q.get("code"), state: q.get("state"), verifier: st.verifier, device_id: q.get("device_id") || "" });
    }
  }

  /* ---------- личный кабинет ---------- */
  var cab = document.getElementById("cabinet");
  if (cab) {
    if (!token()) { location.replace(ROOT + "vhod/?next=" + encodeURIComponent(location.pathname)); return; }
    var exams = JSON.parse(cab.getAttribute("data-exams"));
    var cur = ls("mb-cab-exam") || "ege";
    if (!exams.some(function (x) { return x.key === cur; })) cur = exams[0].key;
    var body = document.getElementById("cabBody");
    var word = function (n, a, b, c) { n = Math.abs(n); var x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c; };
    var ymd = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
    var pct = function (a, b) { return b ? Math.round(100 * a / b) : 0; };

    var pfMsg = document.getElementById("pfMsg");
    var pfSay = function (t, bad) { pfMsg.textContent = t || ""; pfMsg.className = "auth-msg" + (bad ? " bad" : t ? " ok" : ""); if (t && !bad) setTimeout(function () { if (pfMsg.textContent === t) pfSay(""); }, 3500); };
    var PROV = { vk: "через VK ID", yandex: "через Яндекс ID", email: "по почте и паролю", dev: "тестовый вход" };
    var prof = document.getElementById("cabProf");
    var closeEdit = function (row) {
      (row ? [row] : prof.querySelectorAll("[data-edit]")).forEach(function (r) {
        r.classList.remove("open"); r.querySelector("form").hidden = true; r.querySelector("[data-show]").hidden = false;
      });
    };
    prof.addEventListener("click", function (e) {
      var o = e.target.closest("[data-open]"), c = e.target.closest("[data-cancel]");
      if (o) {
        var row = o.closest("[data-edit]"); closeEdit();
        row.classList.add("open"); row.querySelector("form").hidden = false; row.querySelector("[data-show]").hidden = true;
        row.querySelector("input").focus();
      }
      if (c) { var r2 = c.closest("[data-edit]"); r2.querySelector("form").reset(); closeEdit(r2); }
    });
    var paintProfile = function (u) {
      ls("mb-user", JSON.stringify(u)); paintHeader();
      document.getElementById("cabName").textContent = u.name ? "Привет, " + u.name + "!" : "Личный кабинет";
      var avaHtml = u.avatar ? '<img src="' + esc(u.avatar) + '" alt="" referrerpolicy="no-referrer">' : esc(initials(u));
      document.getElementById("cabAva").innerHTML = avaHtml;
      document.getElementById("pfAva").innerHTML = avaHtml;
      document.getElementById("pfAvaDel").hidden = !u.own_avatar;
      document.getElementById("pfName").name.value = u.name || "";
      document.getElementById("pfNameV").textContent = u.name || "Не указано";
      var d = new Date(u.since * 1000);
      document.getElementById("pfInfo").textContent = (PROV[u.provider] || u.provider) + ", с " +
        d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
      document.getElementById("pfMailRow").hidden = !u.email;
      document.getElementById("pfMail").textContent = u.email || "";
      document.getElementById("pfPassRow").hidden = u.provider !== "email";
      document.getElementById("pfId").textContent = u.id;
      var pp = document.getElementById("pfPlus");
      pp.innerHTML = u.plus ? '<span class="plus-chip">Plus</span> ' + (u.plus_forever ? "навсегда" : u.plus_until * 1000 > Date.now() ? "активен до " + esc(dateRu(u.plus_until)) : "включён для администратора")
        : 'не подключён · <a href="' + ROOT + 'plus/">Подключить</a>';
      cab.classList.toggle("is-plus", !!u.plus);
      var hi = document.getElementById("cabName");
      if (u.plus && !hi.querySelector(".plus-chip")) hi.insertAdjacentHTML("beforeend", ' <span class="plus-chip">Plus</span>');
    };
    document.getElementById("pfName").addEventListener("submit", function (e) {
      e.preventDefault();
      api("/api/me", { method: "POST", body: { name: e.target.name.value } }).then(function (j) { paintProfile(j.user); closeEdit(); pfSay("Имя сохранено"); })
        .catch(function (err) { pfSay(err.message, true); });
    });
    document.getElementById("pfPass").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      api("/api/me/password", { method: "POST", body: { old: f.old.value, new: f["new"].value } }).then(function () {
        f.reset(); closeEdit(); pfSay("Пароль изменён. На других устройствах нужно будет войти заново.");
      }).catch(function (err) { pfSay(err.message, true); });
    });
    // фото: обрезаем по центру в квадрат 256×256 и сжимаем в JPEG прямо в браузере
    document.getElementById("pfFile").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0]; e.target.value = "";
      if (!file) return;
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { pfSay("Нужна картинка JPEG, PNG или WebP.", true); return; }
      if (file.size > 15e6) { pfSay("Файл слишком большой (больше 15 МБ).", true); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var side = Math.min(img.width, img.height), cv = document.createElement("canvas");
        cv.width = cv.height = 256;
        var cx = cv.getContext("2d");
        cx.fillStyle = "#fff"; cx.fillRect(0, 0, 256, 256);
        cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
        URL.revokeObjectURL(url);
        pfSay("Загружаем фото…");
        api("/api/me/avatar", { method: "POST", body: { data: cv.toDataURL("image/jpeg", 0.86) } })
          .then(function (j) { paintProfile(j.user); pfSay("Фото обновлено"); })
          .catch(function (err) { pfSay(err.message, true); });
      };
      img.onerror = function () { pfSay("Не получилось открыть картинку.", true); };
      img.src = url;
    });
    document.getElementById("pfAvaDel").addEventListener("click", function () {
      api("/api/me/avatar", { method: "DELETE" }).then(function (j) { paintProfile(j.user); pfSay("Фото убрано"); })
        .catch(function (err) { pfSay(err.message, true); });
    });

    api("/api/me").then(function (j) {
      var u = j.user; paintProfile(u);
      var d = new Date(u.since * 1000);
      document.getElementById("cabSince").textContent = "Вход " + (PROV[u.provider] || u.provider) +
        " · с " + d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
      ls("mb-user", JSON.stringify(u)); paintHeader();
      loadPlus(u); loadRef();
    }).catch(function () {});

    /* ---------- приглашения ---------- */
    var refBox = document.getElementById("cabRef");
    var dni = function (k) { var m = k % 10, h = k % 100; return k + (m === 1 && h !== 11 ? " день" : m >= 2 && m <= 4 && (h < 12 || h > 14) ? " дня" : " дней"); };
    var loadRef = function () {
      if (!refBox) return;
      api("/api/ref").then(function (r) {
        var rr = r.rules;
        var list = r.recent.length ? '<ul class="ref-list">' + r.recent.map(function (x) {
          return "<li><b>" + esc(x.name) + "</b><span>" + esc(dateRu(x.at)) + "</span><i>" + (x.paid ? "засчитан" : "сверх лимита дня") + "</i></li>";
        }).join("") + "</ul>" : '<p class="cab-note">Пока никто не пришёл. Отправьте ссылку однокласснику или в чат класса.</p>';
        var got = Math.min(r.counted, rr.goal), steps = "";
        for (var i = 0; i < rr.goal; i++) steps += "<i" + (i < got ? ' class="on"' : "") + "></i>";
        refBox.innerHTML = '<section class="card cab-sec ref-sec" id="ref"><h2>Пригласить друзей</h2>' +
          (r.forever ? '<p class="ref-lead ref-done"><span class="plus-chip">Plus</span> Готово: ' + r.counted + (r.counted % 10 >= 2 && r.counted % 10 <= 4 && (r.counted % 100 < 12 || r.counted % 100 > 14) ? " друга пришли" : " друзей пришли") + " по вашей ссылке, Plus открыт <b>навсегда</b>. Приглашайте дальше — друзья получат по " + dni(rr.new_days) + " Plus.</p>"
            : '<p class="ref-lead">Пригласите <b>' + rr.goal + " друзей</b> — и matbank Plus откроется <b>навсегда</b>, бесплатно. Друг должен зайти по вашей ссылке и войти через Яндекс ID; он сам получит " + dni(rr.new_days) + " Plus в подарок.</p>" +
              '<div class="ref-prog"><div class="ref-steps">' + steps + "</div><span><b>" + got + " из " + rr.goal + "</b> " + (rr.goal - got === 1 ? "— остался один друг" : "друзей") + "</span></div>") +
          '<div class="ref-link"><input id="refUrl" readonly value="' + esc(r.link) + '" aria-label="Ваша ссылка">' +
          '<button class="btn plus" type="button" id="refCopy">Скопировать</button>' +
          (navigator.share ? '<button class="btn ghost" type="button" id="refShare">Поделиться</button>' : "") + "</div>" +
          '<div class="ref-stats"><div><b>' + r.visits + "</b><span>перешли по ссылке</span></div><div><b>" + r.invited +
          "</b><span>зарегистрировались через Яндекс</span></div><div><b>" + (r.forever ? "∞" : Math.max(rr.goal - got, 0)) + "</b><span>" + (r.forever ? "Plus навсегда" : "осталось до Plus навсегда") + "</span></div></div>" +
          list +
          '<p class="cab-note">Засчитываются только новые аккаунты через Яндекс ID: регистрация по почте не считается. За сутки засчитывается до ' + rr.cap + " друзей. Ссылка действует 30 дней с момента перехода.</p></section>";
        var inp = document.getElementById("refUrl");
        inp.addEventListener("focus", function () { inp.select(); });
        document.getElementById("refCopy").onclick = function () {
          var b = this, ok = function () { b.textContent = "Скопировано"; setTimeout(function () { b.textContent = "Скопировать"; }, 1800); };
          if (navigator.clipboard) navigator.clipboard.writeText(r.link).then(ok, function () { inp.select(); document.execCommand("copy"); ok(); });
          else { inp.select(); document.execCommand("copy"); ok(); }
        };
        var sh = document.getElementById("refShare");
        if (sh) sh.onclick = function () { navigator.share({ title: "matbank — банк задач ЕГЭ", text: "Решаю ЕГЭ по математике на matbank — заходи по ссылке, получишь " + dni(rr.new_days) + " Plus в подарок:", url: r.link }).catch(function () {}); };
        if (location.hash === "#ref") document.getElementById("ref").scrollIntoView();
      }).catch(function () {});
    };

    /* ---------- разделы кабинета: Обзор · Ошибки · По номерам · Варианты ---------- */
    var views = document.getElementById("cabViews");
    var showView = function (v, scroll) {
      if (!views) return;
      views.querySelectorAll("button").forEach(function (b) { var on = b.getAttribute("data-v") === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      document.querySelectorAll(".cab-pane").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== v; });
      ss("mb-cab-view", v);
      if (scroll) { var top = views.getBoundingClientRect().top + window.scrollY - 90; if (window.scrollY > top) window.scrollTo(0, Math.max(0, top)); }
      if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([document.querySelector('.cab-pane[data-pane="' + v + '"]')]).catch(function () {});
    };
    if (views) views.addEventListener("click", function (e) { var b = e.target.closest("button[data-v]"); if (b) showView(b.getAttribute("data-v"), true); });
    document.addEventListener("click", function (e) { var a = e.target.closest("[data-goview]"); if (a) { e.preventDefault(); showView(a.getAttribute("data-goview"), true); } });
    var mistCount = function (n) { var i = document.getElementById("cvMist"); if (i) { i.textContent = n; i.hidden = !n; } };
    // список задач с фильтром по номерам и «Показать ещё»: страница не растягивается на километр
    var PAGE = 8;
    var listUI = function (box, rows) {
      if (!box) return;
      var f = "all", shown = PAGE, byNo = {}, order = [];
      rows.forEach(function (r) { if (!byNo[r.no]) { byNo[r.no] = 0; order.push(r.no); } byNo[r.no]++; });
      order.sort(function (a, b) { return (parseFloat(a) || 0) - (parseFloat(b) || 0); });
      var paint = function () {
        var list = rows.filter(function (r) { return f === "all" || r.no === f; });
        var chips = order.length > 1 ? '<div class="mist-chips"><button type="button" data-f="all"' + (f === "all" ? ' class="on"' : "") + ">Все <i>" + rows.length + "</i></button>" +
          order.map(function (no) { return '<button type="button" data-f="' + esc(no) + '"' + (f === no ? ' class="on"' : "") + ">№ " + esc(no) + " <i>" + byNo[no] + "</i></button>"; }).join("") + "</div>" : "";
        var more = list.length - shown;
        box.innerHTML = chips + '<div class="mist-list">' + list.slice(0, shown).map(function (r) { return r.html; }).join("") + "</div>" +
          (more > 0 ? '<button type="button" class="btn ghost mist-more">Показать ещё ' + Math.min(more, PAGE) + ' <span>из ' + more + "</span></button>" : "");
        if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([box]).catch(function () {});
      };
      box.onclick = function (e) {
        var c = e.target.closest("[data-f]");
        if (c) { f = c.getAttribute("data-f"); shown = PAGE; paint(); return; }
        if (e.target.closest(".mist-more")) { shown += PAGE; paint(); }
      };
      paint();
    };
    function archiveTask(item, base) {
      var l = /^v(5[4-9][0-9])-(20|1[0-9]|[1-9])$/.exec(item.id);
      if (l) return { href: base + "larin/#t" + item.id, number: l[2], label: "Ларин · Вариант " + l[1] + " · Задание " + l[2] };
      var m = /^v(95[1-7]|2512)-(1[0-9]|[1-9])$/.exec(item.id);
      if (!m) return null;
      return { href: base + "egkr/#t" + item.id, label: (m[1] === "2512" ? "ЕГКР 16 декабря 2025" : "ЕГКР 15 декабря · Вариант " + m[1]) + " · Задание " + m[2] };
    }
    var taskData = function (base, list) {
      var need = {}; list.forEach(function (t) { if (!archiveTask(t, base)) need[t.no] = 1; });
      return Promise.all(Object.keys(need).map(function (no) {
        return fetch(base + "data/" + no + ".json").then(function (r) { return r.json(); }).catch(function () { return []; })
          .then(function (l) { var m = {}; l.forEach(function (t) { m[t.id] = t; }); return [no, m]; });
      })).then(function (res) { var data = {}; res.forEach(function (x) { data[x[0]] = x[1]; }); return data; });
    };
    var snippet = function (d, fallback) {
      if (d && d.s) return esc(d.s);   // русский язык: готовая короткая строка вместо длинного условия
      var tmp = document.createElement("div"); tmp.innerHTML = d ? d.html : "";
      tmp.querySelectorAll(".qf, img, script, style, table.data").forEach(function (x) { x.remove(); });
      return tmp.textContent.trim() ? tmp.innerHTML : esc(fallback);
    };

    /* ---------- matbank Plus в кабинете ---------- */
    var plusBox = document.getElementById("cabPlus");
    var loadPlus = function (u) {
      if (!plusBox) return;
      if (!u.plus) {
        plusBox.innerHTML = '<section class="card plus-teaser"><svg class="plus-badge" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9"/><path d="M13.6 7.5h4.8v6.1h6.1v4.8h-6.1v6.1h-4.8v-6.1H7.5v-4.8h6.1z"/></svg><div><h2>matbank Plus: работа над ошибками по-настоящему</h2>' +
          "<p>Трудные для вас задачи, слабые номера, авторские варианты и прогноз балла. <b>200 ₽ один раз — навсегда</b>, или бесплатно, если пригласите 4 друзей.</p></div>" +
          '<a class="btn plus" href="' + ROOT + 'plus/">Подробнее о Plus</a></section>';
        return;
      }
      plusBox.innerHTML = '<section class="card cab-sec plus-sec"><p class="wait">Загружаю Plus…</p></section>';
      var k = cur, home = ROOT + exams.find(function (x) { return x.key === k; }).home;
      examOn(k).then(function (on) {
        return Promise.all([on ? api("/api/plus/analysis?exam=" + k) : { hard: [], weak: [], forecast: null, counts: { hard: 0, open: 0, fixed: 0, marked: 0 } },
          k === "ege" ? api("/api/plus/variants") : {}, fetch(home + "data/nums.json").then(function (r) { return r.json(); })]);
      }).then(function (r) { if (k === cur) renderPlus(r[0], r[1].variants || [], r[2], home); })
        .catch(function (e) { plusBox.innerHTML = '<section class="card cab-sec"><p class="bad">' + esc(e.message) + "</p></section>"; });
    };
    var renderPlus = function (a, vars, nums, home) {
      var byNo = {}; nums.forEach(function (n) { byNo[n.no] = n; });
      var html = '<section class="card cab-sec plus-sec"><h2><span class="plus-chip">Plus</span> Разбор ваших ошибок</h2>';
      if (a.forecast) {
        html += '<div class="plus-fc"><div><b>' + String(a.forecast.part1).replace(".", ",") + '</b><span>из 12 первичных — прогноз по первой части</span></div>' +
          '<div><b>' + a.forecast.test + '</b><span>тестовых баллов, если вторую часть не решать</span></div></div>' +
          '<p class="cab-note">Прогноз считается по ' + a.forecast.known + ' номерам первой части, которые вы уже решали: доля задач номера, последний ответ на которые верный. Чем больше решаете, тем точнее.</p>';
      }
      var weak = (a.weak || []).filter(function (p) { return p.tries >= 2; }).slice(0, 6);
      if (weak.length) {
        html += '<h3>Слабые номера</h3><div class="plus-weak">' + weak.map(function (p) {
          var n = byNo[p.no] || { lab: p.no, title: "", slug: "zadanie-" + p.no + "/" };
          return '<a class="pw" href="' + home + n.slug + '"><b>№ ' + esc(n.lab) + "</b><span>" + esc(n.title) + '</span><i class="acc ' + (p.acc >= 80 ? "hi" : p.acc >= 50 ? "mid" : "lo") + '">' + p.acc + "%</i>" +
            '<small>' + p.hard + " " + (p.hard % 10 === 1 && p.hard % 100 !== 11 ? "трудная задача" : "трудных задач") + (p.open ? ", не исправлено " + p.open : "") + "</small></a>";
        }).join("") + "</div>";
      }
      var hard = a.hard || [];
      var openL = hard.filter(function (t) { return t.open; }), fixedL = hard.filter(function (t) { return !t.open; });
      html += '<div class="plus-go"><div><b>Работа над ошибками</b><span>' + a.counts.open + " " + word(a.counts.open, "задача", "задачи", "задач") + " в работе · " + a.counts.fixed + " исправлено</span></div>" +
        (openL.length ? '<button type="button" class="btn plus" data-goview="mist">Приступить</button>' : '<span class="plus-ok">Всё исправлено</span>') + "</div>";
      html += "</section>";
      plusBox.innerHTML = html;
      mistCount(a.counts.open);
      var tm = document.getElementById("tileMist"); if (tm) tm.textContent = a.counts.open;
      var pm = document.getElementById("paneMist");
      pm.innerHTML = '<section class="card cab-sec plus-sec"><h2><span class="plus-chip">Plus</span> Работа над ошибками</h2>' +
        '<p class="cab-note">Задача попадает сюда после любой ошибки или кнопки «Отметить трудной» и уходит, когда вы решите её заново верно <b>с первой попытки</b>.' +
        (a.counts.marked ? " Отмечено вами: " + a.counts.marked + "." : "") + "</p>" +
        (openL.length ? '<div id="plusHard"></div>' : '<p class="plus-clear">Всё исправлено — в работе ничего нет.</p>') +
        (fixedL.length ? '<details class="plus-fixed"><summary>Исправлено · ' + fixedL.length + '</summary><div id="plusFixed"></div></details>' : "") + "</section>";
      var vb = document.getElementById("cvVars"), pv = document.getElementById("paneVars");
      if (vb && !vars.length) { vb.hidden = true; if (vb.classList.contains("on")) showView("over"); }
      if (vars.length && vb && pv) {
        vb.hidden = false;
        pv.innerHTML = '<section class="card cab-sec plus-sec"><h2><span class="plus-chip">Plus</span> Авторские варианты matbank</h2>' +
          '<p class="cab-note">12 вариантов в формате ЕГЭ: первая часть — задачи-аналоги matbank, вторая — банк ФИПИ с решениями.</p><div class="plus-vars">' + vars.map(function (v) {
          return '<a class="pv" href="' + ROOT + "variant/#v=" + esc(v.ids) + '"><b>' + v.n + "</b><span>" + esc(v.title) + "</span></a>";
        }).join("") + "</div></section>";
      }
      var draw = function (box, list) {
        if (!box || !list.length) return;
        taskData(home, list).then(function (data) {
          listUI(box, list.slice(0, 300).map(function (t) {
            var n = byNo[t.no] || { lab: t.no, slug: "zadanie-" + t.no + "/", an: "" };
            var own = t.src && t.src !== "fipi", href = home + (own && n.an ? n.an : n.slug) + "#t" + t.id;
            var egkr = archiveTask(t, home);
          if (egkr) href = egkr.href; else href = esc(href);
          var snip = egkr ? egkr.label : snippet((data[t.no] || {})[t.id], (own ? "Аналог matbank" : "Задача банка ФИПИ") + " · " + t.id);
            var why = t.tries ? "попыток " + t.tries + ", неверных " + t.wrong + (t.answers.length ? " · ваши ответы: " + esc(t.answers.join(", ")) : "") : "ещё не решали";
            return { no: String(n.lab), html: '<a class="mist' + (t.open ? "" : " fixed") + '" data-id="' + esc(t.id) + '" href="' + href + '"><span class="mist-no">№ ' + esc(egkr && egkr.number || n.lab) + "</span>" +
              '<span class="mist-t tex">' + snip + "</span>" +
              '<span class="mist-a">' + (t.marked ? '<span class="mk">отмечена вами</span> ' : "") + why + "</span>" +
              '<span class="mist-go">' + (t.open ? "Решить заново →" : "Исправлено ✓") + "</span></a>" };
          }));
        });
      };
      draw(document.getElementById("plusHard"), openL);
      draw(document.getElementById("plusFixed"), fixedL);
    };

    var tabs = document.getElementById("cabTabs");
    var drawTabs = function () {
      tabs.innerHTML = exams.map(function (x) {
        return '<a href="#" data-exam="' + x.key + '"' + (x.key === cur ? ' class="on" aria-current="page"' : "") + ">" + esc(x.name) + "</a>";
      }).join("");
    };
    tabs.addEventListener("click", function (e) {
      var a = e.target.closest("a[data-exam]"); if (!a) return; e.preventDefault();
      cur = a.getAttribute("data-exam"); ls("mb-cab-exam", cur); drawTabs(); load();
      if (me()) loadPlus(me());
    });

    var load = function () {
      var ex = exams.find(function (x) { return x.key === cur; });
      var home = ROOT + ex.home;
      body.innerHTML = '<section class="card cab-empty"><p class="wait">Загружаю статистику…</p></section>';
      var k = cur;
      Promise.all([statsOf(k), fetch(home + "data/nums.json").then(function (r) { return r.json(); })])
        .then(function (res) { if (k === cur) render(res[0], res[1], home); })
        .catch(function (err) { body.innerHTML = '<section class="card cab-empty"><p class="bad">' + esc(err.message || "Не удалось загрузить статистику") + "</p></section>"; });
    };

    var render = function (s, nums, home) {
      var t = s.total, mist = s.mistakes || [];
      var tiles = [
        [t.solved, word(t.solved, "задача решена", "задачи решены", "задач решено")],
        [t.tries ? pct(t.good, t.tries) + "%" : "—", "верных ответов"],
        [t.tries, word(t.tries, "попытка", "попытки", "попыток")],
        [mist.length, word(mist.length, "ошибка к разбору", "ошибки к разбору", "ошибок к разбору")]
      ];
      var html = '<section class="cab-tiles">' + tiles.map(function (x, i) {
        return i === 3 ? '<a class="card cab-tile" href="#" data-goview="mist"><b id="tileMist">' + x[0] + "</b><span>" + x[1] + "</span></a>"
          : '<div class="card cab-tile"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>";
      }).join("") + "</section>";

      if (!t.tries) {
        if (s.off) html = '<section class="card cab-empty"><h2>Скоро заработает</h2><p>Статистика по этому предмету подключается. Задания уже можно решать, ответы начнут сохраняться чуть позже.</p><a class="btn red" href="' + home + '">Открыть задания</a></section>';
        else html += '<section class="card cab-empty"><h2>Пока пусто</h2><p>Решайте задачи на страницах номеров или в «Тренировке» и нажимайте «Проверить» — результаты появятся здесь.</p>' +
          '<a class="btn red" href="' + home + 'trenirovka/">Перейти к тренировке</a></section>';
        body.innerHTML = html;
        document.getElementById("paneNums").innerHTML = '<section class="card cab-empty"><h2>Пока пусто</h2><p>Здесь появится точность по каждому номеру, когда вы решите первые задачи.</p></section>';
        if (!(me() && me().plus)) { mistCount(0); document.getElementById("paneMist").innerHTML = '<section class="card cab-empty"><h2>Ошибок нет</h2><p>Задачи с неверным ответом появятся здесь.</p></section>'; }
        return;
      }

      // активность за 30 дней
      var days = {}; (s.days || []).forEach(function (d) { days[d.d] = d; });
      var bars = "", maxN = 1, today = new Date();
      (s.days || []).forEach(function (d) { maxN = Math.max(maxN, d.n); });
      for (var i = 29; i >= 0; i--) {
        var dt = new Date(today.getTime() - i * 864e5), d = days[ymd(dt)];
        var hgt = d ? Math.max(8, Math.round(100 * d.n / maxN)) : 0;
        bars += '<i title="' + dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + ": " + (d ? d.n + " " + word(d.n, "попытка", "попытки", "попыток") + ", верно " + (d.good || 0) : "нет решений") +
          '"><s style="height:' + hgt + '%"><u style="height:' + (d ? pct(d.good || 0, d.n) : 0) + '%"></u></s></i>';
      }
      html += '<section class="card cab-sec"><h2>Активность за 30 дней</h2><div class="cab-bars">' + bars +
        '</div><div class="cab-legend"><span><i class="lg-ok"></i>верно</span><span><i class="lg-all"></i>все попытки</span></div></section>';

      // по номерам
      var rows = nums.filter(function (n) { return n.part === 1; }).map(function (n) {
        var p = s.per[n.no] || { tries: 0, good: 0, tasks: 0, solved: 0 };
        var g = p.tries ? prog(p, n.n, s.exam) : { n: 0, bar: 0, own: 0, text: "решено 0 из " + n.n }, acc = pct(p.good, p.tries);
        return '<tr><td class="cn"><a href="' + home + n.slug + '">' + esc(n.lab) + "</a></td><td>" + esc(n.title) +
          (g.bar == null ? "" : '<div class="cab-prog" title="' + g.text + '"><s style="width:' + g.bar + '%"></s></div>') + (g.own ? '<small class="cab-own">аналоги · ' + g.own + "</small>" : "") + "</td>" +
          '<td class="nr">' + g.n + (g.bar == null ? "" : "<small> / " + n.n + "</small>") + "</td>" +
          '<td class="nr">' + (p.tries ? '<span class="acc ' + (acc >= 80 ? "hi" : acc >= 50 ? "mid" : "lo") + '">' + acc + "%</span>" : "—") + "</td></tr>";
      }).join("");
      var numsHtml = '<section class="card cab-sec"><h2>По номерам</h2><table class="cab-table"><thead><tr><th>№</th><th>Тема</th><th class="nr">Решено</th><th class="nr">Точность</th></tr></thead><tbody>' +
        rows + '</tbody></table><p class="cab-note">Решено — сколько разных задач номера вы решили верно хотя бы раз. Точность — доля верных ответов среди всех попыток.</p></section>';
      document.getElementById("paneNums").innerHTML = numsHtml;

      body.innerHTML = html;
      var u0 = me();
      if (!(u0 && u0.plus)) {
        mistCount(mist.length);
        var pm = document.getElementById("paneMist");
        pm.innerHTML = '<section class="card cab-sec" id="cabMist"><h2>Работа над ошибками' + (mist.length ? " <i>" + mist.length + "</i>" : "") + "</h2>" +
          (mist.length ? '<p class="cab-note">Задачи, в которых последний ответ был неверным. Решите их заново — после верного ответа задача уйдёт из списка.</p><div id="mistList"></div>'
            : '<p class="cab-note">Ошибок нет — все последние ответы верные.</p>') + "</section>";
        if (mist.length) fillMistakes(mist, nums, home);
      }
    };

    var fillMistakes = function (mist, nums, home) {
      var box = document.getElementById("mistList"), byNo = {};
      nums.forEach(function (n) { byNo[n.no] = n; });
      taskData(home, mist).then(function (data) {
        listUI(box, mist.slice(0, 300).map(function (m) {
          var n = byNo[m.no] || { lab: m.no, title: "", slug: "zadanie-" + m.no + "/", an: "" };
          var own = m.src && m.src !== "fipi", href = home + (own && n.an ? n.an : n.slug) + "#t" + m.id;
          var egkr = archiveTask(m, home);
          if (egkr) href = egkr.href; else href = esc(href);
          var snip = egkr ? egkr.label : snippet((data[m.no] || {})[m.id], (own ? "Аналог matbank" : "Задача банка ФИПИ") + " · " + m.id);
          return { no: String(n.lab), html: '<a class="mist" data-id="' + esc(m.id) + '" href="' + href + '"><span class="mist-no">№ ' + esc(egkr && egkr.number || n.lab) + "</span>" +
            '<span class="mist-t tex">' + snip + "</span>" +
            '<span class="mist-a">ваш ответ: ' + esc(m.answer || "—") + "</span><span class=\"mist-go\">Решить заново →</span></a>" };
        }));
      });
    };

    if (/^#(cabPlus|cabMist)$/.test(location.hash)) showView("mist");
    else if (ss("mb-cab-view")) showView(ss("mb-cab-view"));
    window.addEventListener("hashchange", function () { if (/^#(cabPlus|cabMist)$/.test(location.hash)) showView("mist", true); });
    drawTabs(); load();

    document.getElementById("cabOut").onclick = function () {
      api("/api/logout", { method: "POST" }).catch(function () {}).then(function () { setUser(null, null); location.href = ROOT; });
    };
    document.getElementById("cabExport").onclick = function () {
      api("/api/export").then(function (j) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(j, null, 1)], { type: "application/json" }));
        a.download = "matbank-moi-dannye.json"; a.click();
      }).catch(function (e) { alert(e.message); });
    };
    document.getElementById("cabReset").onclick = function () {
      var ex = exams.find(function (x) { return x.key === cur; });
      if (!confirm("Очистить всю статистику по разделу «" + ex.name + "»? Это нельзя отменить.")) return;
      var k = cur;
      examOn(k).then(function (on) { if (!on) throw Error("Статистика по этому предмету ещё не подключена"); return api("/api/reset", { method: "POST", body: { exam: k } }); }).then(load).catch(function (e) { alert(e.message); });
    };
    document.getElementById("cabDelete").onclick = function () {
      if (!confirm("Удалить аккаунт и всю статистику без возможности восстановления?")) return;
      api("/api/me", { method: "DELETE" }).then(function () { setUser(null, null); location.href = ROOT; }).catch(function (e) { alert(e.message); });
    };
  }

  /* ---------- страница matbank Plus ---------- */
  var ps = document.getElementById("plusState");
  if (ps) {
    var msg = document.getElementById("plusMsg");
    var showState = function (u) {
      if (!u) {
        ps.innerHTML = '<a class="btn red" href="' + ROOT + 'vhod/?next=' + encodeURIComponent("/plus/") + '">Войти, чтобы подключить</a><span>Plus привязан к вашему аккаунту.</span>';
      } else if (u.plus) {
        ps.innerHTML = '<span class="plus-chip">Plus</span><span>' + (u.plus_forever ? "Подключён <b>навсегда</b>." : u.plus_until * 1000 > Date.now() ? "Подключён до <b>" + esc(dateRu(u.plus_until)) + "</b>." : "Включён для администратора.") + ' <a href="' + ROOT + 'kabinet/">Открыть в кабинете →</a></span>';
      } else {
        ps.innerHTML = "<span>Вы вошли как <b>" + esc(u.name || "ученик") + "</b>. Открыть Plus можно ниже.</span>";
      }
    };
    var plusToken = token(), returning = new URLSearchParams(location.search).get("pay") === "1";
    showState(plusToken ? me() : null);
    // При возврате из ЮKassa профиль уже приходит вместе со статусом платежа.
    if (plusToken && !returning) api("/api/me").then(function (j) {
      if (token() !== plusToken) return;
      ls("mb-user", JSON.stringify(j.user)); paintHeader(); showState(j.user);
    }).catch(function () { if (!token()) showState(null); });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-buy]"); if (!b) return;
      if (!token()) { location.href = ROOT + "vhod/?next=" + encodeURIComponent("/plus/"); return; }
      var u0 = me();
      if (u0 && u0.plus_forever) { msg.textContent = "У вас уже есть matbank Plus навсегда."; return; }
      b.disabled = true; msg.textContent = "Открываем страницу оплаты ЮKassa…";
      api("/api/plus/buy", { method: "POST" }).then(function (j) { location.href = j.url; })
        .catch(function (er) { msg.textContent = er.message; b.disabled = false; });
    });
    // вернулись со страницы оплаты: ждём, пока ЮKassa подтвердит платёж
    if (returning && plusToken) {
      var tries = 0;
      msg.textContent = "Проверяем оплату…";
      var buyBox = document.getElementById("buy"); if (buyBox) buyBox.scrollIntoView({ block: "start" });
      var poll = function () {
        if (token() !== plusToken) { msg.textContent = "Аккаунт изменился. Обновите страницу для проверки оплаты."; return; }
        api("/api/plus/pay-status").then(function (j) {
          if (token() !== plusToken) { msg.textContent = "Аккаунт изменился. Обновите страницу для проверки оплаты."; return; }
          ls("mb-user", JSON.stringify(j.user)); paintHeader(); showState(j.user);
          if (j.user.plus_forever) { msg.innerHTML = '<b>Оплата прошла — matbank Plus подключён навсегда.</b> <a href="' + ROOT + 'kabinet/#cabPlus">Открыть кабинет</a>'; return; }
          if (++tries < 15) setTimeout(poll, 3000);
          else msg.textContent = "Платёж ещё не подтверждён. Если деньги списались, Plus включится в течение нескольких минут — обновите страницу. Если нет — напишите на почту из раздела «Контакты».";
        }).catch(function (err) {
          if (err.status === 401 && !token()) {
            showState(null);
            msg.textContent = "Войдите снова в аккаунт, с которого оплачивали Plus.";
            return;
          }
          if (++tries < 15) setTimeout(poll, 3000);
          else msg.textContent = "Не удалось проверить оплату. Обновите страницу позже. Если деньги списались, не платите повторно.";
        });
      };
      poll();
    }
  }

})();
