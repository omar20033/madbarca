/* Title odds: La Liga winner and Champions League winner, for Barcelona and Real Madrid.
   Reads two public Polymarket events (Gamma API). If an event slug changes, the page falls back to a search.
   Override the slugs in odds-config.js with ligaSlug / uclSlug. Hides a block if its prices are missing. */
(function () {
  var CFG = window.ODDS_CONFIG || {};
  var API = 'https://gamma-api.polymarket.com';
  var lang = (document.documentElement.lang || 'en').slice(0, 2);
  var L = {
    en: { barca: 'Barcelona', madrid: 'Real Madrid', next: 'Next in the market', vol: 'Volume', unavailable: 'Title odds are unavailable right now. Please try again shortly.' },
    es: { barca: 'Barcelona', madrid: 'Real Madrid', next: 'Siguientes en el mercado', vol: 'Volumen', unavailable: 'Las cuotas del título no están disponibles ahora. Inténtalo de nuevo en unos minutos.' },
    fr: { barca: 'Barcelone', madrid: 'Real Madrid', next: 'Ensuite sur le marché', vol: 'Volume', unavailable: 'Les cotes du titre sont indisponibles pour le moment. Réessayez dans un instant.' },
    ar: { barca: 'برشلونة', madrid: 'ريال مدريد', next: 'التالون في السوق', vol: 'حجم التداول', unavailable: 'احتمالات الألقاب غير متاحة حالياً. حاول مرة أخرى بعد قليل.' }
  };
  var T = L[lang] || L.en;
  var EVENTS = [
    { id: 't-liga', slug: CFG.ligaSlug || 'laliga-2027-champion-20260701200737375', q: 'LALIGA 2027 Champion', prefix: 'laliga-2027' },
    { id: 't-ucl', slug: CFG.uclSlug || 'uefa-champions-league-2027-champion-20260701202025549', q: 'UEFA Champions League 2027 Champion', prefix: 'uefa-champions-league-2027' }
  ];

  function $(id) { return document.getElementById(id); }
  function arr(v) { if (Array.isArray(v)) return v; try { return JSON.parse(v) || []; } catch (e) { return []; } }
  function low(s) { return String(s || '').toLowerCase(); }
  function vol(m) { return parseFloat(m.volume != null ? m.volume : m.volumeNum) || 0; }
  function yes(m) {
    var o = arr(m.outcomes).map(low), p = arr(m.outcomePrices), i = o.indexOf('yes');
    var v = parseFloat(p[i >= 0 ? i : 0]);
    return isNaN(v) ? null : v;
  }
  function pct(p) { return p === null ? '–' : Math.round(p * 100) + '%'; }
  function dec(p) { return p && p > 0.01 ? (1 / p).toFixed(2) : '–'; }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function getJSON(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }

  function who(m) {
    var t = low(m.groupItemTitle) + ' ' + low(m.question);
    if (/atl[eé]tico/.test(t)) return null;
    if (/real madrid/.test(t)) return 'madrid';
    if (/barcelona|barça|\bbarca\b/.test(t)) return 'barca';
    return null;
  }
  function name(m) {
    var n = m.groupItemTitle || ((String(m.question || '').match(/^will (.+?) win/i) || [])[1]) || '';
    return /^team [a-z]$|another|^other/i.test(n) ? '' : n;
  }
  function cell(cls, label, p) {
    var w = p === null ? 0 : Math.round(p * 100);
    return '<div class="odds-cell ' + cls + '"><div class="odds-label">' + esc(label) + '</div>' +
      '<div class="odds-pct">' + pct(p) + '</div><div class="odds-dec">' + dec(p) + '</div>' +
      '<div class="odds-bar"><span style="width:' + w + '%"></span></div></div>';
  }

  function render(def, ev) {
    var el = $(def.id); if (!el) return false;
    var ms = (ev && ev.markets || []).filter(function (m) { return !m.closed && m.active !== false; });
    var b = null, r = null, others = [], v = 0;
    ms.forEach(function (m) {
      var p = yes(m), w = who(m);
      if (p === null) return;
      if (w === 'barca') { b = p; v += vol(m); }
      else if (w === 'madrid') { r = p; v += vol(m); }
      else if (name(m)) others.push({ n: name(m), p: p });
    });
    if (b === null && r === null) { el.hidden = true; return false; }
    others.sort(function (x, y) { return y.p - x.p; });
    others = others.filter(function (x) { return x.p >= 0.02; }).slice(0, 3);
    var html = '<div class="odds-grid two">' + cell('barca', T.barca, b) + cell('madrid', T.madrid, r) + '</div>';
    if (others.length) html += '<p class="odds-volnote">' + T.next + ': ' + others.map(function (x) { return esc(x.n) + ' ' + pct(x.p); }).join(' · ') + '</p>';
    if (v > 0) html += '<p class="odds-volnote">' + T.vol + ' ' + money(v) + '</p>';
    el.querySelector('.odds-body').innerHTML = html;
    el.hidden = false;
    return true;
  }

  function loadEvent(def) {
    return getJSON(API + '/events/slug/' + encodeURIComponent(def.slug)).then(function (ev) {
      if (ev && ev.markets && ev.markets.length) return ev;
      return getJSON(API + '/public-search?q=' + encodeURIComponent(def.q) + '&events_status=active&limit_per_type=20').then(function (res) {
        var list = ((res && res.events) || []).filter(function (e) { return e && e.slug && e.slug.indexOf(def.prefix) === 0 && e.markets && e.markets.length; });
        list.sort(function (a, b) { return (b.markets.length - a.markets.length); });
        return list[0] || null;
      });
    });
  }

  var loaded = false;
  function load() {
    Promise.all(EVENTS.map(function (d) { return loadEvent(d).then(function (ev) { return render(d, ev); }); })).then(function (ok) {
      var s = $('t-status'); if (!s) return;
      if (ok.some(Boolean)) { loaded = true; s.hidden = true; }
      else if (!loaded) { s.textContent = T.unavailable; s.hidden = false; }
    });
  }
  load();
  setInterval(function () { if (!document.hidden) load(); }, 60000);
})();
