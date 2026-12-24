/* matbank: лист варианта «как на экзамене» — для PDF и печати.
   Страницы собираются заранее: задание не рвётся между страницами. Книжный лист — одна страница А4,
   альбомный — две страницы рядом, как брошюра. Подключается только на странице варианта. */
(function () {
  "use strict";
  var CSS = ".kimw{position:fixed;left:-12000px;top:0;background:#fff;color:#000;--ink:#000;--ink2:#111;--mute:#444;--card:#fff;--bg:#fff;--soft:#fff;--line:#000;--red:#000;--fig-filter:none;color-scheme:light;text-rendering:geometricPrecision;-webkit-text-size-adjust:none}.kimw li{border:0!important}.mkfz .mkb:not(.mktxt) p,.mkfz .mkb:not(.mktxt) li,.mkfz .mkb-box{white-space:nowrap}" +
    ".mks{position:relative;background:#fff;overflow:hidden}.mks.p{width:794px;height:1123px}.mks.l{width:1123px;height:794px}" +
    ".mkp{position:absolute;top:0;left:0;width:794px;height:1123px;box-sizing:border-box;padding:44px 58px 40px;background:#fff;color:#000;transform-origin:0 0;font:var(--kf)/1.36 'Times New Roman',Times,'Liberation Serif',serif}" +
    ".mks.l .mkp{transform:scale(.7071)}.mks.l .mkp+.mkp{left:561.5px}.mks.l:after{content:'';position:absolute;left:561px;top:26px;bottom:26px;border-left:1px dashed #bbb}" +
    ".mkp-h{display:flex;justify-content:space-between;align-items:baseline;gap:16px;border-bottom:1px solid #000;padding-bottom:5px;height:22px;box-sizing:content-box;font-size:14px;line-height:22px;white-space:nowrap}" +
    ".mkp-b{height:956px;margin-top:12px;overflow:hidden}.mkp-f{display:flex;justify-content:space-between;font-size:13px;line-height:18px;color:#333;margin-top:10px}" +
    ".mkb{box-sizing:border-box;width:678px;padding:0 0 15px;font:var(--kf)/1.36 'Times New Roman',Times,'Liberation Serif',serif;color:#000}.mkb p{margin:0 0 6px}.mkb *{box-sizing:border-box}" +
    ".mkb-title{text-align:center;padding-bottom:12px}.mkb-title b{display:block;font-size:1.28em;line-height:1.3}.mkb-title span{font-size:.95em}" +
    ".mkb-part{text-align:center;font-weight:700;font-size:1.12em;padding:4px 0 10px}" +
    ".mkb-box{border:1.5px solid #000;padding:9px 13px 7px;margin:0 0 14px;font-style:italic;font-weight:700;font-size:.95em;line-height:1.34}" +
    ".mkb-ref{border:1px solid #000;padding:8px 13px 6px;margin-bottom:14px}.mkb-ref b{display:block;text-align:center;margin-bottom:4px}.mkb-ref{font-size:.93em}.mkb-ref div{display:grid;grid-template-columns:auto auto;justify-content:space-between;gap:3px 26px}" +
    ".mkt{display:grid;grid-template-columns:44px 1fr;gap:0 14px;align-items:start}.mkn{display:flex;align-items:center;justify-content:center;width:40px;height:29px;border:1.5px solid #000;font-weight:700;line-height:1}" +
    ".mkq{min-width:0;overflow-wrap:break-word}.mkq>:first-child{margin-top:3px}.mkq a{color:#000;text-decoration:none}" +
    ".mkq .qa{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:start}.mkq .qf{line-height:0}.mkq .qf p{margin:0}" +
    ".mkq img{filter:none!important;mix-blend-mode:normal!important}.mkq img.fig{display:block;width:auto!important;height:auto!important;max-width:240px;max-height:176px;margin:2px 0}.mkq .qa.wide img.fig{max-width:290px;max-height:190px}" +
    ".mkt.g .mkq img.fig{max-width:300px;max-height:236px}.mkt.g .mkq .qa.wide img.fig{max-width:400px;max-height:236px}" +
    ".mkq table{border-collapse:collapse}.mkq .sol,.mkq .tools{display:none}" +
    ".mka{display:flex;align-items:flex-end;margin-top:9px;font-style:italic}.mka i{flex:0 0 330px;border-bottom:1px solid #000;margin:0 3px 4px 8px;height:1em}.mka.w i{flex-basis:430px}" +
    ".mkabc{margin-top:9px;display:flex;align-items:center;gap:12px;font-style:italic}.mkabc table{font-style:normal;border-collapse:collapse}.mkabc td{border:1px solid #000;width:44px;height:27px;text-align:center;padding:0}" +
    /* русский язык */
    ".mkb ol,.mkb ul{margin:4px 0 0;padding:0}.mkb .ru-o{list-style:none;counter-reset:k}.mkb .ru-o>li{counter-increment:k;position:relative;padding:0 0 3px 27px}.mkb .ru-o>li:before{content:counter(k) ')';position:absolute;left:2px;top:0}" +
    ".mkb .ru-u,.mkb .ru-l{list-style:none}.mkb .ru-u>li{padding:0 0 3px}.mkb .ru-l>li{padding:0 0 5px 25px;text-indent:-25px}.mkb .ra{display:inline-block;width:25px;text-indent:0;font-weight:400}" +
    ".mkb .ru-m{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,8fr);gap:18px;margin-top:6px}.mkb .ru-m.r{grid-template-columns:minmax(0,8fr) minmax(0,5fr)}.mkb .rh{font-weight:700;text-align:center;font-size:.84em;letter-spacing:.02em;text-transform:uppercase;margin-bottom:3px}" +
    ".mkb .rg{font-weight:400;color:#000;background:none;padding:0;border:0;font-size:1em}.mkb .rl{color:#000}.mkb .sn{font-size:.72em;vertical-align:super;line-height:0;color:#000}.mkb .ru-t{margin:6px 0 0}.mkb .srcl,.mkb .btn{display:none}" +
    ".mkb .ru-o,.mkb .ru-u,.mkb .ru-l,.mkb .ru-t,.mkb li,.mkb p{font-size:1em;line-height:1.36;color:#000;background:none;border:0;border-radius:0;box-shadow:none}.mkb i,.mkb b{color:#000}.mkb .ru-m li{font-size:.97em}.mkb .ru-o>li:before{font-weight:400;color:#000;background:none;font-size:1em;line-height:inherit;width:auto;height:auto}" +
    ".mkb.mktxt{padding-bottom:0}.mkb.mktxt p{margin:0;text-align:justify;text-indent:1.8em;padding-bottom:4px}.mkb.mkend{padding-bottom:12px}" +
    ".mkkey h3{margin:0 0 10px;text-align:center;font-size:1.1em}.mkkey table{border-collapse:collapse;width:100%;table-layout:fixed}.mkkey td{border:1px solid #000;padding:4px 8px;overflow-wrap:break-word}.mkkey td:nth-child(odd){width:52px;text-align:center;font-weight:700}" +
    "@media print{html.kim-on,html.kim-on body{margin:0!important;padding:0!important;background:#fff!important;min-height:0!important}html.kim-on body>*:not(.kimw){display:none!important}html.kim-on .kimw{position:static!important}html.kim-on .mks{break-after:page;page-break-after:always}html.kim-on .mks:last-child{break-after:auto;page-break-after:auto}html.kim-on *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}";
  var REF = "<math><mrow><msup><mi>sin</mi><mn>2</mn></msup><mi>α</mi><mo>+</mo><msup><mi>cos</mi><mn>2</mn></msup><mi>α</mi><mo>=</mo><mn>1</mn></mrow></math>|" +
    "<math><mrow><mi>sin</mi><mo>(</mo><mi>α</mi><mo>+</mo><mi>β</mi><mo>)</mo><mo>=</mo><mi>sin</mi><mi>α</mi><mo>⋅</mo><mi>cos</mi><mi>β</mi><mo>+</mo><mi>cos</mi><mi>α</mi><mo>⋅</mo><mi>sin</mi><mi>β</mi></mrow></math>|" +
    "<math><mrow><mi>sin</mi><mn>2</mn><mi>α</mi><mo>=</mo><mn>2</mn><mi>sin</mi><mi>α</mi><mo>⋅</mo><mi>cos</mi><mi>α</mi></mrow></math>|" +
    "<math><mrow><mi>cos</mi><mo>(</mo><mi>α</mi><mo>+</mo><mi>β</mi><mo>)</mo><mo>=</mo><mi>cos</mi><mi>α</mi><mo>⋅</mo><mi>cos</mi><mi>β</mi><mo>−</mo><mi>sin</mi><mi>α</mi><mo>⋅</mo><mi>sin</mi><mi>β</mi></mrow></math>|" +
    "<math><mrow><mi>cos</mi><mn>2</mn><mi>α</mi><mo>=</mo><msup><mi>cos</mi><mn>2</mn></msup><mi>α</mi><mo>−</mo><msup><mi>sin</mi><mn>2</mn></msup><mi>α</mi></mrow></math>";
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  function blocks(o) {
    var b = [], rus = o.rus, add = function (h, c, keep) { b.push({ h: h, c: c || "", keep: !!keep }); };
    var part2 = false, first = o.items.length ? +o.items[0].n.no : 0;
    add("<b>Тренировочный вариант " + esc(o.code) + "</b><span>" + (rus ? "Время работы — 3 часа 30 минут (210 минут)" : "Время работы — 3 часа 55 минут (235 минут)") + "</span>", "mkb-title", true);
    if (!rus) add('<b>Справочные материалы</b><div>' + REF.split("|").map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</div>", "mkb-ref");
    add("Часть 1", "mkb-part", true);
    add(rus ? "Ответ к заданиям 1–26 — это цифра, несколько цифр или слово. Запишите его в строку «Ответ» без пробелов, запятых и других знаков." :
      "Ответ к заданиям 1–12 — целое число или конечная десятичная дробь. Запишите его в строку «Ответ». Единицы измерения писать не нужно.", "mkb-box", true);
    o.items.forEach(function (x) {
      var n = x.n, t = x.t, no = +n.no;
      if (!rus && +n.part === 2 && !part2) {
        part2 = true; add("Часть 2", "mkb-part", true);
        add("В заданиях " + no + "–" + o.items[o.items.length - 1].n.no + " запишите полное решение и ответ на отдельном листе. Сначала укажите номер задания. Пишите чётко и разборчиво.", "mkb-box", true);
      }
      if (rus && t.text && (no === 1 || no === 23)) {
        add("Прочитайте текст и выполните задания " + (no === 1 ? "1–3" : "23–27") + ".", "mkb-box", true);
        var d = document.createElement("div"); d.innerHTML = t.text.html;
        [].forEach.call(d.children, function (p, i) { b.push({ h: p.outerHTML, c: "mktxt" + (i === d.children.length - 1 ? " mkend" : "") }); });
      }
      if (rus && no === 27) { add("Часть 2", "mkb-part", true); add("Сочинение пишут на отдельном листе. В нём должно быть не меньше 150 слов.", "mkb-box", true); }
      var a = "", seq = t.k === "seq";
      if (o.line && (rus ? no < 27 : +n.part !== 2))
        a = seq ? '<div class="mkabc"><span>Ответ:</span><table><tr><td>А</td><td>Б</td><td>В</td><td>Г</td><td>Д</td></tr><tr><td></td><td></td><td></td><td></td><td></td></tr></table></div>' :
          '<div class="mka' + (t.k === "word" ? " w" : "") + '"><span>Ответ:</span><i></i>.</div>';
      add('<div class="mkt' + (!rus && (no === 2 || no === 8 || no === 11) ? " g" : "") + '"><div class="mkn">' + esc(n.lab || no) + '</div><div class="mkq">' + (rus ? t.html.replace(/\s*Оцените работу сами по критериям ФИПИ\./, "").replace(/[а-яё]*\(-[а-яё]+\)/g, '<span style="white-space:nowrap">$&</span>') : t.html.replace(/<\/math>\s*([.,;:?!])/g, "</math>\u2060$1")) + a + "</div></div>");
    });
    if (o.keys && o.keys.length) {
      var half = Math.ceil(o.keys.length / 2), rows = "";
      for (var i = 0; i < half; i++) { var l = o.keys[i], r = o.keys[i + half]; rows += "<tr><td>" + esc(l[0]) + "</td><td>" + esc(l[1]) + "</td><td>" + (r ? esc(r[0]) : "") + "</td><td>" + (r ? esc(r[1]) : "") + "</td></tr>"; }
      b.push({ h: "<h3>Ответы к варианту " + esc(o.code) + "</h3><table>" + rows + "</table>", c: "mkkey", fresh: true });
    }
    return b;
  }

  // o: code, rus, items [{n, t}], keys [[№, ответ]], line, land; typeset(el) и images(el) — функции сайта
  window.mbKim = function (o) {
    if (!document.getElementById("kimcss")) { var st = document.createElement("style"); st.id = "kimcss"; st.textContent = CSS; document.head.appendChild(st); }
    var wrap = document.createElement("div"); wrap.className = "kimw"; wrap.setAttribute("aria-hidden", "true"); wrap.style.setProperty("--kf", o.land ? "20.5px" : "17.4px");
    var tmp = document.createElement("div"); wrap.appendChild(tmp);
    var bl = blocks(o);
    bl.forEach(function (x) { var e = document.createElement("div"); e.className = "mkb " + x.c; e.innerHTML = x.h.replace(/([а-яё])\/([а-яё])/g, "$1\u2060/\u2060$2"); x.el = e; tmp.appendChild(e); });
    [].forEach.call(wrap.querySelectorAll("[id]"), function (e) { e.removeAttribute("id"); });
    [].forEach.call(wrap.querySelectorAll(".ru-m"), function (m) { if (/^Предложения/.test(m.textContent.trim())) m.classList.add("r"); });
    document.body.appendChild(wrap);
    return Promise.resolve(o.typeset(wrap)).then(function () { return o.images(wrap); }).then(function () {
      var H = 956, pages, cur, y, tries = 0;
      var newPage = function () { cur = []; pages.push(cur); y = 0; };
      var size = function () { return bl.map(function (x) { var c = getComputedStyle(x.el); return x.el.offsetHeight + parseFloat(c.marginTop) + parseFloat(c.marginBottom); }); }, hs = size();
      for (;;) {
      pages = []; newPage();
      bl.forEach(function (x, i) {
        var need = hs[i], j = i;
        while (bl[j] && bl[j].keep && bl[j + 1]) { j++; need += Math.min(hs[j], H * 0.5); }   // заголовок не остаётся один внизу страницы
        if ((x.fresh && cur.length) || (y + need > H + 6 && cur.length && !(i && bl[i - 1].keep))) newPage();
        if (hs[i] > H) x.el.style.zoom = Math.floor(H / hs[i] * 98) / 100;
        cur.push(x.el); y += Math.min(hs[i], H);
      });
      var total = pages.length, sheets = [], left = o.rus ? "ЕГЭ 2027. Русский язык, 11 класс" : "ЕГЭ 2027. Математика, 11 класс. Профильный уровень";
      var mk = function (els, k) {
        var p = document.createElement("div"); p.className = "mkp";
        p.innerHTML = '<div class="mkp-h"><span>' + left + "</span><span>Тренировочный вариант " + esc(o.code) + '</span></div><div class="mkp-b"></div><div class="mkp-f"><span>matbank.ru</span><span>' + k + " / " + total + "</span></div>";
        els.forEach(function (e) { p.children[1].appendChild(e); });
        return p;
      };
      for (var k = 0; k < total; k += o.land ? 2 : 1) {
        var s = document.createElement("div"); s.className = "mks " + (o.land ? "l" : "p");
        s.appendChild(mk(pages[k], k + 1));
        if (o.land && pages[k + 1]) s.appendChild(mk(pages[k + 1], k + 2));
        wrap.appendChild(s); sheets.push(s);
      }
      // на самом листе строка может перенестись иначе: сверяем высоту и, если не влезло, раскладываем ещё раз
      if (tries++ > 2 || ![].some.call(wrap.querySelectorAll(".mkp-b"), function (b) { return b.scrollHeight > H + 8; })) break;
      var real = size(); hs = hs.map(function (h, i) { return bl[i].el.style.zoom ? h : Math.max(h, real[i]); }); sheets.forEach(function (n) { n.remove(); });
      }
      tmp.remove();
      return { wrap: wrap, sheets: sheets, pages: total };
    }).catch(function (e) { wrap.remove(); throw e; });
  };
  // перед снимком закрепляем переносы строк: на картинке буквы чуть уже, и строки иначе разъезжаются с разметкой
  window.mbKimFreeze = function (root) {
    var cut = [];
    [].forEach.call(root.querySelectorAll(".mkb:not(.mktxt):not(.mkb-title):not(.mkb-ref):not(.mkb-part):not(.mkkey)"), function (b) {
      var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: function (n) {
        if (n.nodeType === 1) return /^mjx-container$/i.test(n.nodeName) ? NodeFilter.FILTER_ACCEPT : /^mjx-|^svg$/i.test(n.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
        return n.parentNode.closest("mjx-container") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } }), n, last = null, box = null, rg = document.createRange();
      while ((n = w.nextNode())) {
        var own = (n.nodeType === 1 ? n.parentNode : n.parentNode).closest("p,li,td,div");
        if (own !== box) { box = own; last = null; }
        if (n.nodeType === 1) { var q = n.getBoundingClientRect(); if (last && q.left < last.left - 1 && q.bottom > last.bottom + 4) cut.push([n, -1]); last = q; continue; }
        var re = /\S+/g, m;
        while ((m = re.exec(n.data))) {
          rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); var rs = rg.getClientRects(); if (!rs.length) continue;
          if (last && rs[0].left < last.left - 1 && rs[0].bottom > last.bottom + 4) cut.push([n, m.index]);
          last = rs[rs.length - 1];
          if (rs.length > 1 && rs[1].top > rs[0].top + 4) for (var k = 1; k < m[0].length; k++) { rg.setStart(n, m.index + k); rg.setEnd(n, m.index + k + 1); var one = rg.getClientRects()[0]; if (one && one.top > rs[0].top + 4) { cut.push([n, m.index + k]); break; } }
        }
      }
    });
    cut.reverse().forEach(function (c) { var br = document.createElement("br"); if (c[1] < 0) c[0].parentNode.insertBefore(br, c[0]); else { var t = c[1] ? c[0].splitText(c[1]) : c[0]; t.parentNode.insertBefore(br, t); } });
    root.classList.add("mkfz");
  };
  // печать: лист нужного поворота, на бумагу идёт только вариант
  window.mbKimPrint = function (r, land) {
    var st = document.createElement("style"); st.textContent = "@page{size:A4 " + (land ? "landscape" : "portrait") + ";margin:0}"; document.head.appendChild(st);
    var root = document.documentElement; root.classList.add("kim-on");
    var end = false, done = function () { if (end) return; end = true; root.classList.remove("kim-on"); st.remove(); r.wrap.remove(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", function () { setTimeout(done, 300); });
    window.print();
    setTimeout(function () { window.addEventListener("focus", function f() { window.removeEventListener("focus", f); setTimeout(done, 1500); }); }, 1500);
  };
})();
