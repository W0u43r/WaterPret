/* Speelt alle dagen door zonder beeld. Plak in de console, of: import('./test/testspeler.js').
   kundig: bouwt slim, spoelt op tijd en volgt de grafiek. Anders: traag en slordig. */
window.testspeler = function (kundig, laatOlie, koolPlek = 7, perPlek = 3) {
  const S = new Regels.Spel(), uit = [], { DAGEN, POMP, patroon } = Regels;
  const plan = { 0: [['zeef', 0]], 1: [['zand', 2]], 3: [['uv', 4]], 4: [['vlok', 1]], 5: [['kool', koolPlek]], 6: [['h2o2', perPlek]] };
  const wens = kundig ? [[2, 2], [4, 2], [1, 2], [0, 2], [2, 3], [7, 2], [0, 3], [4, 3], [7, 3], [1, 3]] : [[2, 2], [4, 2], [1, 2], [0, 2], [2, 3], [7, 2], [4, 3], [0, 3]];
  const koop = () => { for (const [n, l] of wens) { const g = S.gebouwen[n]; if (g && g.niveau < l) { if (S.geld - S.verbeterPrijs(g.type, g.niveau) < (S.dag < 6 ? 60 : 0) || !S.verbeter(n)) break; } } };
  for (let d = 0; d < DAGEN.length; d++) {
    for (let p = 1; ; p++) {
      for (let k = 0; k <= d; k++) (plan[k] || []).forEach(([t, n]) => S.bouw(t, n)); koop(); S.start(); let t = 0;
      while (S.fase === 'dag') { S.stap(1 / 30); S.gebeurd.length = 0; t += 1 / 30; if (t < (kundig ? 1 : 3.5)) continue; t = 0; koop();
        S.inlaat = S.toren < (kundig ? 9 : 5) ? 'snel' : 'rustig'; for (let n = 0; n < 9; n++) if (S.vulling(n) > (kundig ? 0.7 : 0.9)) S.spoel(n);
        const deel = (S.tijd + (kundig ? 1 : 0)) / S.info.duur; if (kundig || Math.random() < 0.5) S.zetPompen(Math.round((patroon(deel) * (S.spits ? S.info.spits.keer : 1)) / POMP)); if (S.lek >= 0) S.repareer();
        S.meer = !laatOlie && S.info.olie && (S.olie || (kundig && S.gewaarschuwd && S.tijd < S.info.olie.tot * S.info.duur)) || (!laatOlie && S.chlorideMeer > (kundig ? 130 : 200)) ? 'dicht' : 'open'; }
      if (S.fase === 'klaar' || p > 5) { uit.push(`${d + 1}:${S.fase === 'klaar' ? S.behaald + '*' : 'X' + S.oorzaak}${p > 1 ? ' p' + p : ''} g${S.goed} f${S.fout} h${S.harten} log${S.logs().som}/${S.info.b} lek${S.lekken} druk${Math.round(S.goedTijd / S.info.duur * 100)} e${S.geld}`); break; }
      S.opnieuw();
    }
    if (S.fase !== 'klaar') break; if (d < DAGEN.length - 1) S.volgendeDag();
  }
  return uit;
};

/* Speelt het vrije spel. Uitkomst per dag: soort, sterren, bewoners, munten. */
window.stadspeler = function (kundig, dagen = 20) {
  const S = new Regels.Spel(Regels.nieuweStad()), uit = [], { PLANNEN } = Regels; let mis = 0;
  const koop = () => { for (let k = 0; k < 6; k++) {
    if (S.fase === 'bouw') { const id = Object.keys(PLANNEN).filter(i => !S.planKlaar(i)).sort((a, b) => PLANNEN[a].tot[S.vrij[a] - 1] - PLANNEN[b].tot[S.vrij[b] - 1])[0];
      if (id && PLANNEN[id].tot[S.vrij[id] - 1] < S.vrij.bewoners + (kundig ? 300 : 0)) { if (!S.koopPlan(id)) return; continue; } }
    const nood = S.logs().som < S.info.b; const g = S.gebouwen.filter(g => g && g.niveau < (Regels.TYPES[g.type].max || 3) && (!nood || Regels.TYPES[g.type].log[g.niveau])).sort((a, b) => S.verbeterPrijs(a.type, a.niveau) - S.verbeterPrijs(b.type, b.niveau))[0];
    if (!g || !S.verbeter(g.nr)) return; } };
  while (uit.length < dagen && mis < 25) {
    koop(); S.start(); let t = 0;
    while (S.fase === 'dag') { S.stap(1 / 30); S.gebeurd.length = 0; t += 1 / 30; if (t < (kundig ? 1 : 3.5)) continue; t = 0;
      S.inlaat = S.toren < S.torenMax * (kundig ? 0.8 : 0.45) ? 'snel' : 'rustig'; for (let n = 0; n < 9; n++) if (S.vulling(n) > (kundig ? 0.7 : 0.9)) S.spoel(n);
      const deel = (S.tijd + (kundig ? 1 : 0)) / S.info.duur, sp = S.info.spits; if (kundig || Math.random() < 0.6) S.zetPompen(Math.round(Regels.patroon(deel) * (S.spits ? sp.keer : 1) / S.pompKracht));
      if (S.lek >= 0) S.repareer(); S.repareerPomp(); S.meer = S.olie || (kundig && S.gewaarschuwd && S.info.olie && S.tijd < S.info.olie.tot * S.info.duur) || S.chlorideMeer > (kundig ? 130 : 200) ? 'dicht' : 'open'; }
    const v = S.vrij; uit.push(`${v.nr}${S.info.soort.slice(0, 4)}:${S.fase === 'klaar' ? S.behaald + '*' : 'X' + S.oorzaak} f${S.fout} b${v.bewoners} e${S.geld} ${v.kelder}${v.pomp}${v.inlaat}`);
    if (S.fase === 'klaar') S.volgendeDag(); else { mis++; S.opnieuw(); }
  }
  return uit;
};
