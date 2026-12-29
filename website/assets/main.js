// Notenapp-Webseite: System erkennen, Download-Umschalter, Einblenden, Galerie, Vorführung.
(function () {
  var reduziert = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Eigenes System erkennen
  var ua = navigator.userAgent || '';
  var os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios'
    : /Android/.test(ua) ? 'android'
    : /Mac OS X|Macintosh/.test(ua) ? 'mac'
    : /Windows/.test(ua) ? 'windows' : '';

  if (os) {
    document.querySelectorAll('[data-stores]').forEach(function (box) {
      var meins = box.querySelector('.store[data-os="' + os + '"]');
      if (!meins || meins.classList.contains('bald')) return;
      meins.classList.add('deins');
      var s = document.createElement('span');
      s.className = 'schild'; s.textContent = 'Für dich';
      meins.appendChild(s);
      box.insertBefore(meins, box.firstChild);
    });
  }

  // 2. Download-Umschalter (Tabs)
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.umschalter [role="tab"]'));
  function waehle(tab, fokus) {
    tabs.forEach(function (t) {
      var an = t === tab;
      t.setAttribute('aria-selected', an ? 'true' : 'false');
      t.tabIndex = an ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !an;
    });
    if (fokus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { waehle(t, false); });
    t.addEventListener('keydown', function (e) {
      var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (e.key === 'Home') { e.preventDefault(); waehle(tabs[0], true); }
      else if (e.key === 'End') { e.preventDefault(); waehle(tabs[tabs.length - 1], true); }
      else if (n) { e.preventDefault(); waehle(tabs[(i + n + tabs.length) % tabs.length], true); }
    });
  });
  var passend = tabs.filter(function (t) { return t.dataset.os === os; })[0];
  if (passend) waehle(passend, false);
  // Links mit #download-mac usw. öffnen den passenden Reiter
  var m = location.hash.match(/^#download-(windows|mac|android|ios)$/);
  if (m) waehle(document.getElementById('t-' + m[1]), false);

  // 3. Beim Scrollen einblenden
  var zeig = document.querySelectorAll('.zeig');
  if ('IntersectionObserver' in window && !reduziert) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('da'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    zeig.forEach(function (el) { io.observe(el); });
  } else {
    zeig.forEach(function (el) { el.classList.add('da'); });
  }

  // 4. Galerie vergrößern
  var dlg = document.querySelector('dialog.gross');
  if (dlg && typeof dlg.showModal === 'function') {
    var gross = dlg.querySelector('img'), text = dlg.querySelector('p');
    document.querySelectorAll('.galerie button').forEach(function (b) {
      b.addEventListener('click', function () {
        var img = b.querySelector('img');
        gross.src = img.src; gross.alt = img.alt;
        text.textContent = b.parentElement.querySelector('figcaption').textContent;
        dlg.showModal();
      });
    });
    dlg.querySelector('.zu').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  // 5. Vorführung: mündliche Noten werden eingetragen, der Schnitt rechnet mit
  var demo = document.querySelector('.demo');
  if (!demo) return;
  var klausur = [11, 9, 12, 4];
  var muendl = [12, 8, 13, 6];
  var zellen = demo.querySelectorAll('[data-z]');
  var schnitte = demo.querySelectorAll('[data-s]');
  function de(x, st) { return x.toFixed(st).replace('.', ','); }
  function punkte(x) { return x % 1 ? de(x, 1) : String(x); }
  function farbe(x) { return x >= 10 ? 'g-gut' : x >= 5 ? 'g-mittel' : 'g-schwach'; }
  function setze(i, an) {
    var z = zellen[i], s = schnitte[i];
    z.className = 'zelle' + (an ? ' ' + farbe(muendl[i]) : '');
    z.textContent = an ? punkte(muendl[i]) : '';
    var wert = an ? (klausur[i] + muendl[i]) / 2 : klausur[i];
    s.textContent = de(wert, 2);
    s.classList.toggle('neu', !!an);
  }
  if (reduziert) { for (var k = 0; k < 4; k++) setze(k, true); return; }
  var schritt = 0;
  function weiter() {
    if (schritt < 4) {
      var z = zellen[schritt];
      z.classList.add('aktiv');
      var i = schritt;
      setTimeout(function () { setze(i, true); zellen[i].classList.add('aktiv'); }, 420);
      setTimeout(function () { zellen[i].classList.remove('aktiv'); schnitte[i].classList.remove('neu'); }, 1300);
      schritt++;
      setTimeout(weiter, 1500);
    } else {
      setTimeout(function () { for (var j = 0; j < 4; j++) setze(j, false); schritt = 0; setTimeout(weiter, 900); }, 3200);
    }
  }
  setTimeout(weiter, 1200);
})();
