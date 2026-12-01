/* Next-match odds for Real Madrid and Barcelona, found automatically on Polymarket.
   Fills every <div class="next-odds"> (odds.html and the home pages, all four languages).

   How it works, nothing to update by hand:
   1. Each refresh it searches Polymarket for upcoming events of each club.
   2. It keeps only single-match events (slug ends in the match date, e.g. ...-2026-12-02),
      with a win/draw/win market, not closed, and not finished (date passed / kick-off + 3 h).
   3. The earliest remaining match is the "next match" for that club. When a match ends it
      drops out and the following one appears on the next refresh.
   If Polymarket has not listed the next match yet, the card says so and fills in automatically later. */
(function () {
  var roots = document.querySelectorAll('.next-odds');
  if (!roots.length) return;

  var API = 'https://gamma-api.polymarket.com';
  var REFRESH_MS = 60000;
  var AFTER_KICKOFF = 3 * 3600e3;
  var lang = (document.documentElement.lang || 'en').slice(0, 2);

  var L = {
    en: { loc: 'en-GB', next: 'Next match', draw: 'Draw', madrid: 'Real Madrid', barca: 'Barcelona', time: 'your time', vol: 'Volume', updated: 'Updated', via: 'Live market odds via Polymarket', none: 'Odds for the next match are not listed yet. They will appear here automatically.', unavailable: 'Live odds are unavailable right now.', more: 'All match odds →', note: 'Percentages are market probabilities. Trading involves risk. For information only, not betting or financial advice.' },
    es: { loc: 'es-ES', next: 'Próximo partido', draw: 'Empate', madrid: 'Real Madrid', barca: 'Barcelona', time: 'tu hora', vol: 'Volumen', updated: 'Actualizado', via: 'Cuotas en vivo de Polymarket', none: 'Las cuotas del próximo partido aún no están publicadas. Aparecerán aquí automáticamente.', unavailable: 'Las cuotas en vivo no están disponibles ahora.', more: 'Todas las cuotas →', note: 'Los porcentajes son probabilidades de mercado. Operar conlleva riesgo. Solo informativo; no es consejo de apuestas ni financiero.' },
    fr: { loc: 'fr-FR', next: 'Prochain match', draw: 'Nul', madrid: 'Real Madrid', barca: 'Barcelone', time: 'votre heure', vol: 'Volume', updated: 'Mis à jour', via: 'Cotes en direct via Polymarket', none: 'Les cotes du prochain match ne sont pas encore publiées. Elles apparaîtront ici automatiquement.', unavailable: 'Les cotes en direct sont indisponibles pour le moment.', more: 'Toutes les cotes →', note: 'Les pourcentages sont des probabilités de marché. Le trading comporte des risques. À titre informatif, pas un conseil de pari ni financier.' },
    ar: { loc: 'ar-u-nu-latn', next: 'المباراة القادمة', draw: 'تعادل', madrid: 'ريال مدريد', barca: 'برشلونة', time: 'بتوقيتك', vol: 'حجم التداول', updated: 'آخر تحديث', via: 'احتمالات مباشرة من Polymarket', none: 'احتمالات المباراة القادمة غير متاحة بعد، وستظهر هنا تلقائياً.', unavailable: 'الاحتمالات المباشرة غير متاحة حالياً.', more: 'كل احتمالات المباريات ←', note: 'النسب هي احتمالات السوق. ينطوي التداول على مخاطر. للمعلومات فقط وليست نصيحة مراهنة أو مالية.' }
  };
  var T = L[lang] || L.en;

  var TEAMS = [
    { key: 'madrid', re: /real madrid/i, q: 'Real Madrid' },
    { key: 'barca', re: /barcelona|barça|\bbarca\b/i, ex: /espanyol/i, q: 'Barcelona' }
  ];
  var RE_OTHER = /half|1h|2h|45|corner|score|goal|spread|total|o\/u|over|under|margin| by \d|first|exact/;

  function arr(v) { if (Array.isArray(v)) return v; try { return JSON.parse(v) || []; } catch (e) { return []; } }
  function low(s) { return String(s || '').toLowerCase(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function getJSON(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function yes(m) {
    var o = arr(m.outcomes).map(low), p = arr(m.outcomePrices), i = o.indexOf('yes');
    var v = parseFloat(p[i >= 0 ? i : 0]);
    return isNaN(v) ? null : v;
  }
  function pct(p) { return p === null ? '–' : Math.round(p * 100) + '%'; }
  function dec(p) { return p && p > 0.01 ? (1 / p).toFixed(2) : '–'; }
  function mtext(m) { return low(m.question) + ' ' + low(m.groupItemTitle); }

  // "2026-12-02" from a slug like lal-bar-atm-2026-12-02 (single-match events only)
  function slugDate(ev) { var m = /-(\d{4}-\d{2}-\d{2})$/.exec(ev.slug || ''); return m ? m[1] : null; }
  function kickoff(ev) {
    var ms = ev.markets || [];
    for (var i = 0; i < ms.length; i++) {
      var g = ms[i].gameStartTime; if (!g) continue;
      var t = Date.parse(String(g).trim().replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'));
      if (!isNaN(t)) return t;
    }
    return null;
  }

  // Win / draw / win probabilities for an event, or null if it has no full-time 3-way market
  function threeWay(ev, team) {
    var all = (ev.markets || []).filter(function (m) { return !m.closed && m.active !== false; });
    var strict = all.filter(function (m) { return m.sportsMarketType === 'moneyline'; });
    var ms = strict.length ? strict : all.filter(function (m) { return !RE_OTHER.test(mtext(m)); });
    var r = { ours: null, opp: null, draw: null, oppName: '', vol: 0 };
    ms.forEach(function (m) {
      var p = yes(m); if (p === null) return;
      var t = low(m.groupItemTitle) || mtext(m);   // the market label says which side it is
      if (/draw/.test(t)) r.draw = p;
      else if (team.re.test(t) && !(team.ex && team.ex.test(t))) r.ours = p;
      else { r.opp = p; r.oppName = m.groupItemTitle || r.oppName; }
      r.vol += parseFloat(m.volume != null ? m.volume : m.volumeNum) || 0;
    });
    return (r.ours !== null && r.opp !== null && r.draw !== null) ? r : null;
  }

  function isUpcoming(ev, now) {
    if (ev.closed) return false;
    var d = slugDate(ev); if (!d) return false;
    var ko = kickoff(ev);
    if (ko !== null) return now < ko + AFTER_KICKOFF;
    return Date.parse(d + 'T23:59:59Z') + 36e5 > now; // no kick-off time: keep until the match day is over
  }
  function sortKey(ev) { var ko = kickoff(ev); return ko !== null ? ko : Date.parse(slugDate(ev) + 'T12:00:00Z'); }

  function findNext(team, events) {
    var now = Date.now();
    var list = events.filter(function (ev) {
      return ev && ev.slug && ev.markets && ev.markets.length && /\bvs\.?\b/i.test(ev.title || '') &&
        team.re.test(ev.title || '') && !(team.ex && team.ex.test(ev.title || '')) && isUpcoming(ev, now) && threeWay(ev, team);
    });
    list.sort(function (a, b) { return sortKey(a) - sortKey(b); });
    return list[0] || null;
  }

  function dateLabel(ev) {
    var ko = kickoff(ev);
    try {
      if (ko !== null) {
        var d = new Date(ko);
        return new Intl.DateTimeFormat(T.loc, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(d) +
          ' · ' + new Intl.DateTimeFormat(T.loc, { hour: '2-digit', minute: '2-digit' }).format(d) + ' (' + T.time + ')';
      }
      return new Intl.DateTimeFormat(T.loc, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(slugDate(ev) + 'T12:00:00Z'));
    } catch (e) { return slugDate(ev); }
  }

  function cell(cls, label, p) {
    var w = p === null ? 0 : Math.round(p * 100);
    return '<div class="odds-cell ' + cls + '"><div class="odds-label">' + esc(label) + '</div>' +
      '<div class="odds-pct">' + pct(p) + '</div><div class="odds-dec">' + dec(p) + '</div>' +
      '<div class="odds-bar"><span style="width:' + w + '%"></span></div></div>';
  }

  function card(team, ev) {
    var name = T[team.key];
    if (!ev) {
      return '<div class="no-card ' + team.key + '"><p class="no-eyebrow">' + T.next + ' · ' + esc(name) + '</p><p class="no-empty">' + T.none + '</p></div>';
    }
    var r = threeWay(ev, team);
    // keep the order of the Polymarket title ("Home vs. Away")
    var parts = /^(.+?)\s+vs\.?\s+(.+)$/i.exec(ev.title || '');
    var oursFirst = parts ? team.re.test(parts[1]) : true;
    var oppLabel = r.oppName || (parts ? (oursFirst ? parts[2] : parts[1]) : '');
    var ours = cell(team.key, name, r.ours), opp = cell('draw', oppLabel, r.opp), draw = cell('draw', T.draw, r.draw);
    var cells = oursFirst ? ours + draw + opp : opp + draw + ours;
    var title = oursFirst ? esc(name) + ' vs ' + esc(oppLabel) : esc(oppLabel) + ' vs ' + esc(name);
    var volNote = r.vol > 0 ? '<p class="odds-volnote">' + T.vol + ' $' + Math.round(r.vol).toLocaleString('en-US') + '</p>' : '';
    return '<div class="no-card ' + team.key + '"><p class="no-eyebrow">' + T.next + ' · ' + esc(name) + '</p>' +
      '<h3 class="no-title">' + title + '</h3><p class="no-when">' + esc(dateLabel(ev)) + '</p>' +
      '<div class="odds-grid">' + cells + '</div>' + volNote + '</div>';
  }

  function render(found, failed) {
    var time = new Date().toLocaleTimeString(document.documentElement.lang || undefined, { hour: '2-digit', minute: '2-digit' });
    Array.prototype.forEach.call(roots, function (root) {
      if (failed) { root.innerHTML = '<p class="odds-note">' + T.unavailable + '</p>'; root.hidden = false; return; }
      var more = root.hasAttribute('data-more') ? '<a href="odds.html" class="odds-more">' + T.more + '</a>' : '';
      root.innerHTML = '<div class="no-grid">' + TEAMS.map(function (t) { return card(t, found[t.key]); }).join('') + '</div>' +
        '<div class="odds-foot"><span class="odds-live"><i></i>' + T.via + '</span><span>' + T.updated + ' ' + time + '</span>' + more + '</div>' +
        '<p class="odds-note">' + T.note + '</p>';
      root.hidden = false;
    });
  }

  var shown = false;
  function load() {
    Promise.all(TEAMS.map(function (t) {
      return getJSON(API + '/public-search?q=' + encodeURIComponent(t.q) + '&events_status=active&limit_per_type=40');
    })).then(function (res) {
      if (!res[0] && !res[1]) { if (!shown) render({}, true); return; }
      var found = {};
      TEAMS.forEach(function (t, i) { found[t.key] = findNext(t, (res[i] && res[i].events) || []); });
      shown = true;
      render(found, false);
    });
  }
  load();
  setInterval(function () { if (!document.hidden) load(); }, REFRESH_MS);
})();
