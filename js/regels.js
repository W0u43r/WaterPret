/* WaterPret – spelregels. Geen beeld, geen geluid: alleen getallen.
   Alles wat je wilt bijstellen aan de moeilijkheid staat bovenin. */
(function () {
  'use strict';

  /* kracht = stuks vuil per druppel, per niveau. vol = hoeveel erin past.
     log = logverwijdering van ziekteverwekkers: 1 log = 90% weg, 2 log = 99%, 3 log = 99,9%.
     Gekozen binnen de bandbreedte voor bacteriën in WHO Guidelines for drinking-water quality
     (4e editie met addenda), tabel 7.7: voorraadbekken 0,7-2,2; vlokvorming en bezinking 0,2-2;
     snelfiltratie 0,2-4,4; uv 4 bij voldoende dosis. Kool staat niet in die tabel en telt hier als 0.
     Elke soort stap telt één keer mee (de sterkste), want veiligheid komt van verschillende barrières. */
  const TYPES = {
    zeef: { naam: 'Zeef', vuil: 'g', prijs: 40, kracht: [3, 5, 8], vol: [20, 36, 60], log: [0, 0, 0], spoel: 1.2,
      doet: 'Houdt takken, bladeren en plastic tegen.', knop: 'Leegmaken' },
    vlok: { naam: 'Vlokkentank', vuil: 'f', prijs: 70, kracht: [2, 3, 4], vol: [40, 70, 110], log: [0.5, 1, 1.5], spoel: 1.6,
      doet: 'Laat fijn vuil samenklonteren tot vlokken. Een zandfilter vangt die veel makkelijker.', knop: 'Slib aflaten' },
    zand: { naam: 'Zandfilter', vuil: 'f', prijs: 60, kracht: [2, 4, 7], vol: [26, 46, 74], log: [1, 2, 3], spoel: 2.2,
      doet: 'Algen, vlokken en fijn vuil blijven tussen de zandkorrels hangen.', knop: 'Schoonspoelen' },
    h2o2: { naam: 'Peroxide', vuil: 'p', prijs: 50, max: 1, kracht: [0], vol: null, log: [0], spoel: 0,
      doet: 'Doet waterstofperoxide (H₂O₂) in het water. Samen met uv-licht breekt dat vreemde stofjes in stukjes. Zet het vóór de uv-lamp.', knop: '' },
    uv: { naam: 'Uv-lamp', vuil: 'b', prijs: 80, kracht: [2, 3, 4], vol: null, log: [2, 3, 4], breekt: [4, 6, 9], spoel: 0,
      doet: 'Schakelt ziekteverwekkers uit met onzichtbaar licht. In troebel water werkt hij maar half.', knop: '' },
    kool: { naam: 'Koolfilter', vuil: 'k', prijs: 90, kracht: [2, 3, 5], vol: [38, 62, 96], log: [0, 0, 0], spoel: 2.4,
      doet: 'Vreemde stofjes en afbraakproducten van de uv-lamp blijven plakken aan de actieve kool. Zet het dus achter de uv-lamp.', knop: 'Kool verversen' }
  };
  const BEKKENLOG = 0.5; // 0,5 tot 1 log volgens de opdrachtgever; laag gekozen vanwege de korte verblijftijd

  /* g = grof vuil, f = fijn vuil en algen, k = opgeloste stofjes: [minst, meest] per druppel.
     b = hoeveel logverwijdering nodig is voor veilig water. vraag = druppels per seconde die de stad gebruikt. */
  const DAGEN = [
    { titel: 'Eerste druppels', duur: 50, vraag: 0.2, g: [1, 2], f: [0, 0], k: [0, 0], b: 0, nieuw: 'zeef',
      uitleg: 'In het meer drijven takken en plastic. Bouw een zeef, zodat er schoon water naar de stad gaat.',
      weetje: 'Bij een echte inlaat zit ook een rooster. Vissen kunnen er veilig langs zwemmen.' },
    { titel: 'Troebel water', duur: 60, vraag: 0.27, g: [1, 2], f: [1, 3], k: [0, 0], b: 0, nieuw: 'zand',
      uitleg: 'Het water is groen van de algen. Die zijn te klein voor de zeef, maar niet voor een zandfilter.',
      weetje: 'Een zandfilter maak je schoon door water van onder naar boven te spoelen. Zo komt het vuil los.' },
    { titel: 'De stad wordt wakker', duur: 75, vraag: 0.27, g: [1, 2], f: [1, 3], k: [0, 0], b: 0, druk: true, leer: 'pomp',
      uitleg: 'Jij bedient nu ook de pompen. In de ochtend en de avond is er veel water nodig. Zet er dan een pomp bij, en daarna weer uit.',
      weetje: 'Aan het verbruik zie je wat mensen doen. In de rust van een grote voetbalwedstrijd gaat bijna iedereen tegelijk naar de wc.' },
    { titel: 'Onzichtbare beestjes', duur: 75, vraag: 0.29, g: [1, 3], f: [1, 3], k: [0, 0], b: 4, druk: true, nieuw: 'uv',
      uitleg: 'Van elke 10.000 ziekteverwekkers mag er vandaag maar 1 overblijven. Dat heet 4 log. Elke stap helpt mee: tel ze bij elkaar op.',
      weetje: 'Bij 1 log is 90% weg, bij 2 log 99% en bij 3 log 99,9%. Elke log erbij laat maar een tiende over.' },
    { titel: 'Vlokken maken', duur: 75, vraag: 0.3, g: [1, 3], f: [5, 7], k: [0, 0], b: 5, druk: true, nieuw: 'vlok',
      uitleg: 'Er zweeft nu wel heel veel fijn vuil in het water. Zet een vlokkentank vóór je zandfilter: dan klontert het samen.',
      weetje: 'Fijne deeltjes stoten elkaar af. Met een vlokmiddel erbij plakken ze juist aan elkaar en worden ze zwaar genoeg om te zakken.' },
    { titel: 'Vreemde stofjes', duur: 75, vraag: 0.31, g: [1, 3], f: [4, 6], k: [1, 2], b: 6, druk: true, nieuw: 'kool',
      uitleg: 'Er zitten opgeloste stofjes in het water, zoals bestrijdingsmiddelen. Zet een koolfilter achter de uv-lamp. Dat vangt de stofjes, en ook wat de uv-lamp zelf achterlaat.',
      weetje: 'Actieve kool zit vol piepkleine gaatjes. Eén theelepel heeft van binnen een oppervlak zo groot als een voetbalveld.' },
    { titel: 'Hulp voor de uv-lamp', duur: 75, vraag: 0.32, g: [1, 3], f: [4, 6], k: [5, 7], b: 6, druk: true, nieuw: 'h2o2',
      uitleg: 'Er zitten nu zo veel vreemde stofjes in het water dat het koolfilter het niet alleen redt. Doe er vóór de uv-lamp waterstofperoxide bij: samen breken ze de stofjes in stukjes.',
      weetje: 'Uv-licht splitst waterstofperoxide in deeltjes die bijna alles kapotmaken wat ze tegenkomen. Het koolfilter haalt daarna de peroxide die over is weg.' },
    { titel: 'Olie op het meer', duur: 80, vraag: 0.36, g: [1, 3], f: [5, 7], k: [4, 6], b: 7, druk: true, leer: 'bekken',
      olie: { van: 0.38, tot: 0.62 },
      uitleg: 'Je hebt nu een bekken: een voorraad water uit het meer. Komt er olie aan? Doe de inlaat dicht en gebruik je voorraad.',
      weetje: 'In een bekken staat het water bijna stil. Zand en slib zakken naar de bodem en een deel van de ziekteverwekkers gaat vanzelf dood.' },
    { titel: 'Zout water', duur: 85, vraag: 0.36, g: [1, 3], f: [5, 7], k: [4, 6], b: 7, druk: true, leer: 'zout',
      zout: [[0.2, 0.42], [0.58, 0.8]],
      uitleg: 'Door de droogte wordt het meer zouter, en geen enkele stap in jouw zuivering haalt zout weg. Kijk naar het chloride: boven 150 doe je de inlaat dicht, eronder vul je het bekken bij.',
      weetje: 'Als de rivieren weinig zoet water aanvoeren, kan het IJsselmeer zouter worden. In de droge zomer van 2018 liep het chloride bij Andijk op tot ongeveer 250 milligram per liter.' },
    { titel: 'Storm op het meer', duur: 80, vraag: 0.4, g: [2, 4], f: [6, 8], k: [4, 6], b: 8, druk: true, weer: 'storm',
      golf: { van: 0.3, tot: 0.65, naam: 'Storm! Veel takken en modder', g: [8, 11], f: [14, 17], k: [4, 6] },
      uitleg: 'Halverwege de dag gaat het stormen. Dan spoelen er veel takken en modder mee. Je bekken vangt de ergste klap op.',
      weetje: 'Waterbedrijven houden altijd een voorraad achter de hand, voor als het even tegenzit.' },
    { titel: 'Algenbloei', duur: 90, vraag: 0.4, g: [2, 4], f: [8, 10], k: [4, 6], b: 8, druk: true, weer: 'algen',
      golf: { van: 0.28, tot: 0.7, naam: 'Algenbloei! Het meer kleurt groen', g: [2, 4], f: [16, 20], k: [6, 8] },
      spits: { van: 0.42, tot: 0.6, keer: 1.6, naam: 'Hittegolf: iedereen vult een zwembadje' },
      uitleg: 'Het is warm en het meer wordt knalgroen. Alles komt nu samen: sterke filters, op tijd spoelen en de druk goed houden.',
      weetje: 'Algen groeien hard als het warm is en er veel voedingsstoffen in het water zitten. Ze kunnen het water ook muf laten smaken.' }
  ];

  /* Hoeveel water de stad vraagt, per uur van 0 tot 24, als factor van het gemiddelde (samen precies 24).
     Nacht minimaal 33%, ochtendpiek 2 keer en avondpiek 1,75 keer het gemiddelde. */
  const UREN = [0.45, 0.36, 0.33, 0.33, 0.36, 0.6, 1.25, 2, 1.65, 1.2, 1, 0.9,
    0.95, 0.87, 0.8, 0.8, 1.15, 1.5, 1.75, 1.7, 1.45, 1.15, 0.85, 0.6];
  const patroon = p => { // vloeiend van uur naar uur; pieken en gemiddelde blijven gelijk
    const u = (Math.max(0, Math.min(1, p)) * 24 + 23.5) % 24, a = Math.floor(u), t = (1 - Math.cos((u - a) * Math.PI)) / 2;
    return UREN[a] * (1 - t) + UREN[(a + 1) % 24] * t;
  };
  /* Eén pomp levert de helft van het gemiddelde verbruik. Druk 1 = precies goed. */
  const POMP = 0.5, POMPEN = 4, DRUK = { laag: 0.74, hoog: 1.65 }, LEKKEN = 3;
  /* Alleen voor de meter: bij de klant is 2 tot 3 bar goed. */
  const klem = (x, a, b) => Math.max(a, Math.min(b, x));
  const barKlant = d => Math.max(0, d < DRUK.laag ? 2 * d / DRUK.laag : d <= DRUK.hoog ? 2 + (d - DRUK.laag) / (DRUK.hoog - DRUK.laag) : 3 + (d - DRUK.hoog) * 3);
  /* Onderweg gaat druk verloren: 1 bar in de stille nacht, 2 bar in de ochtendpiek. De fabriek zit dus op 3 tot 5 bar. */
  const barFabriek = (d, vraag) => barKlant(d) + 1 + klem((vraag - 0.33) / 1.67, 0, 1);
  const CHLORIDE = 150; // milligram per liter, boven deze grens keurt het laboratorium af
  const BEKKEN = 12, INSTROOM = 0.8;

  const SNELHEID = 3, AFSTAND = 1.2, TOREN = 12;
  const INLAAT = { dicht: 0, rustig: 1 / 2.7, snel: 1 / 1.55 };
  const MUNT = 5, STARTGELD = 100;

  /* ---------- Groeiende stad: het vrije spel na de elf dagen ---------- */
  /* Per niveau: kelder = inhoud in druppels, inlaat = hoeveel sneller, pomp = alleen het bereik. `tot` = genoeg voor zoveel bewoners. */
  const PLANNEN = {
    kelder: { naam: 'Grotere kelder', doet: 'Meer voorraad voor de drukke uren.', prijs: 110, maat: [12, 17, 22, 28, 34], tot: [1800, 3000, 4500, 6500, 9500] },
    pomp: { naam: 'Sterkere pompen', doet: 'Houdt de druk goed als de stad groeit.', prijs: 100, tot: [1500, 2300, 3400, 5000, 7000, 9500] },
    inlaat: { naam: 'Snellere inlaat', doet: 'Laat meer water per uur door de zuivering.', prijs: 120, maat: [1, 1.3, 1.6, 2, 2.4], tot: [2500, 4000, 5500, 7500, 9500] }
  };
  /* Bijzondere gebouwen verschijnen vanzelf zodra de stad groot genoeg is. */
  const BIJZONDER = [{ id: 'school', bij: 1500, naam: 'een school' }, { id: 'zwembad', bij: 2100, naam: 'een zwembad' }, { id: 'sportveld', bij: 2700, naam: 'een voetbalveld' },
    { id: 'ziekenhuis', bij: 3500, naam: 'een ziekenhuis' }, { id: 'reuzenrad', bij: 4500, naam: 'een reuzenrad' }, { id: 'watertoren', bij: 6000, naam: 'een watertoren' }];
  const STADSTART = { nr: 1, bewoners: 1000, record: 1000, kelder: 1, pomp: 1, inlaat: 1 }, GROEI = [0, 80, 180, 300];
  const STADGEBOUWEN = [['zeef', 1], ['vlok', 2], ['zand', 2], ['h2o2', 1], ['uv', 2], null, ['kool', 2], null, null];
  const SOORTEN = {
    rustig: { titel: 'Een rustige dag', uitleg: 'Geen bijzonderheden vandaag. Een mooi moment om te sparen voor je volgende plan.' },
    hitte: { titel: 'Hittegolf', uitleg: 'Het is bloedheet. Midden op de dag gebruikt iedereen extra water, dus zet op tijd een pomp bij.', spits: { van: 0.42, tot: 0.6, keer: 1.6, naam: 'Hittegolf: iedereen vult een zwembadje' } },
    storm: { titel: 'Storm op komst', weer: 'storm', uitleg: 'Er komen veel takken en modder mee. Maak je filters schoon vóór de storm begint.', golf: { van: 0.3, tot: 0.6, naam: 'Storm! Veel takken en modder', g: [8, 11], f: [14, 17], k: [4, 6] } },
    feest: { titel: 'Feest in de stad', uitleg: 'Vanavond is er feest. De avondpiek wordt hoger dan anders.', spits: { van: 0.7, tot: 0.88, keer: 1.25, naam: 'Het feest is begonnen: iedereen heeft dorst!' } },
    pompstuk: { titel: 'Versleten pompen', uitleg: 'Je pompen zijn aan onderhoud toe. Valt er een uit, tik dan snel op Repareer.', defect: [0.36, 0.68] },
    olie: { titel: 'Olie op het meer', uitleg: 'Er vaart een lekkende tanker langs. Doe de inlaat van het bekken op tijd dicht.', olie: { van: 0.4, tot: 0.6 } },
    algen: { titel: 'Algenbloei', weer: 'algen', uitleg: 'Het meer kleurt groen. Je vlokkentank en zandfilter krijgen het druk.', golf: { van: 0.3, tot: 0.65, naam: 'Algenbloei! Het meer kleurt groen', g: [2, 4], f: [15, 18], k: [5, 7] } },
    zout: { titel: 'Zout water', uitleg: 'Het meer wordt een tijdje te zout. Boven 150 chloride doe je de inlaat dicht, eronder vul je het bekken bij.', zout: [[0.25, 0.45], [0.6, 0.78]] }
  };
  /* Dezelfde dag is bij een nieuwe poging weer hetzelfde. Eerst komt alles één keer langs, daarna wisselt het. */
  function stadsDag(nr, bewoners) {
    const namen = Object.keys(SOORTEN), kies = n => n <= 8 ? n - 1 : Math.floor(Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1 * 8);
    let i = kies(nr); if (nr > 8 && i === kies(nr - 1)) i = (i + 3) % 8;
    const soort = namen[i], erbij = Math.min(6, Math.floor(nr / 5));
    return Object.assign({ soort, duur: 80, vraag: 0.2 + bewoners / 9500, g: [1, 3], f: [5 + erbij, 7 + erbij], k: [4, 6], b: nr < 4 ? 6 : nr < 8 ? 7 : 8, druk: true, weetje: DAGEN[(nr * 4) % DAGEN.length].weetje }, SOORTEN[soort]);
  }

  /* ---------- De route van het water ---------- */
  const R = 2.1, RIJ = 4.2, delen = [
    { lijn: [-10.2, -RIJ, 4.5, -RIJ] }, { boog: [4.5, -R, -Math.PI / 2, Math.PI / 2] },
    { lijn: [4.5, 0, -4.5, 0] }, { boog: [-4.5, R, -Math.PI / 2, -Math.PI * 1.5] },
    { lijn: [-4.5, RIJ, 8.2, RIJ] }];
  let lengte = 0;
  delen.forEach(d => {
    d.l = d.lijn ? Math.abs(d.lijn[2] - d.lijn[0]) : Math.PI * R;
    d.van = lengte; lengte += d.l;
  });
  function plek(s) {
    s = Math.max(0, Math.min(lengte, s));
    let d = delen.find(d => s <= d.van + d.l) || delen[delen.length - 1];
    const t = (s - d.van) / d.l;
    if (d.lijn) {
      const r = Math.sign(d.lijn[2] - d.lijn[0]);
      return { x: d.lijn[0] + (d.lijn[2] - d.lijn[0]) * t, z: d.lijn[1], dx: r, dz: 0 };
    }
    const [cx, cz, a0, a1] = d.boog, a = a0 + (a1 - a0) * t, r = Math.sign(a1 - a0);
    return { x: cx + Math.cos(a) * R, z: cz + Math.sin(a) * R, dx: -Math.sin(a) * r, dz: Math.cos(a) * r };
  }
  const PLEKKEN = [[0, -4.6], [0, -0.7], [0, 3.2], [2, 3.2], [2, -0.5], [2, -4.2], [4, -3.6], [4, 0.2], [4, 4]]
    .map(([i, x], nr) => ({ nr, s: delen[i].van + Math.abs(x - delen[i].lijn[0]), x, z: delen[i].lijn[1] }));

  /* ---------- Het spel ---------- */
  const tussen = (r, rnd) => r[0] + Math.floor(rnd() * (r[1] - r[0] + 1));

  class Spel {
    constructor(bewaard) {
      this.gebeurd = []; this.rnd = Math.random;
      this.dag = 0; this.geld = STARTGELD; this.gebouwen = Array(9).fill(null); this.sterren = [];
      if (bewaard) {
        this.dag = bewaard.dag; this.geld = bewaard.geld; this.sterren = bewaard.sterren;
        if (bewaard.vrij) { this.vrij = Object.assign({}, STADSTART, bewaard.vrij); this.dag = DAGEN.length - 1; this.sterren = []; }
        bewaard.gebouwen.forEach((g, i) => { if (g) this.gebouwen[i] = this.nieuwGebouw(g.type, g.niveau, i); });
      }
      this.bereidVoor();
    }
    nieuwGebouw(type, niveau, nr) { return { type, niveau, nr, vol: 0, spoelt: 0, betaald: this.waarde(type, niveau) }; }
    waarde(type, niveau) { let w = TYPES[type].prijs; for (let n = 1; n < niveau; n++) w += this.verbeterPrijs(type, n); return w; }
    verbeterPrijs(type, niveau) { return TYPES[type].prijs * niveau; }
    meld(soort, info) { this.gebeurd.push(Object.assign({ soort }, info)); }

    bereidVoor() {
      if (this.vrij) this.stadsInfo = stadsDag(this.vrij.nr, this.vrij.bewoners);
      // het nieuwe gebouw moet je altijd kunnen betalen, ook als je alles hebt uitgegeven
      const n = this.info.nieuw;
      if (n && !this.gebouwen.some(g => g && g.type === n)) this.geld = Math.max(this.geld, TYPES[n].prijs);
      this.fase = 'bouw'; this.tijd = 0; this.druppels = []; this.volgende = 0; this.nr = 0;
      this.harten = 3; this.toren = this.torenMax * 10 / 12; this.defect = false; this.defecten = 0; this.goed = 0; this.fout = 0; this.inlaat = 'rustig';
      this.golf = false; this.spits = false;
      this.pompen = 1; this.druk = 1; this.laagTijd = 0; this.hoogTijd = 0; this.goedTijd = 0; this.lek = -1; this.lekken = 0;
      this.meer = 'open'; this.olie = false; this.zout = false; this.gewaarschuwd = false;
      const m = r => (r[0] + r[1]) / 2, i = this.info;
      this.bekken = { n: 9, g: m(i.g), f: m(i.f), k: m(i.k), o: 0, cl: 90 };
      this.gebouwen.forEach(g => { if (g) { g.vol = 0; g.spoelt = 0; } });
      this.begin = this.bewaar();
    }
    bewaar() {
      return { ...(this.vrij ? { vrij: Object.assign({}, this.vrij) } : {}), dag: this.dag, geld: this.geld, sterren: this.sterren.slice(),
        gebouwen: this.gebouwen.map(g => g && { type: g.type, niveau: g.niveau }) };
    }
    /* Zoals bewaar(), maar dan klaar voor de volgende dag. */
    bewaarVolgende() { const b = this.bewaar(); if (b.vrij) b.vrij.nr++; else b.dag++; return b; }
    get info() { return this.vrij ? this.stadsInfo : DAGEN[this.dag]; }
    get torenMax() { return this.vrij ? PLANNEN.kelder.maat[this.vrij.kelder - 1] : TOREN; }
    get inlaatKeer() { return this.vrij ? PLANNEN.inlaat.maat[this.vrij.inlaat - 1] : 1; }
    /* Wat één pomp levert, als deel van het gemiddelde verbruik. Groeit de stad boven het bereik uit, dan wordt dat minder. */
    get pompKracht() { return this.vrij ? POMP * klem(PLANNEN.pomp.tot[this.vrij.pomp - 1] / this.vrij.bewoners, 0.4, 1) : POMP; }
    planPrijs(id) { const n = this.vrij[id]; return PLANNEN[id].prijs * n * (n + 1) / 2; }
    planKlaar(id) { return this.vrij[id] >= PLANNEN[id].tot.length; }
    koopPlan(id) {
      if (!this.vrij || this.fase !== 'bouw' || this.planKlaar(id) || this.geld < this.planPrijs(id)) return false;
      const vol = this.toren / this.torenMax; this.geld -= this.planPrijs(id); this.vrij[id]++; this.toren = vol * this.torenMax; this.meld('plan', { id }); return true;
    }
    get heeftBekken() { return this.dag >= DAGEN.findIndex(d => d.leer === 'bekken'); }
    vraagNu(deel) { return this.info.druk ? patroon(deel) * (this.spits ? this.info.spits.keer : 1) : 1; }
    zetPompen(n) { n = Math.max(1, Math.min(POMPEN, n)); if (n === this.pompen) return false; this.pompen = n; return true; }
    repareerPomp() { if (!this.defect) return; this.defect = false; this.meld('pompheel'); }
    repareer() { if (this.lek < 0) return; this.meld('gerepareerd', { lek: this.lek }); this.lek = -1; this.hoogTijd = 0; }
    hartje(soort) {
      this.harten--; this.meld(soort);
      if (this.harten <= 0) { this.fase = 'verloren'; this.oorzaak = soort; this.meld('verloren'); return true; }
      return false;
    }
    /* Chloride in het meer: stijgt en daalt in een paar tellen rond de zoute perioden. */
    get chlorideMeer() {
      const t = this.fase === 'bouw' ? 0 : this.tijd, D = this.info.duur; let z = 0;
      (this.info.zout || []).forEach(([a, b]) => { z = Math.max(z, klem((t - a * D) / 4, 0, 1) * klem((b * D - t) / 4, 0, 1)); });
      return 90 + 190 * z;
    }
    /* Het bekken mengt alles: een korte piek in het meer wordt zo een lage bult. */
    stroomIn(dt, b) {
      const k = this.bekken, a = this.meer === 'open' ? Math.min(INSTROOM * this.inlaatKeer * dt, BEKKEN - k.n) : 0, m = r => (r[0] + r[1]) / 2;
      if (a > 0) { const in_ = { g: m(b.g), f: m(b.f), k: m(b.k), o: this.olie ? 4 : 0, cl: this.chlorideMeer }; for (const s in in_) k[s] = (k[s] * k.n + in_[s] * a) / (k.n + a); k.n += a; }
      k.o *= 1 - 0.03 * dt;
    }
    uitBekken() {
      const k = this.bekken, r = x => Math.max(0, Math.floor(x + this.rnd())); k.n -= 1;
      // in stilstaand water zakt een deel van het vuil naar de bodem
      return { g: r(k.g - 1), f: r(k.f - 1.5), k: r(k.k), b: this.info.b - BEKKENLOG, o: k.o < 0.4 ? 0 : Math.ceil(k.o), z: k.cl > CHLORIDE ? 1 : 0 };
    }
    beschikbaar(type) { return DAGEN.findIndex(d => d.nieuw === type) <= this.dag; }

    start() { if (this.fase === 'bouw') { this.fase = 'dag'; this.meld('start'); } }
    bouw(type, nr) {
      if (this.gebouwen[nr] || !this.beschikbaar(type) || this.geld < TYPES[type].prijs) return false;
      this.geld -= TYPES[type].prijs;
      this.gebouwen[nr] = this.nieuwGebouw(type, 1, nr);
      this.meld('gebouwd', { nr }); return true;
    }
    verbeter(nr) {
      const g = this.gebouwen[nr]; if (!g || g.niveau >= (TYPES[g.type].max || 3)) return false;
      const p = this.verbeterPrijs(g.type, g.niveau); if (this.geld < p) return false;
      this.geld -= p; g.niveau++; g.betaald += p; this.meld('verbeterd', { nr }); return true;
    }
    /* Voor de dag begint krijg je alles terug, daarna de helft. */
    terug(nr) { const g = this.gebouwen[nr]; return Math.floor(g.betaald * (this.fase === 'bouw' ? 1 : 0.5)); }
    weg(nr) {
      if (!this.gebouwen[nr]) return; this.geld += this.terug(nr);
      this.gebouwen[nr] = null; this.meld('weg', { nr });
    }
    /* Alleen voor de dag begint. Staat er al iets, dan wisselen de twee van plek. */
    verplaats(van, naar) {
      const b = this.gebouwen, g = b[van]; if (this.fase !== 'bouw' || !g || van === naar || !(naar >= 0 && naar < b.length)) return false;
      b[van] = b[naar]; b[naar] = g; g.nr = naar; if (b[van]) b[van].nr = van;
      this.meld('verplaatst', { nr: naar }); return true;
    }
    vulling(nr) { const g = this.gebouwen[nr], v = g && TYPES[g.type].vol; return v ? Math.min(1, g.vol / v[g.niveau - 1]) : 0; }
    spoel(nr) {
      const g = this.gebouwen[nr]; if (!g || !TYPES[g.type].vol || g.spoelt > 0 || g.vol === 0) return false;
      g.spoelt = TYPES[g.type].spoel; this.meld('spoelt', { nr }); return true;
    }

    stap(dt) {
      if (this.fase !== 'dag') return;
      const d = this.info; this.tijd += dt; const deel = this.tijd / d.duur;
      const golf = !!d.golf && deel >= d.golf.van && deel < d.golf.tot;
      if (golf && !this.golf) this.meld('golf', { tekst: d.golf.naam });
      if (!golf && this.golf) this.meld('golfVoorbij');
      this.golf = golf;
      const spits = !!d.spits && deel >= d.spits.van && deel < d.spits.tot;
      if (spits && !this.spits) this.meld('spits', { tekst: d.spits.naam });
      this.spits = spits;
      if (d.olie) {
        if (!this.gewaarschuwd && this.tijd >= d.olie.van * d.duur - 5) { this.gewaarschuwd = true; this.meld('olieKomt'); }
        const olie = deel >= d.olie.van && deel < d.olie.tot;
        if (!olie && this.olie) this.meld('olieWeg'); this.olie = olie;
      }
      const zout = this.chlorideMeer > CHLORIDE; if (zout !== !!this.zout) { this.zout = zout; this.meld(zout ? 'zoutKomt' : 'zoutWeg'); }
      if (this.heeftBekken) this.stroomIn(dt, golf ? d.golf : d);

      this.gebouwen.forEach(g => {
        if (g && g.spoelt > 0) { g.spoelt -= dt; if (g.spoelt <= 0) { g.spoelt = 0; g.vol = 0; this.meld('schoon', { nr: g.nr }); } }
      });

      // nieuw water uit het meer
      this.volgende -= dt * INLAAT[this.inlaat] * this.inlaatKeer;
      const laatste = this.druppels[this.druppels.length - 1];
      if (this.volgende <= 0) {
        if (this.inlaat !== 'dicht' && (!laatste || laatste.s > AFSTAND) && (!this.heeftBekken || this.bekken.n >= 1)) {
          const b = golf ? d.golf : d;
          this.druppels.push(Object.assign({ id: ++this.nr, s: 0, o: 0, a: 0, p: 0, z: 0, gehad: {} }, this.heeftBekken ? this.uitBekken()
            : { g: tussen(b.g, this.rnd), f: tussen(b.f, this.rnd), k: tussen(b.k, this.rnd), b: d.b }));
          this.volgende = 1;
        } else this.volgende = 0;
      }

      // stromen; wachten achter een voorganger of voor een filter dat spoelt
      let grens = Infinity;
      for (const w of this.druppels) {
        const oud = w.s; let max = Math.min(grens, w.s + SNELHEID * dt);
        for (const g of this.gebouwen)
          if (g && g.spoelt > 0) { const stop = PLEKKEN[g.nr].s - 1.5; if (oud <= stop + 0.01 && max > stop) max = stop; }
        w.s = Math.max(oud, max); w.wacht = w.s - oud < SNELHEID * dt * 0.3;
        for (const p of PLEKKEN) if (oud < p.s && w.s >= p.s && this.gebouwen[p.nr]) this.zuiver(w, this.gebouwen[p.nr]);
        grens = w.s - AFSTAND;
      }
      // het laboratorium keurt
      while (this.druppels.length && this.druppels[0].s >= lengte) {
        const w = this.druppels.shift(), vuil = w.g + w.f + w.b + w.k + w.o + w.a + w.p + w.z;
        if (vuil === 0) {
          this.goed++; this.geld += MUNT; this.toren = Math.min(this.torenMax, this.toren + 1); this.meld('goed', { id: w.id });
        } else { this.fout++; this.meld('fout', { id: w.id, over: w.o ? 'o' : w.z ? 'z' : w.g ? 'g' : w.f ? 'f' : w.b ? 'b' : w.k ? 'k' : w.p ? 'p' : 'a' }); }
      }
      // de stad drinkt: de pompen moeten het verbruik bijhouden
      const vraag = this.vraagNu(deel); let deelNat = 1;
      if (d.defect && this.defecten < d.defect.length && deel >= d.defect[this.defecten]) { this.defecten++; this.defect = true; this.meld('pompstuk'); }
      if (d.druk) {
        const doel = (this.pompen - (this.defect ? 1 : 0)) * this.pompKracht / vraag * (this.lek >= 0 ? 0.85 : 1);
        this.druk += (doel - this.druk) * Math.min(1, dt * 1.6); deelNat = Math.min(1, this.druk / DRUK.laag);
        const laag = this.druk < DRUK.laag, hoog = this.druk > DRUK.hoog;
        this.laagTijd = laag ? this.laagTijd + dt : Math.max(0, this.laagTijd - 2 * dt);
        this.hoogTijd = hoog ? this.hoogTijd + dt : Math.max(0, this.hoogTijd - 2 * dt);
        if (!laag && !hoog) this.goedTijd += dt;
        if (this.laagTijd > 7) { this.laagTijd = 0; if (this.hartje('laag')) return; }
        if (this.hoogTijd > 5 && this.lek < 0) { this.hoogTijd = 0; this.lekken++; this.lek = Math.floor(this.rnd() * LEKKEN); this.meld('lek', { lek: this.lek }); }
      }
      this.verbruik = d.vraag * vraag * deelNat;
      this.toren -= (this.verbruik + (this.lek >= 0 ? 0.35 : 0)) * dt;
      if (this.toren <= 0) { this.toren = 0; if (this.hartje('leeg')) return; this.toren = this.torenMax / 3; }
      if (this.tijd >= d.duur) this.klaar();
    }
    zuiver(w, g) {
      const t = TYPES[g.type], n = g.niveau - 1, soort = t.vuil, v = t.vol && t.vol[n]; let weg = 0, log = 0, troebel = false;
      const prop = (stuks, keer, soort) => { if (stuks) { g.vol = Math.min(v, g.vol + stuks * keer); this.meld('verstopt', { nr: g.nr, soort }); } };
      if (g.type === 'zand') prop(w.g, 2, 'g');        // takken verstoppen het zand
      if (g.type === 'kool') prop(w.f, 1, 'f');        // fijn vuil verstopt de kool
      const ruimte = v ? Math.max(0, v - g.vol) : Infinity;
      if (g.type === 'uv') { troebel = w.f > 1 && w.b > 0; log = t.log[n] / (troebel ? 2 : 1); 
        if (this.info.k[1]) w.a = 1;
        if (w.p) { weg = Math.min(w.k, t.breekt[n]); w.k -= weg; } }  // uv en peroxide samen
      else if (g.type === 'h2o2') w.p = 1;
      else {
        // vlokken: een paar kleintjes worden samen één grote
        weg = g.type === 'vlok' ? w.f - Math.ceil(w.f / t.kracht[n]) : Math.min(t.kracht[n], w[soort]);
        weg = Math.floor(Math.min(weg, ruimte)); w[soort] -= weg; if (g.type === 'vlok' && weg) w.vlok = true;
        if (g.type === 'kool' && ruimte > weg) w.p = 0;                // kool breekt de resterende peroxide af
        if (g.type === 'kool' && w.a && ruimte > weg) { w.a = 0; g.vol += 1; }   // kool vangt wat de uv heeft stukgemaakt
        g.vol += weg; if (ruimte > 0) log = t.log[n];
      }
      const al = w.gehad[g.type] || 0; w.gehad[g.type] = Math.max(al, log); log = Math.min(Math.max(0, log - al), w.b); w.b -= log;
      this.meld('zuiver', { nr: g.nr, id: w.id, n: weg, log, vuil: g.type === 'uv' ? (weg ? 'k' : 'b') : soort, uv: g.type === 'uv', troebel });
      if (t.vol && this.vulling(g.nr) >= 1 && !g.gemeld) { g.gemeld = true; this.meld('vol', { nr: g.nr }); }
      if (this.vulling(g.nr) < 1) g.gemeld = false;
    }
    /* Welke stappen staan op een verkeerde plek? De bouwplekken zijn genummerd in stroomrichting. */
    volgorde() {
      const rij = this.gebouwen.filter(Boolean), l = [];
      const alle = t => rij.filter(g => g.type === t).map(g => g.nr), eerst = t => alle(t)[0], laatst = t => alle(t).pop();
      const mis = (nr, tekst) => { if (!l.some(x => x.nr === nr)) l.push({ nr, type: this.gebouwen[nr].type, tekst }); };
      const zand = eerst('zand') !== undefined, uv = eerst('uv') !== undefined;
      if (zand && eerst('zeef') > eerst('zand')) mis(eerst('zeef'), 'Zet de zeef vóór het zandfilter. Anders verstoppen takken het zand.');
      if (zand && laatst('vlok') > laatst('zand')) mis(laatst('vlok'), 'Zet de vlokkentank vóór het zandfilter. Het zand moet de vlokken nog vangen.');
      if (zand && laatst('uv') < eerst('zand')) mis(laatst('uv'), 'Zet de uv-lamp achter het zandfilter. In troebel water komt het licht niet ver.');
      if (uv) alle('h2o2').forEach(nr => { const na = rij.find(g => g.nr > nr && (g.type === 'uv' || g.type === 'kool'));
        if (!na || na.type !== 'uv') mis(nr, 'Zet de peroxide vóór de uv-lamp, zonder koolfilter ertussen. Alleen samen breken ze vreemde stofjes af.'); });
      if (uv && laatst('kool') < laatst('uv')) mis(laatst('kool'), 'Zet het koolfilter achter de uv-lamp. Kool vangt de afbraakproducten van de uv.');
      else if (zand && eerst('kool') < eerst('zand')) mis(eerst('kool'), 'Zet het koolfilter achter het zandfilter. Anders verstopt fijn vuil de kool.');
      return l;
    }
    /* Alle logs bij elkaar, als alles schoon is en in de goede volgorde staat. */
    logs() {
      const l = this.heeftBekken ? [{ naam: 'Bekken', log: BEKKENLOG }] : [];
      for (const t in TYPES) { const x = Math.max(0, ...this.gebouwen.map(g => g && g.type === t ? TYPES[t].log[g.niveau - 1] : 0)); if (x) l.push({ naam: TYPES[t].naam, log: x }); }
      return { stappen: l, som: l.reduce((a, x) => a + x.log, 0), doel: this.info.b };
    }
    klaar() {
      const kwijt = 3 - this.harten;
      const drukGoed = !this.info.druk || this.goedTijd / this.info.duur > 0.7;
      this.behaald = kwijt === 0 && drukGoed && this.fout <= 3 && this.lekken <= 1 ? 3 : kwijt <= 1 ? 2 : 1;
      this.bonus = 10 + this.behaald * 10; this.geld += this.bonus;
      if (this.vrij) { const v = this.vrij, was = v.record; this.groei = GROEI[this.behaald]; v.bewoners += this.groei; v.record = Math.max(v.record, v.bewoners);
        this.erbij = BIJZONDER.filter(b => b.bij > was && b.bij <= v.record); }
      else this.sterren[this.dag] = this.behaald;
      this.fase = 'klaar'; this.meld('klaar');
    }
    laatsteDag() { return !this.vrij && this.dag === DAGEN.length - 1; }
    volgendeDag() { if (this.vrij) this.vrij.nr++; else this.dag++; this.bereidVoor(); }
    opnieuw() {
      const b = this.begin; if (this.vrij) { this.vrij = Object.assign({}, b.vrij); if (this.fase === 'verloren') this.vrij.bewoners = Math.max(1000, this.vrij.bewoners - 100); }
      this.geld = b.geld; this.sterren = b.sterren.slice();
      this.gebouwen = b.gebouwen.map((g, i) => g && this.nieuwGebouw(g.type, g.niveau, i)); this.bereidVoor();
    }
  }

  /* Een nieuwe stad: met een werkende fabriek, zodat je meteen kunt beginnen. */
  const nieuweStad = () => ({ vrij: Object.assign({}, STADSTART), dag: DAGEN.length - 1, geld: 150, sterren: [], gebouwen: STADGEBOUWEN.map(g => g && { type: g[0], niveau: g[1] }) });

  window.Regels = { PLANNEN, BIJZONDER, nieuweStad, stadsDag, barKlant, barFabriek, CHLORIDE, patroon, POMP, POMPEN, DRUK, BEKKEN, TYPES, DAGEN, PLEKKEN, TOREN, SNELHEID, lengte, plek, Spel };
})();
