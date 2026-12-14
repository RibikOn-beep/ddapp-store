/* NutriRO — „Ce gătesc azi?” (aprobat Dorel, 14 dec 2026; macheta în E:/dev/Pagina web/ce gatesc/).
   „Propunerile noastre”: 4 rețete pe zi, aceleași pentru toată lumea (alese după data zilei), plus „Alte 4” și
   „Trimite-le cuiva” (linkul duce exact la propunerile trimise). „Mi-e poftă de…”: butoane care se combină.
   Banda de post apare singură în cele patru posturi de peste an. „Fac cu ce am” e în frigider.js și nu se atinge aici.
   Datele: retete/frigider-date.json, rândul unei rețete: [slug, titlu, kcal, proteine, minute, semne, ingrediente, masă, fel];
   semne: s = de post, p = multe proteine, c = puține calorii, v = vegetarian, m = cu carne/pește, t = tradițional. */
(function () {
  'use strict';
  var rad = document.querySelector('[data-cg]');
  if (!rad) return;
  var $ = function (s) { return rad.querySelector(s); };
  var R = [], dupaSlug = {}, azi = [], vazute = {}, alese = {}, rez = [], arataNr = 0, PAS = 8;

  function ev(n) { try { if (window.clarity) window.clarity('event', n); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function zec(x) { return String(Math.round(x)).replace('.', ','); }

  // ── data de azi și zarul ei: aceeași zi → aceleași propuneri pentru toată lumea ──
  var d0 = new Date(), Y = d0.getFullYear();
  var ziua = Y * 10000 + (d0.getMonth() + 1) * 100 + d0.getDate();
  function zar(seed) {  // mulberry32
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function amesteca(a, rnd) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ── posturile de peste an (calendarul ortodox): Paștele după Meeus, pe stil vechi, +13 zile ──
  function pasti(y) {
    var a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
    var l = Math.floor((d + e + 114) / 31), z = (d + e + 114) % 31 + 1;
    return new Date(y, l - 1, z + 13);
  }
  var LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  function zi(dt, n) { return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n); }
  function postAzi() {
    var t = new Date(Y, d0.getMonth(), d0.getDate()), P = pasti(Y);
    var posturi = [
      ['Postul Crăciunului', new Date(Y, 10, 15), new Date(Y, 11, 24)],
      ['Postul Paștelui', zi(P, -48), zi(P, -1)],
      ['Postul Sfinților Petru și Pavel', zi(P, 57), new Date(Y, 5, 28)],
      ['Postul Sfintei Marii', new Date(Y, 7, 1), new Date(Y, 7, 14)]
    ];
    for (var i = 0; i < posturi.length; i++) {
      if (t >= posturi[i][1] && t <= posturi[i][2]) return { nume: posturi[i][0], pana: posturi[i][2] };
    }
    return null;
  }
  var POST = postAzi();

  // ── cardul: fotografia felului (assets/ce-gatesc/<cheie>.webp) sau, cât lipsește, simbolul; aceeași regulă ca fel_cg()
  //    din genereaza_retete.py. Pozele existente vin în data-img, scris de generator. ──
  var IMG = {};
  (rad.getAttribute('data-img') || '').split(',').forEach(function (k) { if (k) IMG[k] = 1; });
  var VIMG = rad.getAttribute('data-v') || '1';
  function are(w, lista) { return lista.some(function (x) { return w[x]; }); }
  var FELURI = [
    [function (w, r) { return r[8] === 'supe_ciorbe'; }, 'ciorba'], [function (w, r) { return r[7] === 'desert' || r[8] === 'deserturi'; }, 'desert'],
    [function (w, r) { return r[8] === 'salate' || w.salata; }, 'salata'],
    [function (w) { return are(w, ['peste', 'cod', 'somon', 'ton', 'macrou', 'pastrav', 'hering', 'crap', 'salau', 'dorada', 'biban', 'hamsii', 'creveti']); }, 'peste'],
    [function (w) { return are(w, ['sarmale', 'sarmalute']); }, 'sarmale'],
    [function (w) { return are(w, ['paste', 'spaghete', 'tagliatelle', 'lasagna', 'penne', 'macaroane', 'taitei', 'fusilli']); }, 'paste'],
    [function (w, r) { return r[5].indexOf('s') < 0 && are(w, ['pui', 'curcan']); }, 'pui'],
    [function (w, r) { return r[5].indexOf('s') < 0 && r[5].indexOf('m') >= 0; }, 'carne'],
    [function (w) { return are(w, ['cartofi', 'cartof']); }, 'cartofi'],
    [function (w) { return are(w, ['omleta', 'oua', 'ou', 'ochiuri', 'frittata', 'shakshuka']); }, 'oua'],
    [function (w) { return are(w, ['mamaliga', 'mamaliguta', 'polenta']); }, 'mamaliga'],
    [function (w) { return are(w, ['fasole', 'linte', 'naut', 'mazare', 'iahnie']); }, 'leguminoase'],
    [function (w) { return are(w, ['ciuperci', 'pleurotus', 'champignon']); }, 'ciuperci'],
    [function (w, r) { return r[7] === 'mic_dejun'; }, 'mic-dejun'], [function (w, r) { return r[7] === 'gustare' || r[8] === 'gustari'; }, 'gustare'],
    [function (w, r) { return r[5].indexOf('s') >= 0 || r[5].indexOf('v') >= 0; }, 'legume']
  ];
  // Banda grupei (varianta 2, aleasă de Dorel, 14 dec 2026): pictograma grupei, decolorată, și numele grupei scris mare.
  // Pictograma e a grupei, nu poza rețetei; rețetele de post au mereu grupa „De post”. La fel în genereaza_retete.py (GRUPE_CG).
  var GRUPE = { ciorba: 'Ciorbe și supe', desert: 'Deserturi', salata: 'Salate', peste: 'Pește', sarmale: 'Sarmale', paste: 'Paste',
    pui: 'Pui și curcan', carne: 'Cu carne', cartofi: 'Cu cartofi', oua: 'Cu ouă', mamaliga: 'Cu mămăligă', leguminoase: 'Fasole și linte',
    ciuperci: 'Cu ciuperci', 'mic-dejun': 'Mic dejun', gustare: 'Gustări', legume: 'Cu legume', general: 'Fel principal' };
  function fel(r) {
    var w = {};
    r[0].split('-').forEach(function (x) { w[x] = 1; });
    for (var i = 0; i < FELURI.length; i++) if (FELURI[i][0](w, r)) return FELURI[i][1];
    return 'general';
  }
  // Pictogramele cu brânză, ou, carne sau iaurt nu apar lângă o rețetă de post (la fel ca NU_POST_CG în genereaza_retete.py).
  var NU_POST = { mamaliga: 1, oua: 1, carne: 1, pui: 1, peste: 1, 'mic-dejun': 1, gustare: 1 };
  function grupa(r) { var k = fel(r); if (r[5].indexOf('s') >= 0 && NU_POST[k]) k = 'legume'; return [k, GRUPE[k]]; }  // rețetele de post își arată felul; „de post” e etichetă mică
  function ic(k, cls) { return IMG[k] ? '<img class="' + cls + '" src="../assets/ce-gatesc/' + k + '.webp?v=' + VIMG + '" alt="" loading="lazy">' : ''; }
  function card(r, eticheta) {
    var g = grupa(r);
    var et = eticheta ? '<span class="cg-et">' + esc(eticheta) + '</span>' : '';
    var timp = r[4] ? '<span>' + (IMG.ceas ? ic('ceas', 'cg-ceas') : '⏱') + ' ' + r[4] + ' min</span>' : '';
    return '<a class="cg-card" href="' + r[0] + '.html" data-cg-r><span class="cg-ph' + (eticheta ? ' cg-ph-et' : '') + '">' + et + ic(g[0], 'cg-gr-ic') +
      '<span class="cg-gn"><small>Grupa' + (r[5].indexOf('s') >= 0 ? ' · <i>de post</i>' : '') + '</small>' + esc(g[1]) + '</span></span><span class="cg-cb"><b>' + esc(r[1]) + '</b><span class="cg-meta"><span class="cg-kc">' + zec(r[2]) + ' kcal</span>' + timp +
      '<span>' + String(Math.round(r[3] * 10) / 10).replace('.', ',') + ' g proteine</span></span></span></a>';
  }

  // ── „Propunerile noastre” ──
  var MASA = { pranz: 1, cina: 1 };
  var FARA_DULCE = function (r) { return r[8] !== 'deserturi' && r[8] !== 'gustari' && r[7] !== 'desert'; };
  var SLOTURI = [
    ['Ceva rapid', function (r) { return MASA[r[7]] && FARA_DULCE(r) && r[4] > 0 && r[4] <= 20 && r[2] >= 120; }],
    ['Ca la mama acasă', function (r) {
      return MASA[r[7]] && FARA_DULCE(r) && r[5].indexOf('t') >= 0 && r[2] >= 200 && r[2] <= 550 && (!POST || r[5].indexOf('s') >= 0);
    }],
    ['Ceva mai ușor', function (r) { return MASA[r[7]] && FARA_DULCE(r) && r[2] > 0 && r[2] < 220; }],
    // a patra, ca să fie 2 × 2 pe telefon (cerut de Dorel, 14 dec 2026)
    ['Te ține sătul', function (r) { return MASA[r[7]] && FARA_DULCE(r) && r[5].indexOf('p') >= 0 && r[2] >= 250 && r[2] <= 650; }]
  ];
  function alege(rnd, fara) {
    var luate = [], feluri = {};  // cele 4 propuneri, din feluri diferite (nu două salate)
    SLOTURI.forEach(function (s) {
      var bazin = R.filter(function (r) { return s[1](r) && !fara[r[0]] && luate.indexOf(r) < 0 && !feluri[fel(r)]; });
      if (!bazin.length) bazin = R.filter(function (r) { return s[1](r) && !fara[r[0]] && luate.indexOf(r) < 0; });
      if (!bazin.length) bazin = R.filter(function (r) { return s[1](r) && luate.indexOf(r) < 0; });
      if (bazin.length) { luate.push(bazin[Math.floor(rnd() * bazin.length)]); feluri[fel(luate[luate.length - 1])] = 1; }
    });
    return luate;
  }
  function arataAzi(trimise) {
    $('[data-cg-azi]').innerHTML = azi.map(function (r, i) { return card(r, trimise ? null : SLOTURI[i] && SLOTURI[i][0]); }).join('');
    azi.forEach(function (r) { vazute[r[0]] = 1; });
  }

  function trimite() {
    var url = location.origin + location.pathname + '?idei=' + azi.map(function (r) { return r[0]; }).join(',') + '#propuneri';
    var text = 'Ce gătim azi? Uite ce mi-a propus NutriRO:\n' +
      azi.map(function (r) { return '• ' + r[1] + ' (' + zec(r[2]) + ' kcal)'; }).join('\n') + '\n';
    var msg = $('[data-cg-mesaj]');
    ev('propuneri_trimite');
    if (navigator.share) {
      navigator.share({ title: 'Ce gătim azi?', text: text, url: url }).catch(function () {});
      return;
    }
    var tot = text + url;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(tot).then(function () {
        msg.textContent = 'Am copiat propunerile. Lipește-le unde vrei: WhatsApp, Messenger, e-mail.';
      }, function () { window.prompt('Copiază și trimite:', tot); });
    } else {
      window.prompt('Copiază și trimite:', tot);
    }
  }

  // ── „Mi-e poftă de…”: în același grup butoanele se adună (prânz SAU cină), între grupuri se cer toate ──
  var POFTA = {
    mic_dejun: ['masa', function (r) { return r[7] === 'mic_dejun'; }, 'mic dejun'],
    pranz: ['masa', function (r) { return r[7] === 'pranz'; }, 'prânz'],
    cina: ['masa', function (r) { return r[7] === 'cina'; }, 'cină'],
    desert: ['masa', function (r) { return r[7] === 'desert' || r[8] === 'deserturi'; }, 'desert'],
    gustare: ['masa', function (r) { return r[7] === 'gustare' || r[8] === 'gustari'; }, 'gustare'],
    ciorbe: ['fel', function (r) { return r[8] === 'supe_ciorbe'; }, 'ciorbe'],
    salate: ['fel', function (r) { return r[8] === 'salate'; }, 'salate'],
    peste: ['fel', function (r) { return fel(r) === 'peste'; }, 'pește'],
    carne: ['tip', function (r) { return r[5].indexOf('m') >= 0; }, 'cu carne'],
    post: ['tip', function (r) { return r[5].indexOf('s') >= 0; }, 'de post'],
    traditional: ['trad', function (r) { return r[5].indexOf('t') >= 0; }, 'tradițional'],
    rapid: ['rapid', function (r) { return r[4] > 0 && r[4] <= 20; }, 'gata în 20 min'],
    sub400: ['kcal', function (r) { return r[2] > 0 && r[2] < 400; }, 'sub 400 kcal'],
    prot: ['prot', function (r) { return r[5].indexOf('p') >= 0; }, 'multe proteine']
  };
  function filtreaza() {
    var grupuri = {};
    Object.keys(alese).forEach(function (k) { (grupuri[POFTA[k][0]] = grupuri[POFTA[k][0]] || []).push(POFTA[k][1]); });
    var g = Object.keys(grupuri);
    var rezumat = $('[data-cg-rezumat]');
    if (!g.length) { rez = []; arataNr = 0; rezumat.textContent = ''; $('[data-cg-rez]').innerHTML = ''; $('[data-cg-inca]').hidden = true; return; }
    rez = amesteca(R.filter(function (r) {
      return g.every(function (k) { return grupuri[k].some(function (f) { return f(r); }); });
    }), zar(ziua));
    arataNr = Math.min(PAS, rez.length);
    if (!rez.length) {
      rezumat.innerHTML = 'Hm, nu am nimic cu toate astea deodată. Scoate unul dintre butoane. <button type="button" data-cg-gol>Le scot pe toate</button>';
    } else {
      rezumat.textContent = rez.length === 1 ? 'Am găsit o rețetă pentru poftele tale:' :
        'Am găsit ' + rez.length + (rez.length % 100 >= 20 || rez.length % 100 === 0 ? ' de' : '') + ' rețete pentru poftele tale:';
    }
    deseneaza();
  }
  function deseneaza() {
    $('[data-cg-rez]').innerHTML = rez.slice(0, arataNr).map(function (r) { return card(r); }).join('');
    var inca = $('[data-cg-inca]');
    inca.hidden = arataNr >= rez.length;
    inca.textContent = 'Arată-mi încă ' + Math.min(PAS, rez.length - arataNr);
  }

  // ── pornirea ──
  var fr = document.querySelector('[data-fr]');
  fetch(rad.getAttribute('data-date') || (fr && fr.getAttribute('data-date'))).then(function (r) { return r.json(); }).then(function (D) {
    R = D.r.filter(function (r) { return r.length > 8; });
    R.forEach(function (r) { dupaSlug[r[0]] = r; });
    var q = /[?&]idei=([^&#]+)/.exec(location.search);
    var trimise = q ? decodeURIComponent(q[1]).split(',').map(function (s) { return dupaSlug[s]; }).filter(Boolean).slice(0, 6) : [];
    if (trimise.length) {
      azi = trimise;
      $('[data-cg-azi-sub]').textContent = 'Cineva ți-a trimis propunerile astea. Îți place vreuna? Dacă nu, apasă „Alte 4 propuneri”.';
    } else {
      azi = alege(zar(ziua), {});
    }
    arataAzi(trimise.length > 0);
    $('[data-cg-alte]').disabled = false;
    $('[data-cg-trimite]').disabled = false;
    if (POST) {
      var b = document.querySelector('[data-cg-post]');
      b.innerHTML = '<span>Suntem în <b>' + POST.nume + '</b>, până pe ' + POST.pana.getDate() + ' ' + LUNI[POST.pana.getMonth()] + '.</span>' +
        '<a class="cg-btn cg-btn-alb" href="mancare-de-post.html" data-cg-ev="banda_post">Mâncare de post →</a>';
      b.hidden = false;
    }
  }).catch(function () {
    $('[data-cg-azi]').innerHTML = '<p class="cg-asteapta">Nu am putut încărca rețetele. Reîncarcă pagina.</p>';
  });

  rad.addEventListener('click', function (e) {
    var t = e.target.closest('button, a');
    if (!t) return;
    if (t.hasAttribute('data-cg-alte')) {
      azi = alege(Math.random, vazute);
      arataAzi(false);
      $('[data-cg-azi-sub]').textContent = 'Uite alte trei. Le poți trimite oricui: poate gătiți împreună.';
      $('[data-cg-mesaj]').textContent = '';
      ev('propuneri_alte');
    } else if (t.hasAttribute('data-cg-trimite')) {
      trimite();
    } else if (t.hasAttribute('data-cg-p')) {
      var k = t.getAttribute('data-cg-p');
      if (alese[k]) delete alese[k]; else alese[k] = 1;
      t.setAttribute('aria-pressed', alese[k] ? 'true' : 'false');
      if (alese[k]) ev('pofta_' + k);
      filtreaza();
    } else if (t.hasAttribute('data-cg-gol')) {
      alese = {};
      Array.prototype.forEach.call(rad.querySelectorAll('[data-cg-p]'), function (b) { b.setAttribute('aria-pressed', 'false'); });
      filtreaza();
    } else if (t.hasAttribute('data-cg-inca')) {
      arataNr = Math.min(arataNr + PAS, rez.length);
      deseneaza();
    } else if (t.hasAttribute('data-cg-r')) {
      ev(t.closest('[data-cg-azi]') ? 'propunere_deschisa' : 'pofta_reteta_deschisa');
    } else if (t.hasAttribute('data-cg-ev')) {
      ev(t.getAttribute('data-cg-ev'));
    }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.cg-col, .cg-cta [data-cg-ev]');
    if (t && !rad.contains(t)) ev(t.classList.contains('cg-col') ? 'colectie_deschisa' : t.getAttribute('data-cg-ev'));
  });
})();
