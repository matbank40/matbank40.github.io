/* matbank: вход через VK ID / Яндекс ID, сохранение попыток, личный кабинет.
   Работает, только если в странице задан data-api (адрес server/app.py). */
(function () {
  "use strict";
  var B = document.body, API = B.getAttribute("data-api");
  if (!API) return;
  var EXAM = B.getAttribute("data-exam") || "ege";
  var ROOT = B.getAttribute("data-root") || "";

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

  function api(path, opt) {
    opt = opt || {};
    var h = { "Content-Type": "application/json" }, t = token();
    if (t) h.Authorization = "Bearer " + t;
    return fetch(API + path, { method: opt.method || "GET", headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401 && t) setUser(null, null);
          if (!r.ok) { var e = new Error(j.error || "Сервер недоступен"); e.status = r.status; throw e; }
          return j;
        });
      });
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
  function openPop(a) {
    var u = me(); if (!u) return;
    pop = document.createElement("div");
    pop.className = "acct-pop"; pop.setAttribute("role", "menu");
    var exk = EXAM === "hub" ? "ege" : EXAM;
    pop.innerHTML =
      '<div class="ap-head"><span class="cab-ava">' + (u.avatar ? '<img src="' + esc(u.avatar) + '" alt="" referrerpolicy="no-referrer">' : esc(initials(u))) + '</span>' +
      '<div><b>' + esc(u.name || "Ученик") + '</b><small>' + esc(u.provider === "vk" ? "VK ID" : u.provider === "yandex" ? "Яндекс ID" : u.provider === "email" ? "вход по почте" : "аккаунт") + '</small></div></div>' +
      '<div class="ap-stats" id="apStats"><div><b>—</b><span>решено</span></div><div><b>—</b><span>верно</span></div><div><b>—</b><span>ошибок</span></div></div>' +
      '<a role="menuitem" href="' + ROOT + 'kabinet/">Личный кабинет</a>' +
      '<a role="menuitem" href="' + ROOT + 'kabinet/#cabMist">Работа над ошибками</a>' +
      '<button role="menuitem" type="button" class="ap-out">Выйти</button>';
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
    api("/api/stats?exam=" + exk).then(function (st) {
      var tt = st.total, el = document.getElementById("apStats"); if (!el) return;
      var v = [tt.solved, (tt.tries ? Math.round(100 * tt.good / tt.tries) : 0) + "%", st.mistakes ? st.mistakes.length : 0];
      el.querySelectorAll("b").forEach(function (b, i) { b.textContent = v[i]; });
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

  /* ---------- меню-шторка: блок аккаунта ---------- */
  var dra = document.getElementById("drAcct");
  if (dra && token() && me()) {
    var u0 = me(), exk = EXAM === "hub" ? "ege" : EXAM;
    dra.classList.add("in");
    dra.innerHTML = '<div class="dr-user"><span class="cab-ava">' + (u0.avatar ? '<img src="' + esc(u0.avatar) + '" alt="" referrerpolicy="no-referrer">' : esc(initials(u0))) +
      '</span><div><b>' + esc(u0.name || "Ученик") + '</b><small id="drStat">' + (exk === "oge" ? "ОГЭ" : "ЕГЭ") + ' · загружаю…</small></div></div>' +
      '<div class="dr-links"><a href="' + ROOT + 'kabinet/">Личный кабинет</a><a href="' + ROOT + 'kabinet/#cabMist">Работа над ошибками</a></div>';
    api("/api/stats?exam=" + exk).then(function (s) {
      var tt = s.total, el = document.getElementById("drStat");
      if (el) el.textContent = (exk === "oge" ? "ОГЭ" : "ЕГЭ") + " · решено " + tt.solved + " · верно " + (tt.tries ? Math.round(100 * tt.good / tt.tries) : 0) + "%" +
        (s.mistakes && s.mistakes.length ? " · ошибок " + s.mistakes.length : "");
    }).catch(function () {});
  }

  /* ---------- попытки решения ---------- */
  function mark(art, ok) {
    art.classList.remove("done-ok", "done-bad");
    art.classList.add(ok ? "done-ok" : "done-bad");
    var idx = art.querySelector(".idx");
    if (idx) idx.setAttribute("data-mark", ok ? "решено верно" : "была ошибка");
  }
  var hinted = false;
  document.addEventListener("mb:check", function (e) {
    var art = e.target.closest ? e.target.closest(".task") : null;
    if (!art) return;
    if (!token()) {
      if (!hinted && !ss("mb-hint")) { hinted = true; ss("mb-hint", "1"); toast('Войдите, чтобы сайт запоминал решённые задачи. <a href="' + ROOT + "vhod/?next=" + encodeURIComponent(location.pathname) + '">Войти</a>'); }
      return;
    }
    var no = +art.getAttribute("data-no");
    if (!no) return;
    api("/api/attempt", { method: "POST", body: { exam: EXAM, no: no, task_id: art.id.replace(/^t/, ""), ok: e.detail.ok,
      answer: e.detail.answer, src: art.getAttribute("data-src") || "fipi" } })
      .then(function () { mark(art, e.detail.ok); }).catch(function () {});
  });

  // отметки «уже решал» на странице номера и в подборках
  function markAll(root, solved) {
    root.querySelectorAll("article.task").forEach(function (a) {
      var v = solved[a.id.replace(/^t/, "")];
      if (v !== undefined) mark(a, v === 1);
    });
  }
  if (token()) {
    var arts = document.querySelectorAll("section.doc article.task[data-no]");
    if (arts.length) {
      api("/api/solved?exam=" + EXAM + "&no=" + arts[0].getAttribute("data-no")).then(function (j) { markAll(document, j.solved || {}); }).catch(function () {});
    }
    ["trList", "variant"].forEach(function (id) {
      var box = document.getElementById(id); if (!box) return;
      var cache = null;
      new MutationObserver(function () {
        if (!box.querySelector("article.task")) return;
        (cache ? Promise.resolve(cache) : api("/api/solved?exam=" + EXAM).then(function (j) { cache = j.solved || {}; return cache; }))
          .then(function (s) { markAll(box, s); }).catch(function () {});
      }).observe(box, { childList: true });
    });
  }

  // общая главная: прогресс на плитках выбранного экзамена
  var hubCache = {};
  document.addEventListener("mb:hub", function (ev) {
    if (!token()) return;
    var k = ev.detail.exam;
    (hubCache[k] ? Promise.resolve(hubCache[k]) : api("/api/stats?exam=" + k).then(function (s) { hubCache[k] = s; return s; }))
      .then(function (s) {
        document.querySelectorAll(".hb-n[data-no]").forEach(function (t) {
          var p = s.per[t.getAttribute("data-no")], n = +t.getAttribute("data-n");
          if (!p || !n || t.querySelector(".hb-p")) return;
          t.insertAdjacentHTML("beforeend", '<span class="hb-p" title="решено ' + p.solved + " из " + n + '"><s style="width:' +
            Math.max(3, Math.min(100, Math.round(100 * p.solved / n))) + '%"></s></span>');
        });
      }).catch(function () {});
  });

  // главная экзамена: на плитках номеров — сколько уже решено
  var tiles = document.querySelectorAll(".tile[data-no]");
  if (tiles.length && token()) {
    api("/api/stats?exam=" + EXAM).then(function (s) {
      tiles.forEach(function (t) {
        var p = s.per[t.getAttribute("data-no")], n = +t.getAttribute("data-n");
        if (!p || !n) return;
        var w = Math.min(100, Math.round(100 * p.solved / n));
        var c = t.querySelector(".count");
        c.insertAdjacentHTML("beforeend", '<span class="tile-done">решено ' + p.solved + '</span><span class="tile-prog" title="решено ' +
          p.solved + " из " + n + '"><s style="width:' + Math.max(w, 2) + '%"></s></span>');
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
      var n = nextUrl(); ss("mb-next", null);
      location.replace(n);
    };
    var finish = function (p, body) {
      body.consent = true;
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
      document.getElementById("cabSince").textContent = "Вход через " + (PROV[u.provider] || u.provider) +
        " · с " + d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
    }).catch(function () {});

    var tabs = document.getElementById("cabTabs");
    var drawTabs = function () {
      tabs.innerHTML = exams.map(function (x) {
        return '<a href="#" data-exam="' + x.key + '"' + (x.key === cur ? ' class="on" aria-current="page"' : "") + ">" + esc(x.name) + "</a>";
      }).join("");
    };
    tabs.addEventListener("click", function (e) {
      var a = e.target.closest("a[data-exam]"); if (!a) return; e.preventDefault();
      cur = a.getAttribute("data-exam"); ls("mb-cab-exam", cur); drawTabs(); load();
    });

    var load = function () {
      var ex = exams.find(function (x) { return x.key === cur; });
      var home = ROOT + ex.home;
      body.innerHTML = '<section class="card cab-empty"><p class="wait">Загружаю статистику…</p></section>';
      Promise.all([api("/api/stats?exam=" + cur), fetch(home + "data/nums.json").then(function (r) { return r.json(); })])
        .then(function (res) { render(res[0], res[1], home); })
        .catch(function (err) { body.innerHTML = '<section class="card cab-empty"><p class="bad">' + esc(err.message || "Не удалось загрузить статистику") + "</p></section>"; });
    };

    var render = function (s, nums, home) {
      var t = s.total, mist = s.mistakes || [];
      var tiles = [
        [t.solved, word(t.solved, "задача решена", "задачи решены", "задач решено")],
        [pct(t.good, t.tries) + "%", "верных ответов"],
        [t.tries, word(t.tries, "попытка", "попытки", "попыток")],
        [mist.length, word(mist.length, "ошибка к разбору", "ошибки к разбору", "ошибок к разбору")]
      ];
      var html = '<section class="cab-tiles">' + tiles.map(function (x) {
        return '<div class="card cab-tile"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>";
      }).join("") + "</section>";

      if (!t.tries) {
        html += '<section class="card cab-empty"><h2>Пока пусто</h2><p>Решайте задачи на страницах номеров или в «Тренировке» и нажимайте «Проверить» — результаты появятся здесь.</p>' +
          '<a class="btn red" href="' + home + 'trenirovka/">Перейти к тренировке</a></section>';
        body.innerHTML = html; return;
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
        var share = n.n ? Math.min(100, pct(p.solved, n.n)) : 0, acc = pct(p.good, p.tries);
        return '<tr><td class="cn"><a href="' + home + n.slug + '">' + esc(n.lab) + "</a></td><td>" + esc(n.title) +
          '<div class="cab-prog" title="решено ' + p.solved + " из " + n.n + '"><s style="width:' + share + '%"></s></div></td>' +
          '<td class="nr">' + p.solved + "<small> / " + n.n + "</small></td>" +
          '<td class="nr">' + (p.tries ? '<span class="acc ' + (acc >= 80 ? "hi" : acc >= 50 ? "mid" : "lo") + '">' + acc + "%</span>" : "—") + "</td></tr>";
      }).join("");
      html += '<section class="card cab-sec"><h2>По номерам</h2><table class="cab-table"><thead><tr><th>№</th><th>Тема</th><th class="nr">Решено</th><th class="nr">Точность</th></tr></thead><tbody>' +
        rows + '</tbody></table><p class="cab-note">Решено — сколько разных задач номера вы решили верно хотя бы раз. Точность — доля верных ответов среди всех попыток.</p></section>';

      // работа над ошибками
      html += '<section class="card cab-sec" id="cabMist"><h2>Работа над ошибками' + (mist.length ? " <i>" + mist.length + "</i>" : "") + "</h2>";
      if (!mist.length) html += '<p class="cab-note">Ошибок нет — все последние ответы верные.</p>';
      else html += '<p class="cab-note">Задачи, в которых последний ответ был неверным. Решите их заново — после верного ответа задача уйдёт из списка.</p><div class="mist-list" id="mistList"></div>';
      html += "</section>";
      body.innerHTML = html;
      if (mist.length) fillMistakes(mist, nums, home);
      if (location.hash === "#cabMist") { var mm = document.getElementById("cabMist"); if (mm) mm.scrollIntoView({ behavior: "smooth", block: "start" }); }
    };

    var fillMistakes = function (mist, nums, home) {
      var box = document.getElementById("mistList"), byNo = {};
      nums.forEach(function (n) { byNo[n.no] = n; });
      var need = {}; mist.forEach(function (m) { need[m.no] = 1; });
      Promise.all(Object.keys(need).map(function (no) {
        return fetch(home + "data/" + no + ".json").then(function (r) { return r.json(); }).catch(function () { return []; })
          .then(function (l) { var m = {}; l.forEach(function (t) { m[t.id] = t; }); return [no, m]; });
      })).then(function (res) {
        var data = {}; res.forEach(function (x) { data[x[0]] = x[1]; });
        box.innerHTML = mist.slice(0, 100).map(function (m) {
          var n = byNo[m.no] || { lab: m.no, title: "", slug: "zadanie-" + m.no + "/", an: "", own: false };
          var t = (data[m.no] || {})[m.id];
          var tmp = document.createElement("div"); tmp.innerHTML = t ? t.html : "";
          tmp.querySelectorAll(".qf, img, script, style, table.data").forEach(function (x) { x.remove(); });
          var own = m.src && m.src !== "fipi";
          var href = home + (own && n.an ? n.an : n.slug) + "#t" + m.id;
          var snip = tmp.textContent.trim() ? tmp.innerHTML : esc((own ? "Аналог matbank" : "Задача банка ФИПИ") + " · " + m.id);
          return '<a class="mist" href="' + href + '"><span class="mist-no">№ ' + esc(n.lab) + "</span>" +
            '<span class="mist-t tex">' + snip + "</span>" +
            '<span class="mist-a">ваш ответ: ' + esc(m.answer || "—") + "</span><span class=\"mist-go\">Решить заново →</span></a>";
        }).join("");
        if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([box]).catch(function () {});
      });
    };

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
      api("/api/reset", { method: "POST", body: { exam: cur } }).then(load).catch(function (e) { alert(e.message); });
    };
    document.getElementById("cabDelete").onclick = function () {
      if (!confirm("Удалить аккаунт и всю статистику без возможности восстановления?")) return;
      api("/api/me", { method: "DELETE" }).then(function () { setUser(null, null); location.href = ROOT; }).catch(function (e) { alert(e.message); });
    };
  }
})();
