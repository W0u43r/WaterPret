/* WaterPret – bediening, schermen en de spelklok. */
(function () {
  'use strict';
  const { TYPES, DAGEN, PLEKKEN, Spel, patroon, PLANNEN, nieuweStad, POMPEN, DRUK, barKlant, barFabriek, CHLORIDE } = Regels, $ = id => document.getElementById(id), SLEUTEL = 'waterpret.spel3', STADSLEUTEL = 'waterpret.stad', STANDSLEUTEL = 'waterpret.stand';
  const pakOp = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, legNeer = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privévenster */ } };
  const lees = () => { try {
    const nu = JSON.parse(localStorage.getItem(SLEUTEL)); if (nu) return nu;
    const v2 = JSON.parse(localStorage.getItem('waterpret.spel2')); // had negen dagen, zonder peroxide en verzilting
    if (v2) return Object.assign(v2, { dag: Math.min(v2.dag, 6), sterren: v2.sterren.slice(0, 6) });
    const v1 = JSON.parse(localStorage.getItem('waterpret.spel')); // eerste proefversie had vijf dagen
    return v1 && { dag: [0, 1, 2, 4, 4][v1.dag], geld: v1.geld, sterren: v1.sterren.slice(0, 2), gebouwen: v1.gebouwen };
  } catch (e) { return null; } };
  const schrijf = v => { if (v && v.vrij) return legNeer(STADSLEUTEL, v); try { v ? localStorage.setItem(SLEUTEL, JSON.stringify(v)) : (localStorage.removeItem(SLEUTEL), localStorage.removeItem('waterpret.spel2'), localStorage.removeItem('waterpret.spel')); } catch (e) { /* privévenster */ } };

  const svg = (vak, in_) => `<svg viewBox="0 0 ${vak}" aria-hidden="true">${in_}</svg>`;
  const lijn = d => svg('24 24', `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`);
  const I = {
    hart: '<path fill="currentColor" d="M12 21S3 15 3 8.6A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 2.6C21 15 12 21 12 21z"/>',
    ster: '<path fill="currentColor" d="m12 2 3 6.6 7.100.8-5.300 4.800 1.500 7L12 17.600 5.700 21.200l1.500-7L1.900 9.400 9 8.600z"/>',
    kaart: lijn('M3 6l6-2.500 6 2.500 6-2.500v14.500l-6 2.500-6-2.500-6 2.500zM9 3.500V18M15 6v14.500'), dichtbij: lijn('M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500 21 21M10.500 7.500v6M7.500 10.500h6'), pauze: lijn('M8 5v14M16 5v14'), aan: lijn('M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6M19.500 6a8 8 0 0 1 0 12'), uit: lijn('M4 10v4h4l5 4V6L8 10zM17 9.500l5 5M22 9.500l-5 5'),
    spoel: lijn('M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500'), pijl: lijn('M4 12h15M13 6l6 6-6 6'),
    zeef: svg('60 56', '<rect x="6" y="8" width="10" height="42" rx="3" fill="#e07b39"/><rect x="44" y="8" width="10" height="42" rx="3" fill="#e07b39"/><rect x="3" y="4" width="54" height="7" rx="3" fill="#c4622a"/><path d="M22 12v36M30 12v36M38 12v36" stroke="#9aa8b5" stroke-width="3.500"/><path d="M12 40q9-6 18 0t18 0v10H12z" fill="#3fb9ee" opacity=".75"/><path d="m18 30 14-7M20 22l8 9" stroke="#8a5a33" stroke-width="3.500" stroke-linecap="round"/>'),
    zand: svg('60 56', '<rect x="5" y="14" width="50" height="37" rx="5" fill="#dfe4ea"/><path d="M10 24h40v18H10z" fill="#f0c65c"/><path d="M10 42h40v5H10z" fill="#a9977c"/><path d="M10 18q5-3 10 0t10 0 10 0 10 0v7H10z" fill="#6fa52c"/><g fill="#c99a35"><circle cx="17" cy="31" r="1.800"/><circle cx="26" cy="36" r="1.800"/><circle cx="35" cy="30" r="1.800"/><circle cx="43" cy="36" r="1.800"/></g><path d="M30 3c4 5 5 7 5 8.500a5 5 0 0 1-10 0C25 10 26 8 30 3z" fill="#3fb9ee"/>'),
    uv: svg('60 56', '<rect x="4" y="16" width="52" height="26" rx="13" fill="#d9ceff"/><path d="M14 23h32M14 29h32M14 35h32" stroke="#8b5cf6" stroke-width="3.500" stroke-linecap="round"/><rect x="8" y="12" width="7" height="34" rx="3" fill="#5a45b8"/><rect x="45" y="12" width="7" height="34" rx="3" fill="#5a45b8"/><path d="M22 9V4M30 9V3M38 9V4M22 49v4M30 49v5M38 49v4" stroke="#b68cff" stroke-width="3" stroke-linecap="round"/>'),
    vlok: svg('60 56', '<path d="M7 14h46v26a10 10 0 0 1-10 10H17A10 10 0 0 1 7 40z" fill="#dfe4ea"/><path d="M11 20h38v19a7 7 0 0 1-7 7H18a7 7 0 0 1-7-7z" fill="#8fbfae"/><g fill="#b9a34d"><circle cx="19" cy="39" r="4.500"/><circle cx="27" cy="41" r="3.500"/><circle cx="41" cy="38" r="5"/><circle cx="45" cy="28" r="2.500"/><circle cx="16" cy="27" r="2"/></g><path d="M30 4v28M20 32h20" stroke="#3a4654" stroke-width="3.500" stroke-linecap="round"/><rect x="23" y="3" width="14" height="8" rx="3" fill="#5ea42f"/>'),
    h2o2: svg('60 56', '<rect x="14" y="12" width="32" height="40" rx="9" fill="#eef3f7"/><rect x="14" y="20" width="32" height="6" fill="#22b8cf"/><rect x="23" y="5" width="14" height="9" rx="3" fill="#22b8cf"/><text x="30" y="43" font-size="13" font-weight="800" text-anchor="middle" fill="#16202c">H₂O₂</text>'),
    zout: svg('60 56', '<path d="M4 36q7-6 13 0t13 0 13 0 13 0v16H4z" fill="#8fc3c8"/><g fill="#fff" stroke="#8d9aa6" stroke-width="2"><path d="M20 10h12v12H20zM35 17h10v10H35zM12 24h9v9h-9z"/></g>'),
    kool: svg('60 56', '<rect x="12" y="6" width="36" height="45" rx="13" fill="#dfe4ea"/><rect x="12" y="15" width="36" height="5" fill="#5ea42f"/><path d="M17 25h26v14a7 7 0 0 1-7 7H24a7 7 0 0 1-7-7z" fill="#23272d"/><g fill="#5a636e"><circle cx="23" cy="30" r="2"/><circle cx="31" cy="34" r="2"/><circle cx="38" cy="29" r="2"/><circle cx="26" cy="40" r="2"/><circle cx="36" cy="40" r="2"/></g><path d="M30 1v5M30 51v4" stroke="#8d9aa6" stroke-width="4" stroke-linecap="round"/>'),
    pomp: svg('60 56', '<rect x="6" y="44" width="48" height="7" rx="3" fill="#3a4654"/><circle cx="24" cy="29" r="16" fill="#2f7de0"/><circle cx="24" cy="29" r="9" fill="#fff"/><path d="M24 22v14M17 29h14" stroke="#f0b400" stroke-width="4" stroke-linecap="round"/><path d="M38 20h16v11H40z" fill="#005eaa"/>'),
    kelder: svg('60 56', '<rect x="4" y="12" width="52" height="39" rx="4" fill="#e9e4d8"/><rect x="10" y="19" width="40" height="27" rx="2" fill="#dff1fb"/><path d="M10 27q5-4 10 0t10 0 10 0 10 0v19H10z" fill="#2aa9ec"/><rect x="2" y="6" width="56" height="9" rx="4" fill="#5ea42f"/>'),
    huis: svg('60 56', '<path d="M8 26 30 6l22 20v25H8z" fill="#e9d9b6"/><path d="M4 28 30 4l26 24" fill="none" stroke="#c4472f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 28h14a5 5 0 0 1 5 5v3h-7v-2H20z" fill="#8d9aa6"/><path d="M35.500 38v9" stroke="#3fb9ee" stroke-width="5" stroke-linecap="round"/>'),
    bekken: svg('60 56', '<path d="M3 20h54l-7 28H10z" fill="#7db648"/><path d="M10 24h40l-5 19H15z" fill="#3fa8dc"/><path d="M17 31q4-3 8 0t8 0 8 0" stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round"/><path d="M24 8h12v14H24z" fill="#dc2f2f"/><path d="M20 6h20" stroke="#5b6472" stroke-width="4" stroke-linecap="round"/>'),
    stad: svg('60 56', '<path d="M4 50h52" stroke="#5ea42f" stroke-width="5" stroke-linecap="round"/><path d="M7 24l9-9 9 9v24H7z" fill="#c96f4c"/><path d="M23 18h15v30H23z" fill="#e9d9b6"/><path d="M36 30l9-9 9 9v18H36z" fill="#5d7f8c"/><g fill="#fff"><path d="M12 28h7v7h-7zM27 23h7v6h-7zM27 33h7v6h-7zM42 33h7v7h-7z"/></g>'),
    olie: svg('60 56', '<path d="M6 30h42l-6 14H13z" fill="#7b1f24"/><rect x="31" y="16" width="11" height="14" rx="2" fill="#dfe4ea"/><circle cx="17" cy="26" r="5" fill="#9aa8b5"/><path d="M4 47q13-7 26 0t26-2v8H4z" fill="#1c1a20"/>'),
    druppel: k => `<path d="M30 3c9 13 17 21 17 32a17 17 0 0 1-34 0C13 24 21 16 30 3z" fill="${k}"/>`,
    ogen: '<circle cx="24" cy="33" r="5" fill="#fff"/><circle cx="36" cy="33" r="5" fill="#fff"/><circle cx="25" cy="33" r="2.600" fill="#16202c"/><circle cx="37" cy="33" r="2.600" fill="#16202c"/>'
  };
  const ster = c => svg('24 24', I.ster).replace('<svg', `<svg class="${c}"`);
  const vies = { zeef: svg('60 56', I.druppel('#7fb6b8') + I.ogen + '<path d="m10 44 16 6M13 20l12-5" stroke="#8a5a33" stroke-width="4" stroke-linecap="round"/><path d="M37 46q7-7 12-3-4 6-12 3z" fill="#c9622b"/>'),
    zand: svg('60 56', I.druppel('#8fae45') + I.ogen + '<g fill="#4d8f22"><circle cx="17" cy="42" r="4"/><circle cx="43" cy="43" r="5"/><circle cx="30" cy="17" r="4"/><circle cx="30" cy="47" r="4"/></g>'),
    uv: svg('60 56', I.druppel('#58b9e2') + I.ogen + '<g fill="#b04be0"><ellipse cx="17" cy="43" rx="6" ry="4"/><ellipse cx="42" cy="45" rx="6" ry="4"/><ellipse cx="31" cy="17" rx="5" ry="3.500"/></g>') };
  const schoon = svg('60 56', I.druppel('#3fb9ee') + I.ogen + '<path d="M25 41q5 4 10 0" stroke="#16202c" stroke-width="2.500" fill="none" stroke-linecap="round"/>');
  vies.vlok = svg('60 56', I.druppel('#9aab58') + I.ogen + '<g fill="#5b9427">' + [[16, 38], [20, 46], [29, 49], [39, 47], [45, 39], [22, 21], [38, 21], [30, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.500"/>`).join('') + '</g>');
  vies.kool = svg('60 56', I.druppel('#58b9e2') + I.ogen + '<g fill="#f08a24"><path d="m15 38 4-2 4 2v5l-4 2-4-2zM38 41l4-2 4 2v5l-4 2-4-2zM27 14l3-2 3 2v4l-3 2-3-2z"/></g>');
  vies.h2o2 = svg('60 56', I.druppel('#58b9e2') + I.ogen + '<g fill="#f08a24">' + [[13, 40], [21, 47], [38, 47], [46, 40], [24, 18], [36, 18], [30, 10]].map(([x, y]) => `<path d="m${x - 3} ${y - 2} 3-2 3 2v4l-3 2-3-2z"/>`).join('') + '</g>');
  const RAAD = { z: 'Te zout', p: 'Nog peroxide in het water', o: 'Olie in het water!', k: 'Nog vreemde stofjes', a: 'Afbraakproducten van de uv', g: 'Nog takken in het water', f: 'Nog te groen', b: 'Nog niet genoeg log' };

  let spel, wereld, pauze = false, gekozen = null, sleep = null, open = -1, wacht = 0, raad = {};
  const labels = $('labels'), meters = PLEKKEN.map(p => { const b = document.createElement('button'); b.className = 'meter'; b.hidden = true; b.innerHTML = I.spoel; b.onclick = () => { if (spel.spoel(p.nr)) dicht(); }; labels.append(b); return b; });

  const metPlek = PLEKKEN.map(() => [0, 0, false]);
  let fouten = []; // stappen op een verkeerde plek
  const tekens = PLEKKEN.map((p, i) => { const b = document.createElement('button'); b.className = 'teken'; b.hidden = true; b.textContent = '!'; b.onclick = () => { if (kan()) { Geluid.wakker(); Geluid.speel('tik'); paneel(i); } }; $('labels').append(b); return b; });

  const oud = {}, als = (k, v, f) => { if (oud[k] !== v) { oud[k] = v; f(v); } }; // alleen bijwerken wat verandert

  /* ---------- Meldingen ---------- */
  let meldTijd; function meld(tekst, let_ = false, duur = 3200) { const m = $('melding'); m.textContent = tekst; m.className = 'zien' + (let_ ? ' let' : ''); clearTimeout(meldTijd); meldTijd = duur && setTimeout(() => (m.className = ''), duur); }
  const stil = () => { clearTimeout(meldTijd); $('melding').className = ''; };
  function zweef(plek, tekst, fout) { const [x, y] = wereld.scherm(...plek), d = document.createElement('div'); d.className = 'zweef' + (fout ? ' fout' : ''); d.style.transform = `translate(${x}px,${y}px)`; d.innerHTML = '<span></span>'; d.firstChild.textContent = tekst; labels.append(d); setTimeout(() => d.remove(), 1500); }

  /* ---------- Naambordjes: de hele keten van meer tot kraan ---------- */
  const BORD = { meer: 'Meer', bekken: 'Bekken', lab: 'Laboratorium', kelder: 'Drinkwaterkelder', pompen: 'Pompen', transport: 'Transportleiding', distributie: 'Distributieleiding', woning: 'Woning met kraan' }, borden = {};
  Object.keys(BORD).forEach(k => { const b = borden[k] = document.createElement('div'); b.className = 'bord'; b.textContent = BORD[k]; labels.append(b); });
  const peil = document.createElement('div'); peil.className = 'bord peil'; peil.innerHTML = 'Drinkwaterkelder<span><i></i></span>'; labels.append(peil);
  const lekknop = document.createElement('button'); lekknop.className = 'lek'; lekknop.textContent = 'Repareer!'; lekknop.hidden = true; lekknop.onclick = () => spel.repareer(); labels.append(lekknop);
  const pompknop = document.createElement('button'); pompknop.className = 'lek'; pompknop.textContent = 'Repareer!'; pompknop.hidden = true; pompknop.onclick = () => spel.repareerPomp(); labels.append(pompknop);
  /* Is iets met haast buiten beeld, dan blijft de knop aan de schermrand staan. */
  const aanRand = (knop, plek) => { const [a, b] = wereld.scherm(...plek), bo = $('boven').getBoundingClientRect().bottom + 34, on = innerHeight - $('onder').offsetHeight - 40; knop.style.transform = `translate(${Math.max(80, Math.min(innerWidth - 80, a))}px,${Math.max(bo, Math.min(on, b))}px)`; };

  /* ---------- Logverwijdering ---------- */
  const getal = x => String(x).replace('.', ',');
  const GROOT = { 3: '1000', 4: '10.000', 5: '100.000', 6: '1 miljoen', 7: '10 miljoen', 8: '100 miljoen' };
  const over = (som, doel) => { const r = 10 ** (doel - som), n = Number(r.toPrecision(1)).toLocaleString('nl-NL'); return `Van ${GROOT[doel]} beestjes ` + (r < 1 ? 'blijft er minder dan 1 over.' : r < 1.5 ? 'blijft er 1 over.' : `blijven er nu ongeveer ${n} over.`); };
  function logpil() {
    const { som, doel } = spel.logs(); als('log', [som, doel].join(), () => { const p = $('logpil'); p.hidden = !doel; p.classList.toggle('genoeg', som >= doel);
      p.innerHTML = `<b>${getal(som)} van ${doel} log</b><span>${Array.from({ length: doel }, (_, i) => `<i style="--h:${Math.max(0, Math.min(1, som - i))}"></i>`).join('')}</span>`; p.setAttribute('aria-label', `Logverwijdering ${getal(som)} van ${doel}. Uitleg`); });
  }
  function logkaart() {
    const { stappen, som, doel } = spel.logs(), was = pauze; pauze = true;
    kaart(`<div class="klein">Logverwijdering</div><h1>${getal(som)} van ${doel} log</h1><p>${over(som, doel)} ${som >= doel ? 'Dat is veilig.' : 'Dat is nog te veel.'}</p>
      <div class="ladder">${stappen.map(s => `<div><b>${s.naam}</b><span class="baan"><i style="width:${s.log / 4 * 100}%"></i></span><em>${getal(s.log)} log</em></div>`).join('')}</div>
      <p class="weetje">Elke log haalt 90% weg van wat er nog over is. Daarom mag je de stappen bij elkaar optellen. Verschillende stappen zijn het veiligst: twee dezelfde tellen als één. Een vol filter telt niet mee, en in troebel water doet de uv-lamp maar de helft.</p>`, [['Verder', () => { pauze = was; }]]);
  }
  $('logpil').onclick = () => { if (kan()) { Geluid.wakker(); logkaart(); } };

  /* ---------- Pompen, druk en verbruik ---------- */
  const GB = 180, GH = 62, gy = v => GH - 13 - v / 2.2 * (GH - 17), POMPNU = () => spel.pompKracht, dagcode = () => spel.vrij ? 's' + spel.vrij.nr + '/' + spel.vrij.bewoners : spel.dag, vraagOp = p => { const s = spel.info.spits; return patroon(p) * (s && p >= s.van && p < s.tot ? s.keer : 1); };
  function net() {
    const d = spel.info; als('net', !!d.druk, v => { $('net').hidden = !v; maat(); }); if (!d.druk) return; const deel = Math.min(1, spel.tijd / d.duur);
    als('grafiekdag', dagcode(), () => { let l = ''; for (let i = 0; i <= 90; i++) l += `${i ? 'L' : 'M'}${(i * 2).toFixed(1)} ${gy(vraagOp(i / 90)).toFixed(1)}`;
      $('grafiek').innerHTML = `<path d="${l}L180 49L0 49z" fill="#3fb9ee33"/><path d="${l}" fill="none" stroke="#1f8fd6" stroke-width="2.500" stroke-linejoin="round"/><line id="gp" x1="0" x2="180" stroke="#f0a000" stroke-width="2.500" stroke-dasharray="5 4"/><line id="gt" y1="0" y2="49" stroke="#111827" stroke-width="1.500"/><circle id="gd" r="5" fill="#111827" stroke="#fff" stroke-width="2"/>`; $('grafiek').innerHTML += [[0, 'start'], [6, 'middle'], [12, 'middle'], [18, 'middle'], [24, 'end']].map(([u, a]) => `<text x="${u * 7.5}" y="60" font-size="10.500" fill="#5b6472" text-anchor="${a}">${u}</text>`).join('') ; oud.gp = null; });
    als('gp', spel.pompen + '/' + (spel.defect ? 1 : 0) + '/' + POMPNU(), () => { const n = spel.pompen, y = gy(Math.min(2.2, (n - (spel.defect ? 1 : 0)) * POMPNU())); $('gp').setAttribute('y1', y); $('gp').setAttribute('y2', y); $('pompen').textContent = n; $('pompmin').disabled = n <= 1; $('pompplus').disabled = n >= POMPEN; });
    const x = deel * GB; $('gt').setAttribute('x1', x); $('gt').setAttribute('x2', x); $('gd').setAttribute('cx', x); $('gd').setAttribute('cy', gy(vraagOp(deel)));
    const hoek = v => Math.min(1, barKlant(v) / 5), punt = (f, r) => { const a = Math.PI * (1 - f); return [50 + Math.cos(a) * r, 52 - Math.sin(a) * r]; };
    als('meter', 1, () => { const boog = (a, b, k) => { const [p, q] = punt(a, 40), [u, v] = punt(b, 40); return `<path d="M${p} ${q}A40 40 0 0 1 ${u} ${v}" fill="none" stroke="${k}" stroke-width="11"/>`; }; const l = hoek(DRUK.laag), h = hoek(DRUK.hoog);
      $('drukmeter').innerHTML = boog(0, l - .01, '#f0a22e') + boog(l + .01, h - .01, '#2fb866') + boog(h + .01, 1, '#e5484d') + '<g id="naald"><path d="M47 52 50 17l3 35z" fill="#111827"/></g><circle cx="50" cy="52" r="5.500" fill="#111827"/>'; });
    $('naald').setAttribute('transform', `rotate(${(hoek(spel.druk) - .5) * 180} 50 52)`);
    const komma = v => v.toFixed(1).replace('.', ',') + ' bar';
    als('bar', komma(barKlant(spel.druk)), v => ($('drukbar').textContent = v)); als('barf', komma(barFabriek(spel.druk, vraagOp(deel))), v => ($('fabriekbar').textContent = v));
    als('drukstand', spel.druk < DRUK.laag ? 'laag' : spel.druk > DRUK.hoog ? 'hoog' : 'ok', v => { const t = $('druktekst'); t.textContent = { laag: 'Te laag', hoog: 'Te hoog', ok: 'Druk goed' }[v]; t.className = v === 'ok' ? 'ok' : 'mis'; });
  }
  function zoutpil() {
    const zien = !!spel.info.zout; als('zoutdag', zien, v => { $('zoutpil').hidden = !v; maat(); }); if (!zien) return;
    const m = Math.round(spel.chlorideMeer / 5) * 5, b = Math.round(spel.bekken.cl); als('cl', m + '/' + b, () => { $('clmeer').textContent = m; $('clbekken').textContent = b; $('clmeer').className = m > CHLORIDE ? 'mis' : 'ok'; $('clbekken').className = b > CHLORIDE ? 'mis' : 'ok'; });
  }
  const pomp = n => { if (kan() && spel.zetPompen(spel.pompen + n)) { Geluid.wakker(); Geluid.speel('tik'); } };
  $('pompmin').onclick = () => pomp(-1); $('pompplus').onclick = () => pomp(1);

  /* ---------- Balken bijwerken ---------- */
  function balken() {
    als('dag', dagcode(), () => ($('dagnaam').textContent = `Dag ${dagNr()}: ${spel.info.titel}`));
    als('modus', !!spel.vrij, v => { document.body.classList.toggle('vrij', v); $('bewonerspil').hidden = $('kaartknop').hidden = !v; maat(); });
    if (spel.vrij) { als('bewoners', spel.vrij.bewoners, n => ($('bewoners').textContent = n.toLocaleString('nl-NL'))); als('kaartknop', wereld.kijk.over, v => { $('kaartknop').innerHTML = v ? I.dichtbij : I.kaart; $('kaartknop').setAttribute('aria-label', v ? 'Terug naar de fabriek' : 'Hele kaart'); }); }
    als('kijk', wereld.kijk.nr, plaats);
    als('tijd', Math.round(spel.tijd / spel.info.duur * 200) / 2, v => ($('dagbalk').style.width = Math.min(100, v) + '%'));
    als('hart', spel.harten, n => { $('hartjes').innerHTML = [0, 1, 2].map(i => svg('24 24', I.hart).replace('<svg', `<svg class="${i < n ? '' : 'kwijt'}"`)).join(''); $('hartjes').setAttribute('aria-label', `${n} van 3 hartjes`); });
    als('inlaat', spel.inlaat, v => document.querySelectorAll('#inlaat button').forEach(b => { b.classList.toggle('aan', b.dataset.stand === v); b.setAttribute('aria-pressed', b.dataset.stand === v); }));
    als('fase', spel.fase + !!spel.vrij, () => { const v = spel.fase; $('start').hidden = v !== 'bouw'; $('plannen').hidden = v !== 'bouw' || !spel.vrij; $('inlaat').hidden = v !== 'dag'; $('meerkraan').hidden = v !== 'dag' || !spel.heeftBekken; $('pauzeknop').hidden = v !== 'dag'; maat(); });
    als('storm', spel.fase === 'dag' && spel.golf && spel.info.weer === 'storm', v => document.body.classList.toggle('storm', v));
    als('winkel', dagcode(), () => { winkel(); maat(); });
    als('meer', spel.meer, v => document.querySelectorAll('#meerkraan button').forEach(b => { b.classList.toggle('aan', b.dataset.meer === v); b.setAttribute('aria-pressed', b.dataset.meer === v); }));
    als('borden', [spel.fase === 'bouw', dagcode()].join(), () => { for (const k in borden) borden[k].style.opacity = spel.fase === 'bouw' && !spel.vrij && (k !== 'bekken' || spel.heeftBekken) ? 1 : 0; });
    als('peil', [Math.round(spel.toren / spel.torenMax * 40), spel.fase === 'dag'].join(), () => { const v = spel.toren / spel.torenMax; peil.style.opacity = spel.fase === 'dag' ? 1 : 0; peil.querySelector('i').style.width = v * 100 + '%'; peil.classList.toggle('laag', v < 0.3); });
    als('lek', spel.lek, n => { lekknop.hidden = n < 0; if (n >= 0) { const [x, z] = wereld.LEKPLEK[n]; aanRand(lekknop, [x, 0.2, z]); } });
    als('pompstuk', spel.defect, v => { pompknop.hidden = !v; if (v) aanRand(pompknop, wereld.naambordjes.pompen); });
    als('avond', wereld.avond.toFixed(2), v => ($('hemel').style.opacity = v)); logpil(); net(); zoutpil(); volgordetekens();
    als('geld', spel.geld, g => { $('geld').textContent = g; document.querySelectorAll('.koop').forEach(k => k.classList.toggle('duur', TYPES[k.dataset.type].prijs > g)); if (open >= 0) paneel(open); });
    document.querySelectorAll('.koop').forEach(k => { k.classList.toggle('gekozen', k.dataset.type === gekozen); k.classList.toggle('wenk', !gekozen && spel.fase === 'bouw' && k.dataset.type === spel.info.nieuw && !spel.gebouwen.some(b => b && b.type === k.dataset.type)); });
    let rand = 0; const randTop = $('boven').getBoundingClientRect().bottom + 44;
    meters.forEach((m, i) => { const b = spel.gebouwen[i], v = spel.vulling(i), zien = !!b && !!TYPES[b.type].vol && (v > 0.12 || b.spoelt > 0) && spel.fase === 'dag' && !(metPlek[i][2] && v < 0.7); m.hidden = !zien; if (!zien) return;
      m.style.setProperty('--v', v.toFixed(2)); m.className = 'meter' + (metPlek[i][2] ? ' rand' : '') + (b.spoelt ? ' bezig' : v >= 1 ? ' vol' : v > 0.7 ? ' bijna' : ''); als('m' + i, b.type, t => m.setAttribute('aria-label', `${TYPES[t].naam} ${TYPES[t].knop.toLowerCase()}`));
      const p = metPlek[i], xy = p[2] ? [p[0] < innerWidth / 2 ? 42 : innerWidth - 42, randTop + 64 * rand++] : p; als('mp' + i, `translate(${xy[0]}px,${xy[1]}px)`, t => (m.style.transform = t)); als('mi' + i, p[2] ? b.type : '', t => (m.innerHTML = t ? I[t] : I.spoel)); });
  }
  function volgordetekens() {
    als('volgorde', spel.gebouwen.map(g => g ? g.type : '-').join(), () => { fouten = spel.volgorde(); });
    tekens.forEach((b, i) => { const f = spel.fase === 'bouw' && !(sleep && sleep.van === i && sleep.los) && fouten.find(x => x.nr === i); b.hidden = !f; if (f) als('teken' + i, f.type, t => b.setAttribute('aria-label', `${TYPES[t].naam} staat op een verkeerde plek`)); });
  }
  function winkel() {
    $('winkel').innerHTML = Object.keys(TYPES).filter(t => spel.beschikbaar(t)).map(t => `<button class="koop${TYPES[t].prijs > spel.geld ? ' duur' : ''}" data-type="${t}">${I[t]}<b>${TYPES[t].naam}</b><span class="prijs"><i class="munt"></i>${TYPES[t].prijs}</span></button>`).join('');
  }

  /* ---------- Bouwen: slepen, of eerst tikken en dan een plek tikken ---------- */
  let verhuis = -1; // stap die met tikken verplaatst wordt
  const hoogte = e => e.clientY - (e.pointerType === 'touch' ? 28 : 0); // boven de vinger, zodat je ziet waar je bent
  /* Het nieuwe element hangt zichtbaar aan je vinger; bij een vrije plek klikt het daarop vast. */
  const hand = document.createElement('div'); hand.id = 'hand'; hand.hidden = true; document.body.append(hand);
  function draag(type, e, nr) {
    if (hand.dataset.type !== type) { hand.dataset.type = type; hand.innerHTML = I[type]; }
    const vrij = nr >= 0 && !spel.gebouwen[nr], [x, y] = vrij ? wereld.scherm(PLEKKEN[nr].x, 0.6, PLEKKEN[nr].z) : [e.clientX, hoogte(e)];
    hand.classList.toggle('raak', vrij); hand.classList.toggle('mis', nr >= 0 && !vrij); hand.style.transform = `translate(${x}px,${y}px)`; hand.hidden = false;
  }
  const kies = t => { gekozen = t; verhuis = -1; wereld.wijs(t ? { nr: -1 } : null); if (t) wereld.kijk.heen('fabriek'); };
  function zetNeer(type, nr) {
    if (nr < 0) return false;
    if (spel.gebouwen[nr]) { meld('Hier staat al iets. Kies een lege plek.'); return false; }
    if (!spel.bouw(type, nr)) { tekort(); return false; }
    return true;
  }
  function tekort() { meld('Daar heb je nog niet genoeg munten voor.'); const g = $('geldpil'); g.classList.remove('tekort'); void g.offsetWidth; g.classList.add('tekort'); }
  $('winkel').addEventListener('pointerdown', e => {
    const k = e.target.closest('.koop'); if (!k || !kan()) return; Geluid.wakker(); dicht(); const type = k.dataset.type;
    if (TYPES[type].prijs > spel.geld) { kies(null); return tekort(); }
    sleep = { id: e.pointerId, type, x: e.clientX, y: e.clientY, los: false, was: gekozen === type }; kies(type); Geluid.speel('tik'); e.preventDefault();
  });
  $('winkel').addEventListener('click', e => { if (e.detail === 0 && e.target.closest('.koop')) kies(e.target.closest('.koop').dataset.type); }); // toetsenbord
  addEventListener('pointermove', e => {
    if (!sleep || e.pointerId !== sleep.id) return; if (Math.hypot(e.clientX - sleep.x, e.clientY - sleep.y) > 14) sleep.los = true;
    if (!sleep.los) return; const nr = wereld.plekBij(e.clientX, hoogte(e));
    if (sleep.type) draag(sleep.type, e, nr);
    wereld.wijs(sleep.van >= 0 ? { nr, van: sleep.van, punt: wereld.grondBij(e.clientX, hoogte(e)) } : { nr });
  });
  const los = e => {
    if (!sleep || e.pointerId !== sleep.id) return; const s = sleep; sleep = null; hand.hidden = true;
    if (s.van >= 0) { // een stap die er al staat
      if (s.los) { if (e.type === 'pointerup' && kan()) spel.verplaats(s.van, wereld.plekBij(e.clientX, hoogte(e))); kies(null); }
      else if (e.type === 'pointerup' && s.was !== s.van) { Geluid.speel('tik'); paneel(s.van); }
      return;
    }
    if (!s.los) { if (s.was) kies(null); else if (spel.dag === 0) meld('Tik nu op een gele plek.'); return; }
    if (e.type === 'pointerup') zetNeer(s.type, wereld.plekBij(e.clientX, hoogte(e))); kies(null);
  };
  addEventListener('pointerup', los); addEventListener('pointercancel', los);
  $('wereld').addEventListener('pointerdown', e => spel.vrij ? veldNeer(e) : raakAan(e));
  function raakAan(e) {
    if (!kan() || sleep) return; Geluid.wakker(); const nr = wereld.plekBij(e.clientX, e.clientY), was = open, van = verhuis; dicht();
    if (van >= 0) { kies(null); stil(); if (nr >= 0) spel.verplaats(van, nr); return; }
    if (nr < 0) return kies(null);
    if (spel.gebouwen[nr] && spel.fase === 'bouw') { kies(null); sleep = { id: e.pointerId, van: nr, x: e.clientX, y: e.clientY, los: false, was }; e.preventDefault(); return; }
    if (spel.gebouwen[nr]) { kies(null); if (was !== nr) { Geluid.speel('tik'); paneel(nr); } }
    else if (gekozen) { if (zetNeer(gekozen, nr)) kies(null); }
    else meld('Sleep hier een gebouw naartoe.');
  }
  /* ---------- Vrij spel: met één vinger schuiven, met twee zoomen; kort tikken doet wat het altijd deed ---------- */
  const vingers = new Map(); let greep = null, knijp = null;
  const tweeVingers = () => { const [a, b] = [...vingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  const nieuweGreep = (id, x, y, los) => ({ id, x, y, los, punt: wereld.kijk.pak(x, y), spoor: [] });
  function veldNeer(e) {
    if (!kan()) return; Geluid.wakker(); vingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); e.preventDefault();
    if (vingers.size === 2) { if (sleep) { sleep = null; hand.hidden = true; kies(null); } greep = null; dicht(); knijp = tweeVingers(); return; }
    if (vingers.size > 2 || sleep) return;
    const nr = wereld.plekBij(e.clientX, e.clientY);
    if (spel.fase === 'bouw' && nr >= 0 && spel.gebouwen[nr] && verhuis < 0 && !wereld.kijk.over) return raakAan(e);
    greep = nieuweGreep(e.pointerId, e.clientX, e.clientY, false);
  }
  addEventListener('pointermove', e => {
    const v = vingers.get(e.pointerId); if (!v) return; v.x = e.clientX; v.y = e.clientY;
    if (knijp && vingers.size >= 2) { const n = tweeVingers(), p = wereld.kijk.pak(knijp.x, knijp.y); wereld.kijk.trek(p, n.x, n.y); wereld.kijk.zoom(knijp.d / n.d, n.x, n.y); knijp = n; return; }
    if (!greep || greep.id !== e.pointerId) return;
    if (!greep.los && Math.hypot(e.clientX - greep.x, e.clientY - greep.y) > 10) { greep.los = true; dicht(); }
    if (greep.los) { wereld.kijk.trek(greep.punt, e.clientX, e.clientY); const o = wereld.kijk.oog; greep.spoor.push([performance.now(), o.x, o.z]); if (greep.spoor.length > 6) greep.spoor.shift(); }
  });
  const veldLos = e => {
    if (!vingers.delete(e.pointerId)) return;
    if (knijp) { if (vingers.size < 2) { knijp = null; const [id, v] = [...vingers][0] || []; greep = v ? nieuweGreep(id, v.x, v.y, true) : null; } return; }
    const g = greep; if (!g || g.id !== e.pointerId) return; greep = null; if (e.type !== 'pointerup') return;
    if (g.los) { const a = g.spoor[0], b = g.spoor[g.spoor.length - 1], nu = performance.now(); if (a && nu - b[0] < 60 && b[0] - a[0] > 20) wereld.kijk.zwier((b[1] - a[1]) / (b[0] - a[0]) * 1000, (b[2] - a[2]) / (b[0] - a[0]) * 1000); return; }
    if (wereld.kijk.over && wereld.plekBij(e.clientX, e.clientY) < 0) { const p = wereld.grondBij(e.clientX, e.clientY); if (p) wereld.kijk.heen(p); return; }
    raakAan(e); if (sleep) { sleep = null; }
  };
  addEventListener('pointerup', veldLos); addEventListener('pointercancel', veldLos);
  $('wereld').addEventListener('wheel', e => { if (!spel.vrij || !kan()) return; e.preventDefault(); dicht(); wereld.kijk.zoom(Math.exp(klemWiel(e.deltaY) * 0.0016), e.clientX, e.clientY); }, { passive: false });
  const klemWiel = d => Math.max(-120, Math.min(120, d));
  $('kaartknop').onclick = () => { if (!kan()) return; Geluid.wakker(); Geluid.speel('tik'); dicht(); wereld.kijk.heen(wereld.kijk.over ? 'fabriek' : 'alles'); };
  const kan = () => !pauze && (spel.fase === 'bouw' || spel.fase === 'dag') && $('scherm').hidden;

  /* ---------- Paneel bij een gebouw ---------- */
  function dicht() { open = -1; $('paneel').hidden = true; wereld.wijs(gekozen ? { nr: -1 } : null); }
  function wat(type, n) {
    const t = TYPES[type], k = t.kracht[n - 1], l = t.log[n - 1] && spel.info.b ? ` Goed voor ${getal(t.log[n - 1])} log.` : '';
    return (type === 'uv' ? (spel.beschikbaar('h2o2') ? `Breekt met peroxide erbij ${t.breekt[n - 1]} vreemde stofjes per druppel af.` : '') : type === 'h2o2' ? '' : type === 'vlok' ? `Maakt van ${k} stukjes één vlok.` : `Haalt ${k} stuks per druppel weg.`) + l;
  }
  function paneel(nr) {
    const g = spel.gebouwen[nr]; if (!g) return dicht(); open = nr; const t = TYPES[g.type], p = $('paneel'), prijs = spel.verbeterPrijs(g.type, g.niveau);
    const mis = spel.volgorde().find(x => x.nr === nr);
    p.innerHTML = `<h2>${t.naam} <span class="niveau">${'★'.repeat(g.niveau)}</span></h2>${mis ? `<p class="mis">${mis.tekst}</p>` : ''}<p>${t.doet} ${wat(g.type, g.niveau)}</p><div class="knoppen">
      ${t.vol && spel.fase === 'dag' ? `<button class="eerst" data-doe="spoel">${t.knop}</button>` : ''}
      ${g.niveau < (t.max || 3) ? `<button data-doe="beter" ${prijs > spel.geld ? 'disabled' : ''}>Sterker maken<span><i class="munt"></i>${prijs}</span></button>` : ''}
      ${spel.fase === 'bouw' ? '<button data-doe="verplaats">Verplaatsen<span>gratis</span></button>' : ''}
      <button data-doe="weg">Weghalen<span><i class="munt"></i>+${spel.terug(nr)}</span></button></div>`;
    p.hidden = false; zetPaneel(nr); wereld.wijs({ nr });
  }
  function zetPaneel(nr) {
    const p = $('paneel'), [x, y] = wereld.scherm(PLEKKEN[nr].x, 0.8, PLEKKEN[nr].z), b = p.offsetWidth, h = p.offsetHeight, rechts = x + 70 + b < innerWidth - 10;
    p.style.left = Math.max(10, rechts ? x + 70 : x - 70 - b) + 'px'; p.style.top = Math.max($('boven').getBoundingClientRect().top + 52, Math.min(innerHeight - h - 14, y - h / 2)) + 'px';
  }
  $('paneel').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const nr = open; if (b.dataset.doe === 'verplaats') { dicht(); verhuis = nr; wereld.wijs({ nr: -1, van: nr }); meld('Tik op de nieuwe plek.', false, 5000); } else if (b.dataset.doe === 'beter') { spel.verbeter(nr); paneel(nr); } else { if (b.dataset.doe === 'spoel') spel.spoel(nr); else spel.weg(nr); dicht(); } });

  /* ---------- Schermen ---------- */
  function kaart(html, knoppen) { dicht(); kies(null); $('kaart').innerHTML = html + '<div class="rij"></div>'; knoppen.forEach(([t, f, c]) => { const b = document.createElement('button'); b.className = c || 'hoofd'; b.textContent = t; b.onclick = () => { Geluid.wakker(); Geluid.speel('tik'); $('scherm').hidden = true; f(); }; $('kaart').lastChild.append(b); }); $('scherm').hidden = false; $('kaart').scrollTop = 0; }
  /* Wat moet er vandaag lukken? De regels voor drie sterren staan in klaar() in regels.js. */
  function doelen(d) {
    const l = ['Houd de drinkwaterkelder gevuld tot de dag om is.'];
    if (d.b) l.push(`Haal <b>${d.b} log</b>: van ${GROOT[d.b]} ziekteverwekkers mag er 1 overblijven.`);
    if (d.druk) l.push('Houd de druk bij de klant tussen <b>2 en 3 bar</b>.');
    if (d.olie) l.push('Houd de olie uit je bekken.'); if (d.zout) l.push('Houd het chloride in je bekken onder <b>150</b>.');
    return `<div class="doelen"><h2>Doel van vandaag</h2><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul><p>Drie sterren? Verlies geen hartje en laat hoogstens 3 druppels afkeuren.${d.druk ? ' Houd de druk het grootste deel van de dag goed.' : ''}</p></div>`;
  }
  /* Uitleg in drie stappen: bij een nieuw spel, en later via de dagkaart of de pauze. */
  const rij = (beeld, tekst) => `<div>${beeld}<span>${tekst}</span></div>`;
  const UITLEG = [
    ['Jouw doel', () => `<div class="plaatjes">${[vies.zand, schoon, I.huis].join(I.pijl.replace('<svg', '<svg class="pijl"'))}</div>
      <p class="groot">Maak van water uit het meer <b>schoon drinkwater</b> voor de stad.</p><p>Jij bent de baas van de waterfabriek. Elf dagen lang komt er steeds iets nieuws bij.</p>`],
    ['Zo werkt het', () => `<div class="uitleg">${rij(vies.zeef, '<b>Vuile druppels</b> stromen uit het meer door de goot.')}${rij(I.zeef, '<b>Sleep zuiveringsstappen</b> naar een plek langs het water. Elke stap haalt ander vuil weg.')}${rij(schoon, '<b>Het laboratorium keurt</b> elke druppel. Alleen schoon water gaat naar de drinkwaterkelder.')}</div>`],
    ['Zo win je', () => `<div class="uitleg">${rij(I.kelder, '<b>Houd de drinkwaterkelder gevuld</b> tot de dag om is. De stad drinkt er de hele dag uit.')}${rij(svg('24 24', I.hart).replace('<svg', '<svg class="hart"'), '<b>Je hebt 3 hartjes.</b> Raakt de kelder leeg, dan verlies je er een.')}${rij('<i class="munt"></i>', '<b>Schoon water levert munten op.</b> Daarmee maak je je zuivering sterker.')}</div>`]
  ];
  function uitleg(klaar, n = 0) {
    const [kop, inhoud] = UITLEG[n], laatst = n === UITLEG.length - 1;
    kaart(`<div class="klein">Stap ${n + 1} van ${UITLEG.length}</div><h1>${kop}</h1>${inhoud()}`, [[laatst ? 'Ik snap het' : 'Verder', () => laatst ? klaar() : uitleg(klaar, n + 1)], ...(laatst ? [] : [['Overslaan', klaar, 'neven']])]);
  }
  /* ---------- Groeiende stad: schermen ---------- */
  const dagNr = () => spel.vrij ? spel.vrij.nr : spel.dag + 1, tal = n => n.toLocaleString('nl-NL'), PLANBEELD = { kelder: 'kelder', pomp: 'pomp', inlaat: 'bekken' };
  const krap = id => !spel.planKlaar(id) && PLANNEN[id].tot[spel.vrij[id] - 1] < spel.vrij.bewoners;
  function plannenkaart() {
    kaart(`<div class="klein">${tal(spel.vrij.bewoners)} bewoners</div><h1>Plannen voor je stad</h1><p class="beurs"><i class="munt"></i><b>${spel.geld}</b> munten</p><div class="plannen">${Object.keys(PLANNEN).map(id => { const p = PLANNEN[id], n = spel.vrij[id], op = spel.planKlaar(id);
      return `<div>${I[PLANBEELD[id]]}<span><b>${p.naam}</b> ${p.doet}<small class="${krap(id) ? 'mis' : ''}">Nu genoeg voor ${tal(p.tot[n - 1])} bewoners${op ? '' : `, daarna voor ${tal(p.tot[n])}`}</small></span>${op ? '<em>Klaar</em>' : `<button data-plan="${id}" ${spel.planPrijs(id) > spel.geld ? 'disabled' : ''} aria-label="${p.naam} kopen voor ${spel.planPrijs(id)} munten"><i class="munt"></i>${spel.planPrijs(id)}</button>`}</div>`; }).join('')}</div>`, [['Klaar', () => {}]]);
    document.querySelectorAll('[data-plan]').forEach(b => { b.onclick = () => { if (spel.koopPlan(b.dataset.plan)) { Geluid.speel('beter'); schrijf(spel.bewaar()); plannenkaart(); } }; });
  }
  $('plannen').onclick = () => { if (kan()) { Geluid.wakker(); Geluid.speel('tik'); plannenkaart(); } };
  function stadskaart() {
    const d = spel.info, v = spel.vrij, tekort = Object.keys(PLANNEN).filter(krap); stil();
    kaart(`<div class="klein">Dag ${v.nr} · ${tal(v.bewoners)} bewoners</div><h1>${d.titel}</h1>${v.nr === 1 ? '<p><b>Dit is jouw stad.</b> Lever goed water, dan komen er elke dag bewoners bij. Hoe groter de stad, hoe meer water er nodig is.</p>' : `<p>${d.uitleg}</p>`}
      ${tekort.length ? `<div class="fouten">${tekort.map(id => `<div>${I[PLANBEELD[id]]}<span><b>Je stad is gegroeid.</b> ${{ kelder: 'De drinkwaterkelder is nu aan de kleine kant.', pomp: 'Je pompen worden te zwak.', inlaat: 'De inlaat wordt te langzaam.' }[id]} Kijk bij Plannen.</span></div>`).join('')}</div>` : ''}${doelen(d)}`,
      [['Aan de slag', () => { if (v.nr === 1) meld('Sleep over het veld om rond te kijken. Knijp met twee vingers om te zoomen.', false, 8000); }], ['Naar de elf dagen', () => wissel(false), 'neven']]);
  }
  function stadKlaarkaart() {
    const v = spel.vrij; stil(); schrijf(spel.bewaarVolgende()); Geluid.speel('win');
    kaart(`<div class="klein">Dag ${v.nr} is klaar</div><h1>Je stad groeit!</h1><div class="sterren">${[1, 2, 3].map(i => ster(i <= spel.behaald ? 'aan' : '')).join('')}</div>
      <div class="cijfers"><div><b>+${spel.groei}</b>bewoners</div><div><b>${tal(v.bewoners)}</b>in totaal</div><div><b>${Math.round(spel.goedTijd / spel.info.duur * 100)}%</b>goede druk</div><div><b>+${spel.bonus}</b>munten</div></div>
      ${spel.erbij.map(b => `<p class="nieuws">${I.stad}<span><b>Nieuw in je stad:</b> ${b.naam}!</span></p>`).join('')}<p class="weetje"><b>Wist je dat?</b> ${spel.info.weetje}</p>`,
      [['Volgende dag', () => { spel.volgendeDag(); wereld.wis(); schrijf(spel.bewaar()); raad = {}; wereld.kijk.heen('fabriek'); stadskaart(); }]]);
  }
  /* Wisselen tussen de elf dagen en de eigen stad; allebei worden ze apart bewaard. */
  function wissel(naarStad) {
    legNeer(STANDSLEUTEL, naarStad ? 'stad' : 'dagen'); if (spel.fase === 'bouw') schrijf(spel.bewaar());
    open_(naarStad); if (naarStad) schrijf(spel.bewaar()); dagkaart();
  }
  function open_(naarStad) {
    spel = new Spel(naarStad ? pakOp(STADSLEUTEL) || nieuweStad() : lees()); if (window.WP) WP.spel = spel; raad = {}; pauze = false; wacht = 0;
    if (wereld) { wereld.wis(); wereld.kijk.modus(naarStad); } for (const k in oud) delete oud[k];
  }
  function dagkaart() {
    if (spel.vrij) return stadskaart();
    const d = spel.info, n = d.nieuw; stil();
    kaart(`<div class="klein">${spel.dag ? 'Dag ' + (spel.dag + 1) : 'Welkom bij WaterPret'}</div><h1>${d.titel}</h1>
      <div class="plaatjes">${(n ? [vies[n], I[n], schoon] : d.leer === 'pomp' ? [I.pomp, I.huis] : d.leer === 'zout' ? [I.zout, I.bekken, schoon] : d.leer === 'bekken' ? [I.olie, I.bekken, schoon] : [vies.zeef, vies.vlok, schoon]).join(I.pijl.replace('<svg', '<svg class="pijl"'))}</div>
      <p>${d.uitleg}</p>${doelen(d)}`, [['Aan de slag', () => { if (n) meld(`Sleep ${n === 'zand' || n === 'kool' ? 'het' : 'de'} ${TYPES[n].naam.toLowerCase()} naar een plek langs het water.`, false, 7000); else if (d.leer === 'pomp') meld('Start met 1 pomp. Volg de blauwe lijn met je pompen.', false, 7000); else meld('Maak je zuivering sterker en start de dag.', false, 4500); }], ['Hoe werkt het?', () => uitleg(dagkaart), 'neven'], ['Vrij spel: bouw je eigen stad', () => wissel(true), 'link']]);
  }
  function klaarkaart() {
    if (spel.vrij) return stadKlaarkaart();
    const laatst = spel.laatsteDag(); stil(); if (!laatst) schrijf(spel.bewaarVolgende()); Geluid.speel('win');
    const kop = laatst ? 'Je bent watermeester!' : ['', 'Gehaald!', 'Goed gedaan!', 'Kraakhelder!'][spel.behaald];
    kaart(`<div class="klein">Dag ${spel.dag + 1} is klaar</div><h1>${kop}</h1><div class="sterren">${[1, 2, 3].map(i => ster(i <= spel.behaald ? 'aan' : '')).join('')}</div>
      <div class="cijfers"><div><b>${spel.goed}</b>schone druppels</div><div><b>${spel.fout}</b>afgekeurd</div>${spel.info.druk ? `<div><b>${Math.round(spel.goedTijd / spel.info.duur * 100)}%</b>goede druk</div>` : ''}<div><b>+${spel.bonus}</b>munten</div></div>
      ${laatst ? `<div class="overzicht">${DAGEN.map((d, i) => `<div>${d.titel}<span>${'★'.repeat(spel.sterren[i] || 0)}</span></div>`).join('')}</div>` : ''}
      <p class="weetje"><b>Wist je dat?</b> ${spel.info.weetje}</p>`,
      laatst ? [['Bouw je eigen stad', () => wissel(true)], ['Opnieuw beginnen', nieuw, 'neven'], ['Deze dag nog eens', nogEens, 'neven']] : [['Volgende dag', () => { spel.volgendeDag(); wereld.wis(); schrijf(spel.bewaar()); dagkaart(); }], ['Nog eens', nogEens, 'neven']]);
  }
  function verlorenkaart() {
    stil(); Geluid.speel('verlies'); const top = Object.entries(raad).sort((a, b) => b[1] - a[1])[0];
    const tip = spel.oorzaak === 'laag' ? 'De druk was te vaak te laag. Kijk naar de grafiek en zet vóór de drukke uren een pomp erbij.' : fouten.length && !(top && /[oz]/.test(top[0])) ? fouten[0].tekst : top && top[1] > 3 ? { g: 'Er bleven vooral takken in het water. Een sterkere zeef vooraan helpt.', f: 'Het water bleef vooral te groen. Maak je zandfilter sterker, of zet er een vlokkentank voor.', b: 'Er bleven te veel ziekteverwekkers over. Tik linksboven op de logmeter om te zien wat je nog mist.', k: 'Er bleven vreemde stofjes over. Maak je koolfilter sterker of zet er een tweede bij.', a: 'Er bleven afbraakproducten van de uv-lamp over. Zet het koolfilter achter de uv-lamp.', z: 'Er kwam te veel zout in je bekken. Doe de inlaat dicht zodra het chloride in het meer boven 150 komt.', p: 'Er bleef peroxide in het water. Zet een koolfilter achter de uv-lamp.', o: 'Er kwam olie in je bekken. Doe de inlaat dicht zodra het schip er is.' }[top[0]] : 'Zet de zuivering op snel als de drinkwaterkelder leeg raakt.';
    kaart(`<div class="klein">Dag ${dagNr()}</div><h1>${spel.oorzaak === 'laag' ? 'Geen druk op de kraan' : 'De drinkwaterkelder is leeg'}</h1><p>${tip}</p>${spel.vrij ? `<p>${spel.begin.vrij.bewoners > 1000 ? 'Er verhuizen 100 bewoners. ' : ''}Met een plan voor je kelder, pompen of inlaat red je het beter.</p>` : ''}`, [['Probeer opnieuw', nogEens]]);
  }
  const nogEens = () => { spel.opnieuw(); schrijf(spel.bewaar()); raad = {}; wereld.wis(); dagkaart(); };
  function nieuw() { spel = new Spel(); if (window.WP) WP.spel = spel; raad = {}; wereld.wis(); schrijf(null); $('winkel').innerHTML = ''; winkel(); uitleg(dagkaart); }
  const pauzekaart = () => kaart(`<h1>Pauze</h1><p>Het water staat even stil.</p>${doelen(spel.info)}`, [['Verder spelen', () => (pauze = false)], ['Dag opnieuw', () => { pauze = false; nogEens(); }, 'neven'], ['Hoe werkt het?', () => uitleg(pauzekaart), 'neven']]);
  function pauzeer() { if (spel.fase !== 'dag' || pauze) return; pauze = true; pauzekaart(); }
  $('pauzeknop').innerHTML = I.pauze; $('pauzeknop').onclick = pauzeer; document.addEventListener('visibilitychange', () => { if (document.hidden) pauzeer(); });
  const geluidknop = () => ($('geluidknop').innerHTML = Geluid.aan ? I.aan : I.uit); geluidknop(); $('geluidknop').onclick = () => { Geluid.wakker(); Geluid.zet(!Geluid.aan); geluidknop(); Geluid.speel('tik'); };
  $('start').onclick = () => { if (!kan()) return; Geluid.wakker(); if (!spel.gebouwen.some(Boolean)) return meld('Bouw eerst een zeef.');
    const f = spel.volgorde(), ga = () => { raad = {}; spel.start(); }; if (!f.length) return ga();
    kaart(`<div class="klein">Even controleren</div><h1>Klopt de volgorde?</h1><div class="fouten">${f.map(x => `<div>${I[x.type]}<span>${x.tekst}</span></div>`).join('')}</div>`, [['Zelf verbeteren', () => meld('Sleep de stap met het uitroepteken naar een betere plek.', false, 6000)], ['Toch starten', ga, 'neven']]);
  };
  $('meerkraan').onclick = e => { const s = e.target.dataset.meer; if (s && kan()) { spel.meer = s; Geluid.speel('tik'); } };
  $('inlaat').onclick = e => { const s = e.target.dataset.stand; if (s && kan()) { spel.inlaat = s; Geluid.speel('tik'); } };

  /* ---------- Gebeurtenissen uit de spelregels ---------- */
  const eerste = {}, eenmaal = (k, f) => { if (!eerste[k]) { eerste[k] = true; f(); } };
  /* `fouten` is hier nog de stand van vóór deze wijziging; balken() werkt hem daarna bij. */
  function volgordeMelding(e) {
    const nu = spel.volgorde(), x = nu.find(f => f.nr === e.nr) || nu[0];
    if (x) meld(x.tekst, false, 7000); else if (fouten.length) meld('Goed zo! De volgorde klopt nu.', false, 4000);
    else if (e.soort === 'gebouwd' && spel.fase === 'bouw' && spel.dag > 0 && !spel.vrij) eenmaal('sleeptip', () => meld('Tip: je kunt een stap verslepen tot de dag begint.', false, 5500)); else stil();
  }
  function verwerk(e) {
    wereld.gebeurtenis(e); const S = Geluid.speel, p = e.nr !== undefined && PLEKKEN[e.nr];
    switch (e.soort) {
      case 'gebouwd': S('bouw'); if (spel.fase === 'bouw' && spel.dag === 0) meld('Mooi! Start de dag als je klaar bent.', false, 6000); else volgordeMelding(e); break;
      case 'verplaatst': S('bouw'); volgordeMelding(e); break;
      case 'verbeterd': S('beter'); break; case 'weg': S('weg'); volgordeMelding(e); break; case 'start': S('beter'); stil(); break;
      case 'spoelt': S('spoel'); break;
      case 'zuiver': if (e.uv && (e.log || e.n)) S('uv'); else if (e.n) S('zuiver'); if (e.troebel) eenmaal('troebel', () => meld('Het water is te troebel voor de uv-lamp. Zet er een zandfilter voor.', false, 5500)); break;
      case 'verstopt': eenmaal('stop' + e.soort, () => meld(e.soort === 'g' ? 'Takken verstoppen je zandfilter. Zet er een (sterkere) zeef voor.' : 'Fijn vuil verstopt je koolfilter. Zet er een zandfilter voor.', false, 5500)); break;
      case 'zoutKomt': S('let'); meld(spel.meer === 'open' ? 'Het meer wordt te zout! Doe de inlaat van het bekken dicht.' : 'Het meer is te zout. Goed dat de inlaat dicht is.', spel.meer === 'open', 5000); break;
      case 'zoutWeg': S('beter'); meld('Het meer is weer zoet genoeg. Vul het bekken bij!', false, 4500); break;
      case 'olieKomt': S('let'); meld('Een tanker lekt olie! Doe de inlaat van het bekken dicht.', true, 6000); break;
      case 'olieWeg': S('beter'); meld('Het meer is weer schoon. De inlaat kan open.', false, 5000); break;
      case 'pompstuk': S('storm'); meld('Er is een pomp stuk! Tik op Repareer.', true, 5000); break; case 'pompheel': S('beter'); stil(); break;
      case 'lek': S('storm'); meld('Te veel druk: een leiding is gesprongen!', true, 4500); break;
      case 'gerepareerd': S('beter'); stil(); break;
      case 'laag': S('leeg'); if (spel.harten > 0) meld('Er komt bijna niets uit de kraan. Zet een pomp erbij!', true, 4500); break;
      case 'vol': S('let'); zweef([p.x, 1.6, p.z], 'Vol!', true); eenmaal('vol', () => meld('Vol! Tik op het rondje om schoon te maken.', true, 5000)); break;
      case 'goed': S('goed'); zweef(wereld.LAB, '+5'); break;
      case 'fout': S('fout'); raad[e.over] = (raad[e.over] || 0) + 1; zweef(wereld.LAB, RAAD[e.over], true); break;
      case 'golf': S(spel.info.weer === 'storm' ? 'storm' : 'let'); meld(e.tekst, true, 4500); break;
      case 'golfVoorbij': meld('Het ergste is voorbij.'); break; case 'spits': S('let'); meld(e.tekst, true, 4500); break;
      case 'leeg': S('leeg'); if (spel.harten > 0) meld('De drinkwaterkelder was leeg! Een tankwagen brengt wat water.', true, 4500); break;
      case 'klaar': wacht = spel.vrij ? 3 : 1; dicht(); if (spel.vrij) { stil(); wereld.kijk.heen('stad'); } break; case 'verloren': wacht = 0.9; break;
    }
  }

  /* ---------- Klok ---------- */
  function maat() {
    if (!wereld) return; const onder = $('onder').offsetHeight + 22, boven = $('boven').getBoundingClientRect().bottom - 2;
    wereld.maat(innerWidth, innerHeight, boven, onder); document.body.style.setProperty('--boven', $('boven').offsetHeight + 'px');
    plaats(); if (open >= 0) paneel(open);
  }
  /* Alles wat aan een plek in de wereld hangt; bij schuiven en zoomen steeds opnieuw. */
  function plaats() {
    const v = !!spel.vrij, bo = $('boven').getBoundingClientRect().bottom, on = innerHeight - $('onder').offsetHeight - 10;
    PLEKKEN.forEach((p, i) => { const [x, y] = wereld.scherm(p.x + 0.95, 1.9, p.z - 0.8); metPlek[i] = [x, y, v && (x < 20 || x > innerWidth - 20 || y < bo || y > on)]; tekens[i].style.transform = `translate(${x}px,${y}px)`; });
    for (const k in borden) { const [x, y] = wereld.scherm(...wereld.naambordjes[k]), b = (k === 'kelder' ? peil : borden[k]).offsetWidth / 2, t = `translate(${Math.max(b + 6, Math.min(innerWidth - b - 6, x))}px,${v ? Math.max(bo + 24, Math.min(on - 20, y)) : y}px) translate(-50%,-50%)`; borden[k].style.transform = t; if (k === 'kelder') peil.style.transform = t; }
    oud.lek = oud.pompstuk = null; if (open >= 0) zetPaneel(open);
  }
  let vorige = 0;
  function tel(nu) {
    const dt = Math.min(0.05, (nu - vorige) / 1000 || 0.016); vorige = nu;
    if (!pauze) { const keer = window.WP.snel; for (let i = 0; i < keer; i++) spel.stap(dt); spel.gebeurd.splice(0).forEach(verwerk);
      if (wacht > 0 && (wacht -= dt) <= 0) spel.fase === 'klaar' ? klaarkaart() : verlorenkaart(); }
    balken(); wereld.stap(pauze ? 0 : dt, spel); requestAnimationFrame(tel);
  }
  const inStad = pakOp(STANDSLEUTEL) === 'stad' && !!pakOp(STADSLEUTEL), stand = inStad || lees(); open_(inStad); wereld = Wereld.maak($('wereld')); wereld.kijk.modus(inStad); window.WP = { spel, wereld, snel: 1 };
  addEventListener('resize', maat); maat(); balken(); stand ? dagkaart() : uitleg(dagkaart); requestAnimationFrame(tel);
})();
