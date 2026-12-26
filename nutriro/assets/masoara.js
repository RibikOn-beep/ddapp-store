/* MASOARA-01 (cerere Dorel, 26 dec 2026): statisticile Microsoft Clarity, din UN SINGUR loc, pe tot site-ul.
   Fișierul e chemat de subsolul comun (_unelte/bara.py) și de meniuri-craciun.html, care nu are subsolul comun.
   Se scrie de mână, aici. După o schimbare nu trebuie regenerate paginile (GitHub ține copia veche câteva minute).

   Ce face:
   1. Merge doar pe ddapp.store: probele de pe calculator (localhost) nu se numără.
   2. Telefonul sau browserul lui Dorel se scoate o dată din numărătoare, oricare i-ar fi IP-ul:
        https://ddapp.store/nutriro/?nu-masura=1     (înapoi în numărătoare: ?nu-masura=0)
   3. Banda de acord, jos:
        fără răspuns = Clarity numără paginile, fără cookie-uri (fiecare pagină e o vizită separată);
        „Da” = cookie de statistică: se vede drumul omului dintr-o pagină în alta;
        „Nu” = Clarity nu se mai încarcă deloc.
      Răspunsul se schimbă din Confidențialitate, punctul 9.
   4. Pune etichete (tip_pagina, venit_din, acord) și evenimente (instalare_play, spre_facebook, descarca_pdf...),
      după care se filtrează în Clarity. */
