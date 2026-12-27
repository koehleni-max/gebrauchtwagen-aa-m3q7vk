/* Gebrauchtwagen mit Android Auto – Modelle, Filter, Merkliste, Vergleich, echte Angebote, Live-Suche, Radio, Checkliste.
   Daten: window.AU_TEILE aus daten/*.js (siehe alltag/autos_seite.py). Bedienung wie alltag/bodensee/seite/app.js
   (Leiste mit Suche/Filter/Merkliste, Blaetter mit eigenem Verlaufseintrag fuer die Zurueck-Taste). Keine Konten, keine Zaehler. */
(function () {
'use strict';

var $ = function (s, w) { return (w || document).querySelector(s); };
var $$ = function (s, w) { return [].slice.call((w || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
function zahl(x) { return Number(x).toLocaleString('de-DE', {maximumFractionDigits: 0}); }
function lsLesen(k, w) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? w : v; } catch (e) { return w; } }
function lsSchreiben(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
var WENIG = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- feste Tabellen
var BUDGET = {im: ['Im Budget', 'gut'], knapp: ['Knapp im Budget', 'knapp'], drueber: ['Meist über Budget', 'drueber']};
var ZUV = {gut: ['Zuverlässig', 'gut'], mittel: ['Zuverlässigkeit mittel', 'knapp'], schwach: ['Pannenanfällig', 'drueber']};
var RANG_B = {im: 0, knapp: 1, drueber: 2}, RANG_Z = {gut: 0, mittel: 1, schwach: 2};
// Lackfarbe je Marke fuer die gezeichnete Karte (keine Logos)
var LACK = {VW: ['#2d5fa8', '#16325e'], Opel: ['#e8b923', '#7a5a07'], Ford: ['#2f6fd0', '#173a75'], Renault: ['#f0c419', '#86630a'], Skoda: ['#3aa36a', '#1d5a39'],
 Hyundai: ['#4e7fd6', '#203f7d'], Toyota: ['#e04646', '#7a1d1d'], Mazda: ['#c8343a', '#6a1418'], Honda: ['#9aa3ad', '#4b5560'], Kia: ['#ff7a45', '#8a3615'],
 Seat: ['#e25a3a', '#7a2715'], Suzuki: ['#36b3d6', '#155a6e']};
var AUTO = '<path class="lack" d="M14 58c0-8 4-12 12-14l26-4c10-10 22-18 40-20h36c12 0 22 6 32 18l16 4c8 2 12 8 12 14v4c0 2-2 4-4 4h-18a16 16 0 0 0-32 0H70a16 16 0 0 0-32 0H18c-2 0-4-2-4-4z"/>' +
 '<path class="glas" d="M60 40c8-8 18-14 32-15h16v15zM113 25h14c10 0 18 5 25 15h-39z"/><path class="glanz" d="M30 46c30-4 90-6 140-2"/>' +
 '<circle class="rad" cx="54" cy="64" r="12"/><circle class="felge" cx="54" cy="64" r="5"/><circle class="rad" cx="150" cy="64" r="12"/><circle class="felge" cx="150" cy="64" r="5"/>' +
 '<path class="licht" d="M182 50h6v5h-7z"/>';

// ---------------------------------------------------------------- Zustand
var D, M = [], A = [], NACH_ID = {}, KARTEN = {};
var GRUND = {q: '', tipp: false, weg: 0, budget: [], aaWerk: false, leicht: false, ncap: 0, karo: [], marke: [], zuverl: [], merk: false, geteilt: null};
var F = JSON.parse(JSON.stringify(GRUND));
var AF = {preis: 0, km: 0, jahr: 0, entf: 0, aa: false};
var MERK = lsLesen('au-merk', {}), CHECK = lsLesen('au-check', {}), VERGL = [];
var JAHR = lsLesen('au-jahr', 0), SORT = 'empf', ASORT = 'preis';

function km(a, b, c, d) { var r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return 6371 * Math.sqrt(x * x + y * y); }
function name(m) { return m.marke + ' ' + m.modell; }
function voll(m) { return name(m) + ' ' + m.gen; }
function sterne(n) { var h = ''; for (var i = 1; i <= 5; i++) h += '<i class="' + (i <= n ? 'an' : '') + '">★</i>'; return '<span class="sterne" aria-label="' + n + ' von 5 Sternen">' + h + '</span>'; }
function linkHtml(url, text) { return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + '</a>'; }
function hostVon(url) { try { return new URL(url).hostname.replace(/^www\./, '').replace(/^assets\./, ''); } catch (e) { return url; } }
function quelle(url) { return url ? '<span class="q">Quelle: ' + linkHtml(url, hostVon(url)) + '</span>' : ''; }
function aaKurz(m) {
 if (m.aa.werk === 'extra') return 'Ab Werk als Extra ab ' + m.aa.ab;
 return m.aa.nach === 'leicht' ? 'Nachrüsten: einfach' : 'Nachrüsten: aufwendiger';
}

// ---------------------------------------------------------------- Live-Such-Links
function jahrAb() { return D.jahre_wahl.indexOf(JAHR) >= 0 ? JAHR : D.jahr_vorgabe; }
function mobileUrl(s) {
 var ms = s.ms.split(';');
 return 'https://suchen.mobile.de/fahrzeuge/search.html?isSearchRequest=true&s=Car&vc=Car&cn=DE&ms=' + ms[0] + '%3B' + ms[1] + '%3B%3B&p=' + D.budget[0] + '%3A' + D.budget[1] +
  '&fr=' + jahrAb() + '%3A&ll=' + D.mitte.lat + '%2C' + D.mitte.lon + '&rd=' + D.mitte.umkreis + '&sb=p&od=up';
}
function scoutUrl(s) {
 return 'https://www.autoscout24.de/lst/' + s.as + '?atype=C&cy=D&fregfrom=' + jahrAb() + '&pricefrom=' + D.budget[0] + '&priceto=' + D.budget[1] +
  '&zip=' + D.mitte.plz + '&zipr=' + D.mitte.umkreis + '&ustate=N%2CU&sort=price&desc=0';
}
function suchKnoepfe(s, klein) {
 var k = klein ? ' klein' : '';
 return '<a class="knopf such mobile' + k + '" href="' + esc(mobileUrl(s)) + '" target="_blank" rel="noopener noreferrer" data-such="m">mobile.de</a>' +
  '<a class="knopf such scout' + k + '" href="' + esc(scoutUrl(s)) + '" target="_blank" rel="noopener noreferrer" data-such="a">AutoScout24</a>';
}
function linksErneuern() {
 $$('[data-such-id]').forEach(function (box) {
  var s = JSON.parse(box.dataset.suchId);
  box.querySelectorAll('[data-such="m"]').forEach(function (a) { a.href = mobileUrl(s); });
  box.querySelectorAll('[data-such="a"]').forEach(function (a) { a.href = scoutUrl(s); });
 });
 $$('[data-jahr]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.jahr === jahrAb()); });
}
function jahrChips() {
 return '<span class="jw-titel">Erstzulassung ab</span>' + D.jahre_wahl.map(function (j) {
  return '<button class="chip" type="button" data-jahr="' + j + '" aria-pressed="false">' + j + '</button>'; }).join('');
}

// ---------------------------------------------------------------- Start
function laden() {
 var teile = window.AU_TEILE || [], kopf = teile.filter(function (t) { return t.titel; })[0];
 if (!kopf) { $('#anzahl').textContent = 'Die Daten konnten nicht geladen werden.'; return; }
 D = kopf;
 teile.forEach(function (t) { (t.modelle || []).forEach(function (m) { M.push(m); NACH_ID[m.id] = m; }); (t.angebote || []).forEach(function (a) { A.push(a); NACH_ID[a.id] = a; }); });
 M.forEach(function (m) {
  m._suche = [m.marke, m.modell, m.gen, m.karo, m.jahre, m.marke === 'VW' ? 'volkswagen' : ''].join(' ').toLowerCase();
  m._angebote = A.filter(function (a) { return a.modell === m.id; });
 });
 A.forEach(function (a) { a._entf = km(D.mitte.lat, D.mitte.lon, a.lat, a.lon); });
 if (history.state && history.state.au) try { history.replaceState(null, ''); } catch (x) {}
 var geteilt = /#merk=([^&]+)/.exec(location.hash);
 if (geteilt) F.geteilt = decodeURIComponent(geteilt[1]).split(',').filter(function (id) { return NACH_ID[id]; });
 kopfBauen(); wegeBauen(); schnellBauen(); filterBlattBauen(); kartenBauen(); angeboteBauen(); liveBauen(); radioBauen(); checkBauen(); wissenBauen();
 $('#stand').textContent = new Date(D.stand).toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit', year: 'numeric'});
 ereignisse(); zeigen(); angeboteZeigen(); linksErneuern(); bannerZeigen(); leisteMessen();
 // Sprung zu #abschnitt erst jetzt, wo die Karten stehen (sonst landet der Browser zu weit oben)
 var ziel = /^#[a-z]+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
 if (ziel) ziel.scrollIntoView();
}

// ---------------------------------------------------------------- Kopf
function kopfBauen() {
 var werte = {modelle: M.length, budget: M.filter(function (m) { return m.budget.lage === 'im'; }).length, angebote: A.length,
  radio: Math.min.apply(null, D.radios.map(function (r) { return r.preis; }))};
 $$('[data-zahl]').forEach(function (b) {
  var ziel = werte[b.dataset.zahl], t0 = null;
  if (WENIG) { b.textContent = ziel; return; }
  function schritt(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 1500); b.textContent = Math.round(ziel * (1 - Math.pow(1 - p, 3)));
   if (p < 1) requestAnimationFrame(schritt); }
  setTimeout(function () { requestAnimationFrame(schritt); }, 300);
 });
}
function wegeBauen() {
 var r = D.radios.slice().sort(function (a, b) { return a.preis - b.preis; })[0];
 // Rechnung aus den Einzelpreisen in 0-kopf.js: Radio + Rahmen/ISO/Antenne (je von-bis) + Werkstatt (0 = selbst einbauen)
 var neben = [[15, 40], [10, 25], [8, 20]], von = r.preis + neben.reduce(function (s, x) { return s + x[0]; }, 0), bis = r.preis + neben.reduce(function (s, x) { return s + x[1]; }, 0) + 150;
 $('#rechnung').innerHTML = '<div><span>Radio ab</span><b>' + zahl(r.preis) + ' €</b></div><div><span>Rahmen, Stecker, Antenne</span><b>' + (neben.reduce(function (s, x) { return s + x[0]; }, 0)) + '–' +
  neben.reduce(function (s, x) { return s + x[1]; }, 0) + ' €</b></div><div><span>Einbau</span><b>0–150 €</b></div><div class="summe"><span>Zusammen etwa</span><b>' + zahl(Math.round(von / 10) * 10) + '–' + zahl(Math.round(bis / 10) * 10) + ' €</b></div>' +
  '<p>Darum das Auto lieber <b>bis etwa ' + zahl(Math.floor((D.budget[1] - bis) / 100) * 100) + ' €</b> suchen – dann bleibt das Radio im Budget. Mit Lenkradtasten-Adapter kommt etwas dazu.</p>';
 var tipps = M.filter(function (m) { return m.tipp; });
 $('#wahl').innerHTML = '<h3>Unsere Wahl für Weg 1</h3><div class="wahl-raster">' + tipps.map(function (m, i) {
  return '<button class="wahl-karte" type="button" data-details="' + esc(m.id) + '" style="--lack:' + LACK[m.marke][0] + ';--lack2:' + LACK[m.marke][1] + '">' +
   '<span class="platz">' + (i + 1) + '</span><svg class="auto" viewBox="0 0 200 80" aria-hidden="true">' + AUTO + '</svg>' +
   '<b>' + esc(name(m)) + ' <small>' + esc(m.gen) + '</small></b>' + sterne(m.ncap.sterne) + '<span class="wk-text">' + esc(m.tipp) + '</span><span class="wk-mehr">Details ansehen →</span></button>';
 }).join('') + '</div>';
}

// ---------------------------------------------------------------- Schnellfilter + Filterblatt
function umschalten(liste, w) { var i = liste.indexOf(w); if (i >= 0) liste.splice(i, 1); else liste.push(w); }
function nurBudget(k) { return F.budget.length === 1 && F.budget[0] === k; }
var SCHNELL = [
 ['★ Unsere Wahl', function () { return F.tipp; }, function () { F.tipp = !F.tipp; }],
 ['Weg 1: Nachrüsten', function () { return F.weg === 1; }, function () { F.weg = F.weg === 1 ? 0 : 1; }],
 ['Weg 2: ab Werk', function () { return F.weg === 2; }, function () { F.weg = F.weg === 2 ? 0 : 2; }],
 ['Im Budget', function () { return nurBudget('im'); }, function () { F.budget = nurBudget('im') ? [] : ['im']; }],
 ['5 Sterne', function () { return F.ncap === 5; }, function () { F.ncap = F.ncap === 5 ? 0 : 5; }],
 ['Zuverlässig', function () { return F.zuverl.length === 1 && F.zuverl[0] === 'gut'; }, function () { F.zuverl = F.zuverl.length === 1 && F.zuverl[0] === 'gut' ? [] : ['gut']; }],
 ['Radio einfach nachrüstbar', function () { return F.leicht; }, function () { F.leicht = !F.leicht; }],
 ['Kompakt (größer)', function () { return F.karo.length === 1 && F.karo[0] === 'Kompakt'; }, function () { F.karo = F.karo.length === 1 && F.karo[0] === 'Kompakt' ? [] : ['Kompakt']; }]
];
function schnellBauen() {
 $('#schnell').innerHTML = SCHNELL.map(function (s, i) { return '<button class="chip" type="button" data-schnell="' + i + '" aria-pressed="false">' + esc(s[0]) + '</button>'; }).join('');
}
function zaehle(fn) { var z = {}; M.forEach(function (m) { [].concat(fn(m)).forEach(function (k) { if (k != null) z[k] = (z[k] || 0) + 1; }); }); return z; }
function chipsHtml(feld, werte, mehrfach) {
 return '<div class="chips">' + werte.map(function (w) {
  return '<button class="chip" type="button" data-feld="' + feld + '" data-wert="' + esc(w[0]) + '"' + (mehrfach ? ' data-mehr="1"' : '') + ' aria-pressed="false">' +
   esc(w[1]) + (w[2] != null ? ' <span class="n">' + w[2] + '</span>' : '') + '</button>'; }).join('') + '</div>';
}
function filterBlattBauen() {
 var b = zaehle(function (m) { return m.budget.lage; }), z = zaehle(function (m) { return m.zuverl.stufe; }), k = zaehle(function (m) { return m.karo; }), mk = zaehle(function (m) { return m.marke; });
 $('#filterInhalt').innerHTML =
  '<div class="fg"><h3>Weg zu Android Auto</h3>' + chipsHtml('weg', [[0, 'beide'], [1, 'Weg 1: Nachrüst-Radio'], [2, 'Weg 2: ab Werk']]) + '</div>' +
  '<div class="fg"><h3>Preis</h3><p class="klein">Wie gut das Modell in 1.500–3.000 € passt – laut Preisübersichten der Portale.</p>' +
   chipsHtml('budget', Object.keys(BUDGET).filter(function (x) { return b[x]; }).map(function (x) { return [x, BUDGET[x][0], b[x]]; }), true) + '</div>' +
  '<div class="fg"><h3>Android Auto</h3><label class="schalter">Ab Werk als Extra erhältlich<input type="checkbox" id="fWerk"></label>' +
   '<label class="schalter">Radio einfach nachrüstbar (Doppel-DIN-Fach)<input type="checkbox" id="fLeicht"></label></div>' +
  '<div class="fg"><h3>Euro-NCAP-Sterne</h3>' + chipsHtml('ncap', [[0, 'egal'], [4, 'ab 4'], [5, '5 Sterne']]) + '</div>' +
  '<div class="fg"><h3>Zuverlässigkeit</h3><p class="klein">Zusammengefasst aus ADAC-Pannenstatistik und TÜV-Report.</p>' +
   chipsHtml('zuverl', Object.keys(ZUV).filter(function (x) { return z[x]; }).map(function (x) { return [x, ZUV[x][0], z[x]]; }), true) + '</div>' +
  '<div class="fg"><h3>Größe</h3>' + chipsHtml('karo', Object.keys(k).map(function (x) { return [x, x, k[x]]; }), true) + '</div>' +
  '<div class="fg"><h3>Marke</h3>' + chipsHtml('marke', Object.keys(mk).sort().map(function (x) { return [x, x, mk[x]]; }), true) + '</div>';
}
function filterBlattSync() {
 $$('#filterInhalt [data-feld]').forEach(function (b) {
  var f = b.dataset.feld, w = b.dataset.wert;
  b.setAttribute('aria-pressed', b.dataset.mehr ? F[f].indexOf(w) >= 0 : String(F[f]) === w);
 });
 $('#fWerk').checked = F.aaWerk; $('#fLeicht').checked = F.leicht;
}
function aktiveFilter() {
 return (F.tipp ? 1 : 0) + (F.weg ? 1 : 0) + (F.budget.length ? 1 : 0) + (F.aaWerk ? 1 : 0) + (F.leicht ? 1 : 0) + (F.ncap ? 1 : 0) + (F.karo.length ? 1 : 0) + (F.marke.length ? 1 : 0) + (F.zuverl.length ? 1 : 0);
}

// ---------------------------------------------------------------- Filtern + Sortieren
function passt(m) {
 if (F.geteilt && F.geteilt.indexOf(m.id) < 0) return false;
 if (F.merk && !MERK[m.id]) return false;
 if (F.q) { var ws = F.q.toLowerCase().split(/\s+/); for (var i = 0; i < ws.length; i++) if (ws[i] && m._suche.indexOf(ws[i]) < 0) return false; }
 if (F.tipp && !m.tipp) return false;
 if (F.weg && m.weg !== F.weg) return false;
 if (F.budget.length && F.budget.indexOf(m.budget.lage) < 0) return false;
 if (F.aaWerk && m.aa.werk !== 'extra') return false;
 if (F.leicht && m.aa.nach !== 'leicht') return false;
 if (F.ncap && m.ncap.sterne < F.ncap) return false;
 if (F.karo.length && F.karo.indexOf(m.karo) < 0) return false;
 if (F.marke.length && F.marke.indexOf(m.marke) < 0) return false;
 if (F.zuverl.length && F.zuverl.indexOf(m.zuverl.stufe) < 0) return false;
 return true;
}
// Empfohlen: unsere Wahl zuerst, dann Weg 1, Budget, Zuverlaessigkeit, Sterne, Nachruesten – nur die Grundreihenfolge
function empf(m) { return (m.tipp ? 0 : 100) + (m.weg === 1 ? 0 : 50) + RANG_B[m.budget.lage] * 12 + RANG_Z[m.zuverl.stufe] * 10 + (5 - m.ncap.sterne) * 8 + (m.aa.nach === 'leicht' ? 0 : 4); }
function vergleicher() {
 return {
  empf: function (a, b) { return empf(a) - empf(b); },
  budget: function (a, b) { return RANG_B[a.budget.lage] - RANG_B[b.budget.lage] || empf(a) - empf(b); },
  ncap: function (a, b) { return b.ncap.sterne - a.ncap.sterne || b.ncap.jahr - a.ncap.jahr; },
  zuverl: function (a, b) { return RANG_Z[a.zuverl.stufe] - RANG_Z[b.zuverl.stufe] || empf(a) - empf(b); },
  jahr: function (a, b) { return (b.budget.jahr_bis || 0) - (a.budget.jahr_bis || 0) || empf(a) - empf(b); },
  km: function (a, b) { return (a.budget.km || 1e9) - (b.budget.km || 1e9); },
  name: function (a, b) { return voll(a).localeCompare(voll(b), 'de'); }
 }[SORT];
}
var TREFFER = [];
function zeigen() {
 TREFFER = M.filter(passt).sort(vergleicher());
 var box = $('#karten'), frag = document.createDocumentFragment();
 M.forEach(function (m) { KARTEN[m.id].hidden = true; });
 TREFFER.forEach(function (m) { var k = KARTEN[m.id]; k.hidden = false; frag.appendChild(k); });
 box.appendChild(frag);
 var im = TREFFER.filter(function (m) { return m.budget.lage === 'im'; }).length;
 $('#anzahl').innerHTML = (TREFFER.length === M.length ? '<b>' + M.length + ' Modelle</b>' : '<b>' + TREFFER.length + ' von ' + M.length + ' Modellen</b>') + ' <small>· ' + im + ' gut im Budget</small>';
 $('#leer').hidden = TREFFER.length > 0;
 $$('#schnell .chip').forEach(function (b) { b.setAttribute('aria-pressed', SCHNELL[+b.dataset.schnell][1]()); });
 var n = aktiveFilter(); $('#filterZahl').hidden = !n; $('#filterZahl').textContent = n;
 $('#filterZeigen').textContent = TREFFER.length + ' anzeigen';
 merkZahl(); bannerZeigen();
}
function merkZahl() { var m = Object.keys(MERK).length; $('#merkZahl').hidden = !m; $('#merkZahl').textContent = m; $('#merkKnopf').setAttribute('aria-pressed', F.merk); }

// ---------------------------------------------------------------- Karten (Modell)
function bildHtml(m, gross) {
 var l = LACK[m.marke] || ['#8892a0', '#3a4250'];
 return '<div class="bild' + (gross ? ' gross' : '') + '" style="--lack:' + l[0] + ';--lack2:' + l[1] + '"><div class="horizont"></div><div class="boden"></div>' +
  '<svg class="auto' + (m.karo === 'Kompakt' ? ' lang' : '') + '" viewBox="0 0 200 80" aria-hidden="true">' + AUTO + '</svg>' +
  '<div class="abz">' + (m.tipp ? '<span class="abzeichen erste">★ Unsere Wahl</span>' : '') + '<span class="abzeichen weg' + m.weg + '">Weg ' + m.weg + '</span></div>' +
  (gross ? '' : '<button class="herz" type="button" data-merk="' + esc(m.id) + '" aria-pressed="' + !!MERK[m.id] + '" aria-label="Merken"><svg viewBox="0 0 24 24">' +
   '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>') + '</div>';
}
function budgetZeile(m) {
 return m.budget.jahr_von ? 'Im Budget: Baujahr ' + m.budget.jahr_von + (m.budget.jahr_bis !== m.budget.jahr_von ? '–' + m.budget.jahr_bis : '') + ' · ca. ' + zahl(m.budget.km) + ' km' : esc(m.budget.text);
}
function kartenBauen() {
 var box = $('#karten'), frag = document.createDocumentFragment();
 var zeigeAn = 'IntersectionObserver' in window && !WENIG ? new IntersectionObserver(function (es) {
  es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('da'); zeigeAn.unobserve(e.target); } }); }, {rootMargin: '0px 0px -5% 0px'}) : null;
 M.forEach(function (m) {
  var a = document.createElement('article'); a.className = 'ku'; a.tabIndex = 0; a.dataset.id = m.id; a.setAttribute('aria-label', voll(m));
  a.innerHTML = bildHtml(m) +
   '<div class="meta"><h3>' + esc(name(m)) + ' <span class="gen">' + esc(m.gen) + '</span></h3></div>' +
   '<p class="zeile">' + esc(m.karo) + ' · gebaut ' + esc(m.jahre) + '</p>' +
   '<p class="ncap">' + sterne(m.ncap.sterne) + '<span>Euro NCAP ' + m.ncap.jahr + '</span></p>' +
   '<div class="marken"><span class="marke-b ' + BUDGET[m.budget.lage][1] + '">' + BUDGET[m.budget.lage][0] + '</span>' +
    '<span class="marke-b aa' + (m.aa.werk === 'extra' ? ' werk' : '') + '">' + esc(aaKurz(m)) + '</span>' +
    '<span class="marke-b ' + ZUV[m.zuverl.stufe][1] + '">' + ZUV[m.zuverl.stufe][0] + '</span></div>' +
   '<p class="zeile budget">' + budgetZeile(m) + '</p>' +
   (m.warnung ? '<p class="warn-z">⚠ ' + esc(m.warnung) + '</p>' : '') +
   (m._angebote.length ? '<p class="zeile hat-ang">' + m._angebote.length + ' echte' + (m._angebote.length === 1 ? 's Angebot' : ' Angebote') + ' in der Gegend</p>' : '') +
   '<div class="ku-fuss" data-such-id="' + esc(JSON.stringify(m.suche)) + '"><label class="vergl"><input type="checkbox" data-vergl="' + esc(m.id) + '"> Vergleichen</label>' +
    '<span class="such-paar">' + suchKnoepfe(m.suche, true) + '</span></div>';
  KARTEN[m.id] = a; frag.appendChild(a);
  if (zeigeAn) zeigeAn.observe(a); else a.classList.add('da');
 });
 box.appendChild(frag);
}

// ---------------------------------------------------------------- Merken, Teilen, Vergleich
function merken(id) {
 if (MERK[id]) delete MERK[id]; else MERK[id] = 1;
 lsSchreiben('au-merk', MERK);
 $$('[data-merk="' + id + '"]').forEach(function (b) { b.setAttribute('aria-pressed', !!MERK[id]); if (b.classList.contains('knopf')) b.textContent = MERK[id] ? '♥ Gemerkt' : '♡ Merken'; });
 toast(MERK[id] ? 'Gemerkt – oben beim Herz findest du alle.' : 'Aus der Merkliste genommen.');
 if (F.merk) { zeigen(); angeboteZeigen(); } else merkZahl();
}
function bannerZeigen() {
 var b = $('#banner');
 if (F.geteilt) {
  b.hidden = false;
  b.innerHTML = '<span>Geteilte Merkliste mit ' + F.geteilt.length + ' Einträgen</span><button class="knopf zweit klein" type="button" data-aktion="geteiltUebernehmen">In meine Merkliste</button>' +
   '<button class="knopf text klein" type="button" data-aktion="geteiltAus">Alle zeigen</button>';
  return;
 }
 if (!F.merk) { b.hidden = true; return; }
 var n = Object.keys(MERK).length; b.hidden = false;
 b.innerHTML = '<span>♥ Merkliste (' + n + ')' + (n ? ' – Modelle und Angebote' : ' – tippe bei einem Modell oder Angebot aufs Herz.') + '</span>' +
  (n ? '<button class="knopf zweit klein" type="button" data-aktion="merkTeilen">Als Link teilen</button>' : '') + '<button class="knopf text klein" type="button" data-aktion="merkAus">Alle zeigen</button>';
}
function kopieren(text, meldung) {
 function zeige() { window.prompt('Link kopieren:', text); }
 if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(meldung); }, zeige); else zeige();
}
function vergleich(id, an) {
 var i = VERGL.indexOf(id);
 if (an && i < 0) { if (VERGL.length >= 4) { toast('Höchstens 4 gleichzeitig vergleichen.'); $$('[data-vergl="' + id + '"]').forEach(function (c) { c.checked = false; }); return; } VERGL.push(id); }
 if (!an && i >= 0) VERGL.splice(i, 1);
 $$('[data-vergl]').forEach(function (c) { c.checked = VERGL.indexOf(c.dataset.vergl) >= 0; });
 $('#vergleichsleiste').hidden = !VERGL.length;
 $('#vergleichText').textContent = VERGL.length + (VERGL.length === 1 ? ' ausgewählt' : ' im Vergleich');
}
function vergleichZeigen() {
 if (VERGL.length < 2) { toast('Wähle mindestens zwei Modelle zum Vergleichen.'); return; }
 var ms = VERGL.map(function (id) { return NACH_ID[id]; });
 function zeile(titel, fn) { return '<tr><th>' + titel + '</th>' + ms.map(function (m) { return '<td>' + fn(m) + '</td>'; }).join('') + '</tr>'; }
 $('#vergleichInhalt').innerHTML = '<div class="vg-rahmen"><table class="vg"><thead><tr><th></th>' + ms.map(function (m) { return '<td>' + esc(voll(m)) + '</td>'; }).join('') + '</tr></thead><tbody>' +
  zeile('Weg', function (m) { return m.weg === 1 ? 'Weg 1: Nachrüst-Radio' : 'Weg 2: ab Werk'; }) +
  zeile('Preis', function (m) { return '<span class="marke-b ' + BUDGET[m.budget.lage][1] + '">' + BUDGET[m.budget.lage][0] + '</span><br>' + esc(m.budget.text); }) +
  zeile('Crashtest', function (m) { return sterne(m.ncap.sterne) + '<br>Euro NCAP ' + m.ncap.jahr; }) +
  zeile('ESP', function (m) { return esc(m.esp.text); }) +
  zeile('Airbags', function (m) { return esc(m.airbags.text); }) +
  zeile('Android Auto', function (m) { return esc(m.aa.text) + '<br><small>' + esc(m.aa.nach_text) + '</small>'; }) +
  zeile('Zuverlässigkeit', function (m) { return '<span class="marke-b ' + ZUV[m.zuverl.stufe][1] + '">' + ZUV[m.zuverl.stufe][0] + '</span><br>' + esc(m.zuverl.text); }) +
  zeile('Motor-Tipp', function (m) { return esc(m.motor.text); }) +
  zeile('Schwachstellen', function (m) { return '<ul class="mini">' + m.schwach.slice(0, 3).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>'; }) +
  zeile('', function (m) { return '<button class="knopf zweit klein" type="button" data-details="' + esc(m.id) + '">Details</button>'; }) +
  '</tbody></table></div>';
 blattAuf('#vergleichBlatt');
}

// ---------------------------------------------------------------- Details
function detailsZeigen(id) {
 var m = NACH_ID[id]; if (!m || !m.marke) return;
 var h = bildHtml(m, true) +
  '<div class="d-kopf"><div><h3>' + esc(name(m)) + ' <span class="gen">' + esc(m.gen) + '</span></h3><p class="zeile">' + esc(m.karo) + ' · gebaut ' + esc(m.jahre) + ' · Weg ' + m.weg + '</p></div>' +
   '<div class="d-ncap">' + sterne(m.ncap.sterne) + '<span>Euro NCAP ' + m.ncap.jahr + '</span></div></div>' +
  (m.tipp ? '<p class="d-tipp">★ <b>Unsere Wahl:</b> ' + esc(m.tipp) + '</p>' : '') + (m.warnung ? '<p class="d-warn">⚠ ' + esc(m.warnung) + '</p>' : '') +
  '<div class="d-knoepfe" data-such-id="' + esc(JSON.stringify(m.suche)) + '">' + suchKnoepfe(m.suche) +
   '<button class="knopf zweit" type="button" data-merk="' + esc(m.id) + '" aria-pressed="' + !!MERK[m.id] + '">' + (MERK[m.id] ? '♥ Gemerkt' : '♡ Merken') + '</button></div>' +
  '<div class="jahr-wahl klein-w">' + jahrChips() + '</div>' +
  '<div class="d-raster">' +
   '<div class="kasten ok"><h4>🛡 Sicherheit</h4><p><b>' + m.ncap.sterne + ' von 5 Sternen</b> bei Euro NCAP (' + m.ncap.jahr + '). ' + esc(m.ncap.hinweis || '') + '</p>' + quelle(m.ncap.url) +
    '<p><b>ESP:</b> ' + esc(m.esp.text) + '</p>' + quelle(m.esp.quelle) + '<p><b>Airbags:</b> ' + esc(m.airbags.text) + '</p>' + quelle(m.airbags.quelle) + '</div>' +
   '<div class="kasten aa-k"><h4>📱 Android Auto</h4><p><b>Ab Werk:</b> ' + esc(m.aa.text) + '</p><p><b>Nachrüsten (' + (m.aa.nach === 'leicht' ? 'einfach' : 'aufwendiger') + '):</b> ' + esc(m.aa.nach_text) + '</p>' + quelle(m.aa.quelle) +
    '<p><a href="#radio" data-aktion="zumRadio">Passende Radios ansehen →</a></p></div>' +
   '<div class="kasten"><h4>💶 Was es im Budget gibt</h4><p><span class="marke-b ' + BUDGET[m.budget.lage][1] + '">' + BUDGET[m.budget.lage][0] + '</span></p><p>' + esc(m.budget.text) + '</p>' + quelle(m.budget.quelle) +
    '<p class="zeile">Preise deutschlandweit laut Portal-Übersicht, Stand ' + new Date(D.stand).toLocaleDateString('de-DE') + '.</p></div>' +
   '<div class="kasten frage"><h4>🔧 Bekannte Schwachstellen</h4><ul class="liste">' + m.schwach.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
    '<ol class="quellen">' + m.schwach_q.map(function (q) { return '<li>' + linkHtml(q, hostVon(q)) + '</li>'; }).join('') + '</ol></div>' +
   '<div class="kasten"><h4>📊 Zuverlässigkeit</h4><p><span class="marke-b ' + ZUV[m.zuverl.stufe][1] + '">' + ZUV[m.zuverl.stufe][0] + '</span></p><p>' + esc(m.zuverl.text) + '</p>' + quelle(m.zuverl.quelle) + '</div>' +
   '<div class="kasten"><h4>⚙ Motor-Tipp</h4><p>' + esc(m.motor.text) + '</p>' + quelle(m.motor.quelle) + '</div>' +
   (m._angebote.length ? '<div class="kasten breit"><h4>📍 Echte Angebote dieses Modells (Momentaufnahme)</h4><div class="angebote eng">' + m._angebote.map(angebotHtml).join('') + '</div></div>' : '') +
  '</div>';
 $('#detailInhalt').innerHTML = h;
 $('#detailTitel').textContent = voll(m);
 linksErneuern();
 blattAuf('#detailBlatt');
 $('#detailInhalt').scrollTop = 0;
}

// ---------------------------------------------------------------- Echte Angebote
var ACHIPS = [
 ['bis 2.500 €', function () { return AF.preis === 2500; }, function () { AF.preis = AF.preis === 2500 ? 0 : 2500; }],
 ['bis 180.000 km', function () { return AF.km === 180000; }, function () { AF.km = AF.km === 180000 ? 0 : 180000; }],
 ['ab Baujahr 2014', function () { return AF.jahr === 2014; }, function () { AF.jahr = AF.jahr === 2014 ? 0 : 2014; }],
 ['bis 40 km entfernt', function () { return AF.entf === 40; }, function () { AF.entf = AF.entf === 40 ? 0 : 40; }],
 ['mit Android Auto', function () { return AF.aa; }, function () { AF.aa = !AF.aa; }]
];
function angeboteBauen() {
 $('#angeboteVorspann').innerHTML = '<span class="stand-hinweis">Stand ' + new Date(D.stand).toLocaleDateString('de-DE') + '</span> ' + esc(D.angebote_hinweis) +
  ' Unfallwagen mit ausgelösten Airbags sind hier bewusst nicht dabei.';
 $('#angebotChips').innerHTML = ACHIPS.map(function (c, i) { return '<button class="chip" type="button" data-achip="' + i + '" aria-pressed="false">' + esc(c[0]) + '</button>'; }).join('');
}
function angebotHtml(a) {
 var m = NACH_ID[a.modell];
 return '<article class="ang" data-angebot="' + esc(a.id) + '"><div class="ang-preis"><b>' + zahl(a.preis) + ' €</b><span>' + esc(a.anbieter) + '</span></div>' +
  '<div class="ang-mitte"><h4>' + esc(a.titel) + '</h4><p class="ang-daten"><span>EZ ' + esc(a.ez) + '</span><span>' + zahl(a.km) + ' km</span><span>TÜV ' + esc(a.tuev || 'nicht angegeben') + '</span>' +
   '<span>📍 ' + esc(a.ort) + ' · ca. ' + Math.round(a._entf) + ' km</span></p>' +
   (a.aa ? '<p class="ang-aa">📱 Android Auto laut Anzeige</p>' : '') + '<p class="ang-hinweis">' + esc(a.hinweis) + '</p>' +
   (m ? '<button class="knopf text klein" type="button" data-details="' + esc(m.id) + '">Was taugt der ' + esc(voll(m)) + '?</button>' : '') + '</div>' +
  '<div class="ang-rechts"><button class="herz klein" type="button" data-merk="' + esc(a.id) + '" aria-pressed="' + !!MERK[a.id] + '" aria-label="Angebot merken"><svg viewBox="0 0 24 24">' +
   '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>' +
   '<a class="knopf zweit klein" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">Zum Inserat</a><small>' + esc(hostVon(a.url)) + '</small></div></article>';
}
function angeboteZeigen() {
 var liste = A.filter(function (a) {
  if (F.geteilt && F.geteilt.indexOf(a.id) < 0) return false;
  if (F.merk && !MERK[a.id]) return false;
  return !(AF.preis && a.preis > AF.preis) && !(AF.km && a.km > AF.km) && !(AF.jahr && a.jahr < AF.jahr) && !(AF.entf && a._entf > AF.entf) && !(AF.aa && !a.aa);
 }).sort({preis: function (a, b) { return a.preis - b.preis; }, km: function (a, b) { return a.km - b.km; }, jahr: function (a, b) { return b.jahr - a.jahr || a.preis - b.preis; },
  entf: function (a, b) { return a._entf - b._entf; }}[ASORT]);
 $('#angebotListe').innerHTML = liste.map(angebotHtml).join('');
 $('#angebotLeer').hidden = liste.length > 0;
 $$('#angebotChips .chip').forEach(function (b) { b.setAttribute('aria-pressed', ACHIPS[+b.dataset.achip][1]()); });
}

// ---------------------------------------------------------------- Live-Suche, Radio, Checkliste, Wissen
function liveBauen() {
 $('#jahrWahl').innerHTML = jahrChips();
 var gesehen = {}, liste = [];
 M.slice().sort(function (a, b) { return empf(a) - empf(b); }).forEach(function (m) {
  var k = m.suche.ms; if (gesehen[k]) { gesehen[k].gens.push(m.gen); return; }
  gesehen[k] = {m: m, gens: [m.gen]}; liste.push(gesehen[k]);
 });
 $('#liveRaster').innerHTML = liste.map(function (x) {
  var l = LACK[x.m.marke];
  return '<div class="live" data-such-id="' + esc(JSON.stringify(x.m.suche)) + '" style="--lack:' + l[0] + '"><div class="live-kopf"><b>' + esc(name(x.m)) + '</b><small>' + esc(x.gens.join(' / ')) + '</small></div>' +
   '<div class="such-paar">' + suchKnoepfe(x.m.suche, true) + '</div></div>';
 }).join('');
}
function radioBauen() {
 $('#radioRaster').innerHTML = D.radios.map(function (r) {
  return '<article class="radio-karte' + (r.tipp ? ' beste' : '') + '">' + (r.tipp ? '<span class="abzeichen erste">★ Günstigstes</span>' : '') +
   '<div class="mini-radio" aria-hidden="true"><i></i><i></i><i></i></div><h3>' + esc(r.marke) + ' <span>' + esc(r.modell) + '</span></h3>' +
   '<p class="r-preis"><b>ab ' + zahl(r.preis) + ' €</b></p><p class="zeile">' + esc(r.zoll).replace('.', ',') + '-Zoll-Bildschirm · Android Auto ' + esc(r.aa) + '</p>' +
   '<p class="zeile">' + esc(r.preis_text) + '</p><p class="r-links">' + linkHtml(r.preis_quelle, 'Preisvergleich') + ' · ' + linkHtml(r.hersteller, 'Hersteller') + '</p></article>';
 }).join('');
 $('#radioHinweis').textContent = D.radio_hinweis;
 $('#einbauTab').innerHTML = '<tbody>' + D.einbau.map(function (e) { return '<tr><td>' + esc(e.was) + '</td><td class="z">' + esc(e.preis) + '</td></tr>'; }).join('') + '</tbody>';
 $('#einbauText').textContent = D.einbau_text;
 $('#einbauQuellen').innerHTML = D.einbau_quellen.map(function (q) { return '<li>' + linkHtml(q, hostVon(q)) + '</li>'; }).join('');
}
var CHECKS = [
 ['Vor dem Termin', '📞', [
  ['inserat', 'Anzeige genau lesen: Unfall, „beschädigt“, „Bastler“ oder „Export“? Dann lieber weiter.'],
  ['fragen', 'Am Telefon fragen: Scheckheft, Rechnungen, letzter TÜV-Bericht, wie viele Vorbesitzer?'],
  ['vorkasse', 'Nie vorab Geld überweisen oder „reservieren“ – auch nicht kleine Beträge.'],
  ['begleitung', 'Nicht allein hinfahren, tagsüber, und das Auto an der Adresse des Verkäufers ansehen.']]],
 ['Beim Ansehen', '🔍', [
  ['tuev', 'TÜV noch mindestens ein Jahr gültig – besser frisch. Den Bericht zeigen lassen.'],
  ['rost', 'Rost suchen: Radläufe, Schweller unter den Türen, Türkanten, Heckklappe, unter dem Auto.'],
  ['kilometer', 'Kilometer glaubwürdig? Mit Scheckheft, Rechnungen und alten TÜV-Berichten vergleichen.'],
  ['unfall', 'Unfallspuren: ungleiche Spalten, Farbunterschiede im Lack, Lacknebel an Gummis.'],
  ['kaltstart', 'Motor kalt starten lassen: kein Rasseln (Steuerkette), kein blauer Rauch.'],
  ['lampen', 'Nach dem Start gehen alle Warnlampen aus – Airbag, ESP, Motor.'],
  ['esp', 'ESP vorhanden? Taste oder Lampe suchen – wichtig bei Baujahren vor 2010.'],
  ['schacht', 'Radio-Fach ansehen: normales Doppel-DIN-Fach oder eigene Bauform?'],
  ['aa', 'Hat es Android Auto ab Werk: Handy und Kabel mitnehmen und gleich ausprobieren.']]],
 ['Probefahrt', '🛣', [
  ['dauer', 'Mindestens 20 Minuten fahren, auch Landstraße und ein Stück Autobahn.'],
  ['bremse', 'Bremst geradeaus, lenkt nicht schief, kein Poltern über Bodenwellen.'],
  ['kupplung', 'Gänge gehen leicht, die Kupplung greift nicht erst ganz oben.']]],
 ['Beim Kauf', '🤝', [
  ['bar', 'Erst alles prüfen, dann bar zahlen – gegen unterschriebenen Kaufvertrag.'],
  ['vertrag', 'Schriftlicher Kaufvertrag: bekannte Unfälle und Mängel und „unfallfrei laut Verkäufer“ hineinschreiben.'],
  ['papiere', 'Fahrzeugschein und Fahrzeugbrief (Teil I und II): Name passt zum Verkäufer, Fahrgestellnummer passt zum Auto.'],
  ['schluessel', 'Beide Schlüssel, Serviceheft und Rechnungen mitnehmen.'],
  ['check', 'Unsicher? Vorher einen Gebrauchtwagen-Check machen lassen, z. B. bei TÜV oder Dekra (kostet extra).']]]
];
function checkBauen() {
 $('#checkRaster').innerHTML = CHECKS.map(function (g) {
  return '<div class="check-gruppe"><h3><span>' + g[1] + '</span>' + esc(g[0]) + '</h3>' + g[2].map(function (c) {
   return '<label class="check"><input type="checkbox" data-check="' + c[0] + '"' + (CHECK[c[0]] ? ' checked' : '') + '><span class="kreis"></span><span>' + esc(c[1]) + '</span></label>'; }).join('') + '</div>';
 }).join('');
 checkZaehlen();
}
function checkZaehlen() {
 var alle = $$('[data-check]').length, an = $$('[data-check]:checked').length;
 $('#checkZahl').textContent = an + ' von ' + alle + ' erledigt';
 $('#checkBalken').style.width = (alle ? an / alle * 100 : 0) + '%';
}
function wissenBauen() {
 var stand = new Date(D.stand).toLocaleDateString('de-DE');
 var tipps = [
  ['📅', 'Stand der Daten', 'Gesammelt am ' + stand + '. Preise sind deutschlandweite Übersichten der Portale, Angebote eine Momentaufnahme – beides ändert sich schnell.'],
  ['⭐', 'Alte Crashtests', 'Euro NCAP hat die Prüfung 2009 strenger gemacht. Fünf Sterne von 2005 oder 2007 sind nicht so viel wert wie fünf Sterne von 2012. Bei jedem Modell steht das Testjahr.'],
  ['🛡', 'ESP ist Pflicht', 'Bei Corsa D (vor 2009), Clio III (vor Mai 2009), Fabia II (vor 2010) und frühen Mazda 2 Diesel war ESP nicht immer an Bord. Diese Baujahre nur mit nachgewiesenem ESP.'],
  ['📱', 'Weg 2 im Inserat erkennen', 'Suchwörter: „Android Auto“, „App-Connect“ (VW), „SmartLink“ (Skoda), „IntelliLink R 4.0“ (Opel), „Full Link“ (Seat). Steht nur „Bluetooth“ oder „USB“, ist es kein Android Auto.'],
  ['🔌', 'Handy und Kabel', 'Alle Radios hier verbinden das Handy per USB-Kabel. Ein gutes, kurzes Kabel macht den Unterschied – billige Kabel brechen die Verbindung oft ab.'],
  ['⛓', 'Steuerkette und Zahnriemen', 'Bei kleinen VW-Turbomotoren (TSI) bis etwa 2014 kann die Steuerkette Ärger machen, beim Ford 1.0 EcoBoost der Zahnriemen im Öl. Nach Belegen fragen.'],
  ['📚', 'Woher die Angaben stammen', 'ADAC-Gebrauchtwagenberichte und Autokatalog, TÜV-Report 2026 (über AutoBild), Euro NCAP und Herstellermeldungen, Händler für Radios und Einbaurahmen.']
 ];
 $('#tipps').innerHTML = tipps.map(function (t) { return '<div class="tipp"><div class="gross">' + t[0] + '</div><b>' + esc(t[1]) + '</b>' + esc(t[2]) + '</div>'; }).join('');
 var det = $('#aussortiert');
 det.querySelector('summary').textContent = 'Angesehen und aussortiert (' + D.abgelehnt.length + ') – warum diese nicht auf der Liste stehen';
 det.querySelector('ul').innerHTML = D.abgelehnt.map(function (a) { return '<li><b>' + esc(a.name) + '</b> – ' + esc(a.grund) + ' ' + linkHtml(a.quelle, 'Quelle') + '</li>'; }).join('');
}

// ---------------------------------------------------------------- Blaetter + Toast (Zurueck-Taste schliesst das oberste Blatt)
var STAPEL = [];
function obenBlatt() { return STAPEL.length ? STAPEL[STAPEL.length - 1].blatt : null; }
function blattAuf(sel) {
 var b = $(sel), alt = obenBlatt();
 if (alt === b) return;
 if (alt) alt.hidden = true;
 STAPEL.push({blatt: b, vorher: alt ? null : document.activeElement});
 try { history.pushState({au: STAPEL.length}, ''); } catch (x) {}
 b.hidden = false; $('#schleier').hidden = false; document.body.style.overflow = 'hidden';
 var zu = b.querySelector('.zu'); if (zu) zu.focus({preventScroll: true});
}
function ebeneZu() {
 var e = STAPEL.pop(); if (!e) return;
 e.blatt.hidden = true;
 var drunter = obenBlatt();
 if (drunter) drunter.hidden = false;
 else { $('#schleier').hidden = true; document.body.style.overflow = ''; if (e.vorher && e.vorher.focus) e.vorher.focus({preventScroll: true}); }
}
function blattZu() { if (STAPEL.length) history.back(); }
function alleZu(dann) { if (!STAPEL.length) { dann(); return; } var n = STAPEL.length; WARTET = dann; history.go(-n); }
var WARTET = null, TOAST_UHR;
function toast(t) { var e = $('#toast'); e.textContent = t; e.classList.add('zeigen'); clearTimeout(TOAST_UHR); TOAST_UHR = setTimeout(function () { e.classList.remove('zeigen'); }, 2600); }
function leisteMessen() { document.documentElement.style.setProperty('--leiste-h', $('#leiste').offsetHeight + 'px'); }
function zuModellen() { var z = $('#modelle'); window.scrollTo({top: z.getBoundingClientRect().top + window.scrollY - $('#leiste').offsetHeight + 4, behavior: WENIG ? 'auto' : 'smooth'}); }

// ---------------------------------------------------------------- Ereignisse
function ereignisse() {
 var suchUhr;
 $('#suche').addEventListener('input', function (e) { clearTimeout(suchUhr); suchUhr = setTimeout(function () { F.q = e.target.value.trim(); zeigen(); }, 120); });
 $('#suche').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.target.blur(); zuModellen(); } });
 $('#sort').addEventListener('change', function (e) { SORT = e.target.value; zeigen(); });
 $('#angebotSort').addEventListener('change', function (e) { ASORT = e.target.value; angeboteZeigen(); });
 $('#filterKnopf').addEventListener('click', function () { filterBlattSync(); blattAuf('#filterBlatt'); });
 $('#merkKnopf').addEventListener('click', function () { F.merk = !F.merk; F.geteilt = null; zeigen(); angeboteZeigen(); zuModellen(); });
 $('#schnell').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; SCHNELL[+b.dataset.schnell][2](); zeigen(); });
 $('#angebotChips').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; ACHIPS[+b.dataset.achip][2](); angeboteZeigen(); });
 $('#filterInhalt').addEventListener('click', function (e) {
  var b = e.target.closest('[data-feld]'); if (!b) return;
  var f = b.dataset.feld, w = b.dataset.wert;
  if (b.dataset.mehr) umschalten(F[f], w); else F[f] = isNaN(parseFloat(w)) ? w : parseFloat(w);
  filterBlattSync(); zeigen();
 });
 $('#filterInhalt').addEventListener('change', function (e) {
  if (e.target.id === 'fWerk') F.aaWerk = e.target.checked; else if (e.target.id === 'fLeicht') F.leicht = e.target.checked; else return;
  zeigen();
 });
 $('#karten').addEventListener('click', function (e) {
  if (e.target.closest('a')) return;
  var h = e.target.closest('[data-merk]'); if (h) { e.stopPropagation(); merken(h.dataset.merk); return; }
  if (e.target.closest('.vergl')) return;
  var k = e.target.closest('.ku'); if (k) detailsZeigen(k.dataset.id);
 });
 $('#karten').addEventListener('change', function (e) { var c = e.target.closest('[data-vergl]'); if (c) vergleich(c.dataset.vergl, c.checked); });
 $('#karten').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.classList.contains('ku')) detailsZeigen(e.target.dataset.id); });
 $('#checkRaster').addEventListener('change', function (e) {
  var c = e.target.closest('[data-check]'); if (!c) return;
  if (c.checked) CHECK[c.dataset.check] = 1; else delete CHECK[c.dataset.check];
  lsSchreiben('au-check', CHECK); checkZaehlen();
 });
 document.addEventListener('click', function (e) {
  var j = e.target.closest('[data-jahr]'); if (j) { JAHR = +j.dataset.jahr; lsSchreiben('au-jahr', JAHR); linksErneuern(); toast('Suche jetzt ab Baujahr ' + JAHR + '.'); return; }
  var w = e.target.closest('[data-weg]'); if (w) { F.weg = +w.dataset.weg; F.budget = []; zeigen(); zuModellen(); return; }
  var m = e.target.closest('#detailInhalt [data-merk], #angebotListe [data-merk]'); if (m) { merken(m.dataset.merk); return; }
  var d = e.target.closest('[data-details]'); if (d) { detailsZeigen(d.dataset.details); return; }
  var a = e.target.closest('[data-aktion]'); if (!a) return;
  var was = a.dataset.aktion;
  if (was === 'schliessen') blattZu();
  else if (was === 'zumRadio') { e.preventDefault(); alleZu(function () { $('#radio').scrollIntoView({behavior: WENIG ? 'auto' : 'smooth'}); }); }
  else if (was === 'zuruecksetzen') { var g = F.geteilt, mk = F.merk; F = JSON.parse(JSON.stringify(GRUND)); F.geteilt = g; F.merk = mk; $('#suche').value = ''; if (!$('#filterBlatt').hidden) filterBlattSync(); zeigen(); }
  else if (was === 'vergleichen') vergleichZeigen();
  else if (was === 'vergleichLeeren') { VERGL = []; vergleich('', false); }
  else if (was === 'merkTeilen') kopieren(location.href.split('#')[0] + '#merk=' + encodeURIComponent(Object.keys(MERK).join(',')), 'Link kopiert – einfach im Chat einfügen.');
  else if (was === 'merkAus') { F.merk = false; zeigen(); angeboteZeigen(); }
  else if (was === 'geteiltUebernehmen') { F.geteilt.forEach(function (id) { MERK[id] = 1; }); lsSchreiben('au-merk', MERK); toast('In deine Merkliste übernommen.'); F.geteilt = null; F.merk = true; history.replaceState(null, '', location.pathname); zeigen(); angeboteZeigen(); }
  else if (was === 'geteiltAus') { F.geteilt = null; history.replaceState(null, '', location.pathname); zeigen(); angeboteZeigen(); }
  else if (was === 'checkLeeren') { CHECK = {}; lsSchreiben('au-check', CHECK); $$('[data-check]').forEach(function (c) { c.checked = false; }); checkZaehlen(); }
 });
 $('#schleier').addEventListener('click', blattZu);
 document.addEventListener('keydown', function (e) { if (e.key === 'Escape') blattZu(); });
 window.addEventListener('popstate', function (e) {
  var ziel = (e.state && e.state.au) || 0;
  while (STAPEL.length > ziel) ebeneZu();
  if (!STAPEL.length && WARTET) { var f = WARTET; WARTET = null; setTimeout(f, 30); }
 });
 new IntersectionObserver(function (es) { $('#leiste').classList.toggle('schwebt', !es[0].isIntersecting); }, {threshold: 0}).observe($('#held'));
 window.addEventListener('resize', leisteMessen);
}

laden();
})();
