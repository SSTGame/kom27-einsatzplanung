/* Hell/Dunkel: folgt dem Gerät, bis man selbst umschaltet – die Wahl merkt sich der Browser */
(function () {
  var K = 'kom27-theme', root = document.documentElement, mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  var own = function () { try { return localStorage.getItem(K); } catch (e) { return null; } };
  var cur = function () { return own() || (mq && mq.matches ? 'dark' : 'light'); };
  var SUN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  // Symbol zeigt, wohin der Knopf wechselt
  var ico = function () { return cur() === 'dark' ? SUN : MOON; };
  var label = function () { return cur() === 'dark' ? 'Hell' : 'Dunkel'; };
  var paint = function () {
    var t = cur(); root.setAttribute('data-theme', t);
    document.querySelectorAll('meta[name=theme-color]').forEach(function (m) { m.setAttribute('content', t === 'dark' ? '#0f151c' : '#eef0f3'); m.removeAttribute('media'); });
    document.querySelectorAll('[data-themetg]').forEach(function (b) { b.innerHTML = ico() + '<span class="tt-l">' + label() + '</span>'; b.title = b.ariaLabel = 'Zu ' + label() + ' wechseln'; });
  };
  paint();
  if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (!own()) paint(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-themetg]'); if (!b) return;
    try { localStorage.setItem(K, cur() === 'dark' ? 'light' : 'dark'); } catch (x) { }
    paint();
  });
  // ---- Akzentfarbe (gilt auf diesem Gerät) ----
  var AK = 'kom27-akzent';
  // je Farbe: hell [Fläche, Text, Schrift auf Fläche], dunkel [Fläche, Text, Schrift auf Fläche]
  var FARBEN = [
    { id: 'blau', name: 'Blau', l: ['#0071e3', '#0058b8', '#ffffff'], d: ['#4aa3ff', '#6cb4ff', '#001429'] },
    { id: 'orange', name: 'Orange', l: ['#e35d0b', '#a8420a', '#ffffff'], d: ['#ff9f43', '#ffb36b', '#2a1300'] },
    { id: 'gruen', name: 'Grün', l: ['#1a8a4a', '#13703b', '#ffffff'], d: ['#34c56f', '#5ad88d', '#00230f'] },
    { id: 'tuerkis', name: 'Türkis', l: ['#0a7f8a', '#076670', '#ffffff'], d: ['#3fd0dc', '#6fe0e8', '#002a2e'] },
    { id: 'lila', name: 'Lila', l: ['#7d3cdc', '#6527c2', '#ffffff'], d: ['#b28cff', '#c7a8ff', '#1a0638'] },
    { id: 'beere', name: 'Beere', l: ['#c2185b', '#9c1149', '#ffffff'], d: ['#ff5c93', '#ff86ad', '#2b0012'] },
    { id: 'graphit', name: 'Graphit', l: ['#3a3a3c', '#2c2c2e', '#ffffff'], d: ['#d1d1d6', '#e5e5ea', '#1c1c1e'] }
  ];
  var akWahl = function () { try { return JSON.parse(localStorage.getItem(AK) || 'null'); } catch (e) { return null; } };
  var hell = function (hex) { var n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    var f = function (c) { return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  var akWerte = function (w) {
    if (w && w.eigen && /^#[0-9a-f]{6}$/i.test(w.eigen)) { var c = w.eigen, ink = hell(c) > .45 ? '#111111' : '#ffffff';
      return { l: [c, 'color-mix(in srgb, ' + c + ' 72%, #000)', ink], d: [c, 'color-mix(in srgb, ' + c + ' 60%, #fff)', ink] }; }
    var id = w && w.id; for (var i = 0; i < FARBEN.length; i++) if (FARBEN[i].id === id) return FARBEN[i];
    return null; // Standard aus den Stylesheets
  };
  var akMalen = function () {
    var el = document.getElementById('kom27-akzent'); var v = akWerte(akWahl());
    if (!v) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('style'); el.id = 'kom27-akzent'; }
    document.head.appendChild(el); // immer ganz ans Ende, damit es gewinnt
    var blk = function (sel, x) { return sel + '{--accent:' + x[0] + ';--acc:' + x[0] + ';--accent-text:' + x[1] + ';--accent-ink:' + x[2] + '}'; };
    el.textContent = blk('html:root,html:root[data-theme="light"]', v.l) + blk('html:root[data-theme="dark"]', v.d);
  };
  akMalen();
  var PAL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.1-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10Z"/><circle cx="7.5" cy="11" r="1.2" fill="currentColor"/><circle cx="10" cy="7" r="1.2" fill="currentColor"/><circle cx="15" cy="7.5" r="1.2" fill="currentColor"/></svg>';
  var akDialog = function () {
    var d = document.getElementById('akDlg'); if (d) d.remove();
    var w = akWahl() || {}, dunkel = cur() === 'dark';
    d = document.createElement('dialog'); d.id = 'akDlg'; d.className = 'ak-dlg';
    var sw = FARBEN.map(function (f) { var on = (w.id || (!w.eigen && 'blau')) === f.id;
      return '<button type="button" class="ak-sw' + (on ? ' on' : '') + '" data-ak="' + f.id + '" aria-pressed="' + on + '" style="--c:' + (dunkel ? f.d[0] : f.l[0]) + '"><i></i><span>' + f.name + '</span></button>'; }).join('');
    d.innerHTML = '<form method="dialog"><h3>Farbe</h3><p class="ak-sub">Knöpfe, Links und Markierungen. Die Status-Farben (zugesagt, angefragt, offen) bleiben gleich.</p>' +
      '<div class="ak-grid">' + sw + '<label class="ak-sw ak-eigen' + (w.eigen ? ' on' : '') + '" style="--c:' + (w.eigen || '#888888') + '"><i><input type="color" id="akEigen" value="' + (w.eigen || '#ff7a00') + '" aria-label="Eigene Farbe wählen"></i><span>Eigene</span></label></div>' +
      '<div class="ak-vor"><button type="button" class="btn primary">Beispiel-Knopf</button><a href="#" onclick="return false">Beispiel-Link</a></div>' +
      '<p class="ak-sub">Gilt nur auf diesem Gerät, wie Hell/Dunkel.</p><div class="ak-f"><button class="btn primary" value="ok">Fertig</button></div></form>';
    document.body.appendChild(d);
    var setz = function (x) { try { if (x) localStorage.setItem(AK, JSON.stringify(x)); else localStorage.removeItem(AK); } catch (e) { } akMalen();
      d.querySelectorAll('.ak-sw').forEach(function (b) { var on = x ? (x.eigen ? b.classList.contains('ak-eigen') : b.dataset.ak === x.id) : b.dataset.ak === 'blau'; b.classList.toggle('on', on); if (b.dataset.ak) b.setAttribute('aria-pressed', on); }); };
    d.querySelectorAll('[data-ak]').forEach(function (b) { b.onclick = function () { setz(b.dataset.ak === 'blau' ? null : { id: b.dataset.ak }); }; });
    var inp = d.querySelector('#akEigen'); inp.oninput = function () { d.querySelector('.ak-eigen').style.setProperty('--c', inp.value); setz({ eigen: inp.value }); };
    d.addEventListener('close', function () { d.remove(); });
    d.showModal();
  };
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-colortg]'); if (b) akDialog(); });
  window.KOM27Theme = { colorBtn: function (cls) { return '<button type="button" class="theme-tg ' + (cls || '') + '" data-colortg title="Farbe wählen" aria-label="Farbe wählen">' + PAL + '<span class="tt-l">Farbe</span></button>'; }, btn: function (cls) { return '<button type="button" class="theme-tg ' + (cls || '') + '" data-themetg title="Zu ' + label() + ' wechseln" aria-label="Zu ' + label() + ' wechseln">' + ico() + '<span class="tt-l">' + label() + '</span></button>'; }, paint: paint };
  document.addEventListener('DOMContentLoaded', paint);
})();