(function () {
  'use strict';
  var PROIECT = 'zrv80ivr06', CHEIE_ACORD = 'nutriro-statistici', CHEIE_NU = 'nutriro-nu-masura';
  var eu = document.currentScript;
  var acasa = eu && eu.src ? eu.src.replace(/assets\/masoara\.js.*$/, '') : '/nutriro/';

  function citeste(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function scrie(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  /* 2. dispozitivele lui Dorel */
  var cerere = /[?&]nu-masura=([01])(?:&|$)/.exec(location.search);
  if (cerere) {
    scrie(CHEIE_NU, cerere[1] === '1' ? '1' : null);
    anunt(citeste(CHEIE_NU) === '1' ? 'Gata: vizitele de pe acest dispozitiv nu se mai numără.' : 'Vizitele de pe acest dispozitiv se numără din nou.');
  }

  /* pagina de confidențialitate: butonul de răzgândire și deschiderea punctului 9 din linkul „Detalii” */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-statistici]');
    if (b) { e.preventDefault(); arataBanda(); }
  });
  if (location.hash === '#cookie') {
    var cap = document.querySelector('#cookie .acc-header');
    if (cap) { cap.click(); setTimeout(function () { cap.scrollIntoView({ block: 'center' }); }, 60); }
  }

  /* 1. unde se măsoară */
  var peSite = /^(www\.)?ddapp\.store$/.test(location.hostname);
  var scos = citeste(CHEIE_NU) === '1';
  var acord = citeste(CHEIE_ACORD); // 'da', 'nu' sau null (nu a răspuns)
  var pornit = false;

  function spune(da) {
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: da ? 'granted' : 'denied' });
  }
  function eveniment(n) { if (pornit) window.clarity('event', n); }

  function porneste() {
    if (pornit || !peSite || scos) return;
    pornit = true;
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    spune(acord === 'da');
    /* ce scrie omul (vârstă, greutate, lista lui) nu ajunge la Clarity: textul acestor pagini e ascuns în înregistrări */
    var tip = tipPagina();
    if (tip === 'calculator' || tip === 'lista_cumparaturi') document.body.setAttribute('data-clarity-mask', 'True');
    window.clarity('set', 'tip_pagina', tip);
    window.clarity('set', 'venit_din', venitDin());
    window.clarity('set', 'acord', acord || 'fara_raspuns');
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.clarity.ms/tag/' + PROIECT;
    document.head.appendChild(s);
  }

  /* 4. etichetele */
  function tipPagina() {
    var p = location.pathname.replace(/^.*?\/nutriro\//, '').replace(/index\.html$/, '');
    if (p === '') return 'acasa';
    if (p === 'traditionale/') return 'lista_traditionale';
    if (p.indexOf('traditionale/') === 0) return 'reteta_traditionala';
    if (p.indexOf('conserve/') === 0) return 'conserve';
    if (p.indexOf('retete/lista-de-cumparaturi') === 0) return 'lista_cumparaturi';
    if (p.indexOf('retete/') === 0) {
      if (document.querySelector('script[src*="ce-gatesc.js"], link[href*="ce-gatesc.css"]')) return 'ce_gatesc';
      if (document.querySelector('script[src*="cautare.js"]')) return 'lista_retete';
      return 'reteta';
    }
    if (p.indexOf('calculator') === 0) return 'calculator';
    if (p.indexOf('calorii-') === 0) return 'cate_calorii';
    if (p.indexOf('meniu') === 0) return 'craciun';
    return 'altele';
  }
  function venitDin() {
    var u = /[?&]utm_source=([^&]+)/.exec(location.search), r = document.referrer;
    if (u) { try { return decodeURIComponent(u[1]).slice(0, 40); } catch (e) { return 'necunoscut'; } }
    if (/[?&]fbclid=/.test(location.search)) return 'facebook';
    if (!r) return 'direct';
    var g = r.split('/')[2] || '';
    if (g === location.host) return 'din_site';
    if (/facebook\.|fb\./.test(g)) return 'facebook';
    if (/(^|\.)google\./.test(g)) return 'google';
    return g.replace(/^www\./, '').slice(0, 40);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.href;
    if (h.indexOf('play.google.com') > 0) eveniment('instalare_play');
    else if (/\/\/([\w-]+\.)*facebook\.com\//.test(h)) eveniment('spre_facebook');
    else if (/\/\/([\w-]+\.)*(instagram|youtube|tiktok|pinterest)\.com\//.test(h)) eveniment('spre_alte_retele');
    else if (/\.pdf($|[?#])/.test(h)) eveniment('descarca_pdf');
  }, true);

  /* 3. banda de acord */
  function stil() {
    if (document.getElementById('nms-stil')) return;
    var s = document.createElement('style');
    s.id = 'nms-stil';
    s.textContent =
      '.nms{position:fixed;right:16px;bottom:16px;z-index:90;box-sizing:border-box;width:min(400px,calc(100vw - 32px));padding:16px 18px;' +
      'background:#fff;color:#10231A;border:1px solid #DCE5DE;border-radius:16px;box-shadow:0 12px 32px rgba(16,35,26,.18);' +
      "font:400 15px/1.45 'Inter',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-align:left}" +
      '.nms *{box-sizing:border-box}.nms b{display:block;margin:0 0 4px;font-weight:700;color:#10231A}.nms p{margin:0;color:#3E5247}' +
      '.nms a{color:#146B3A;text-decoration:underline}.nms-b{display:flex;gap:10px;margin-top:12px}' +
      '.nms button{flex:1;min-height:44px;padding:0 12px;border:1px solid #146B3A;border-radius:12px;background:#fff;color:#146B3A;font-family:inherit;font-size:15px;font-weight:700;cursor:pointer}' +
      '.nms button:hover{background:#F3F6F2}.nms button:focus-visible{outline:3px solid #9CC9AE;outline-offset:2px}' +
      '@media (max-width:480px){.nms{right:8px;bottom:8px;width:calc(100vw - 16px);padding:12px 14px;font-size:14px}}' +
      '@media print{.nms{display:none}}';
    document.head.appendChild(s);
  }
  function inchide() { var v = document.querySelector('.nms'); if (v) v.remove(); }
  function arataBanda() {
    inchide(); stil();
    var d = document.createElement('div');
    d.className = 'nms';
    d.setAttribute('role', 'region');
    d.setAttribute('aria-label', 'Acord pentru statistici');
    d.innerHTML = '<b>Ne ajuți să alegem rețetele bune?</b>' +
      '<p>Cu acordul tău, punem un cookie de statistică (Microsoft Clarity), ca să vedem ce pagini se citesc. Fără reclame. <a href="' + acasa + 'confidentialitate.html#cookie">Detalii</a></p>' +
      '<div class="nms-b"><button type="button" data-r="nu">Nu, mulțumesc</button><button type="button" data-r="da">Da, sigur</button></div>';
    d.addEventListener('click', function (e) {
      var r = e.target.getAttribute && e.target.getAttribute('data-r');
      if (r) raspuns(r);
    });
    document.body.appendChild(d);
  }
  function raspuns(r) {
    acord = r;
    scrie(CHEIE_ACORD, r);
    inchide();
    if (r === 'da') porneste(); // dacă omul s-a răzgândit din „Nu”, Clarity nu era pornit
    if (pornit) { spune(r === 'da'); window.clarity('set', 'acord', r); }
  }
  function anunt(t) {
    stil();
    var d = document.createElement('div');
    d.className = 'nms nms-anunt';
    d.setAttribute('role', 'status');
    d.textContent = t;
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 6000);
  }

  if (acord !== 'nu') porneste();
  /* banda apare după 3 secunde, o singură dată, doar dacă răspunsul se poate ține minte */
  if (peSite && !scos && !cerere && acord === null && scrie('nutriro-proba', '1')) {
    scrie('nutriro-proba', null);
    setTimeout(function () { if (acord === null && !document.querySelector('.nms')) arataBanda(); }, 3000);
  }
})();
