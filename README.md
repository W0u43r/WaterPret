# WaterPret

Een spel voor de iPad: van meer tot kraan. Elf dagen, elke dag komt er iets bij.

Keten: bekken, zeef, vlokkentank, zandfilter, peroxide, uv-lamp, koolfilter, laboratorium, drinkwaterkelder, pompen, transportleiding, distributieleiding, woning met kraan.

## Spelen
Start een webserver in deze map en open de pagina:

    python3 -m http.server 8747

Op de iPad (zelfde wifi): `http://<ip-adres van de Mac>:8747`, daarna Deel > Zet op beginscherm.

## Bestanden
- `js/regels.js`: spelregels en moeilijkheid (prijzen, dagen, vuil, dorst van de stad). Hier stel je de balans bij.
- `js/wereld.js`: de 3D-wereld (three.js, alles in code getekend, geen losse plaatjes)
- `js/spel.js`: bediening, schermen, opslag (localStorage `waterpret.spel`)
- Stijl: blauw #005eaa, groen #3f7d2e en #5ea42f, zand #ece4d6 en oranje #f39400, rechte blokken met kleine afronding, gestapelde titelblokken.
- `js/geluid.js`: geluidjes

Na een wijziging `?v=` in `index.html` ophogen, anders houdt de iPad de oude versie vast.

## Testspeler
`test/testspeler.js` speelt alle dagen door zonder beeld (console: `await import('./test/testspeler.js'); testspeler(true)`).

## Bovenrand op de iPad
iPadOS 26 legt bij apps op het beginscherm een waas over de bovenrand. Daarom: statusbalkstijl `default` en een dekkende rand (`#rand`, alleen met `html.app`). De iPad leest de statusbalkstijl alleen bij het toevoegen: na een wijziging het icoon verwijderen en opnieuw toevoegen.

## Vrij spel: groeiende stad
- Te openen onderaan de dagkaart. Eigen opslag (`waterpret.stad`), los van de elf dagen (`waterpret.spel3`); `waterpret.stand` onthoudt waar je was.
- Regels in regels.js: `stadsDag()` maakt elke dag, `PLANNEN` zijn de uitbreidingen (kelder, pompen, inlaat), `BIJZONDER` de gebouwen die vanzelf verschijnen, `GROEI` de nieuwe bewoners per aantal sterren. Bij een verloren dag vertrekken 100 bewoners.
- Schuiven, zoomen en overzicht: `kijk` in wereld.js. De elf dagen gebruiken dat niet en blijven op één scherm.
- Meters en reparatieknoppen die buiten beeld vallen, blijven aan de schermrand staan.
- Balans nameten: `stadspeler(1, 30)` en `stadspeler(0, 24)` uit test/testspeler.js.

## Uitleg in het spel
- Nieuw spel: drie kaarten (`UITLEG` in spel.js). Later terug te vinden via "Hoe werkt het?" op de dagkaart en bij pauze.
- Dagdoelen: `doelen()` in spel.js. Wijzigen de sterrenregels in `klaar()` (regels.js), pas dan ook die tekst aan.

## Wat klopt en wat is vereenvoudigd
- Logverwijdering: elke soort stap telt één keer mee en je telt ze op; doel oplopend van 4 naar 8 log. Waarden gekozen binnen de bandbreedte voor bacteriën in WHO-tabel 7.7 (vlokken en bezinken 0,2-2; snelfiltratie 0,2-4,4; uv 4). Geen ontwerpcijfers.
- Bekken: 0,5 log. De opdrachtgever geeft 0,5 tot 1 log op.
- Peroxide (H2O2): vóór de uv-lamp. Samen breken ze vreemde stofjes af.
- Koolfilter: moet na de uv-lamp, om afbraakproducten van de uv en resterende peroxide af te vangen.
- Verzilting: geen stap haalt zout weg. Boven 150 mg/l chloride in het bekken keurt het laboratorium af, dus dan moet de inlaat dicht. De piek van 280 mg/l is een spelwaarde.
- Druk in bar: bij de klant is 2 tot 3 bar goed. Onderweg gaat 1 bar (nacht) tot 2 bar (ochtendpiek) verloren, dus de fabriek zit op 3 tot 5 bar. Het drukverlies is een vereenvoudiging.
- Volgorde: `volgorde()` in regels.js controleert zeef en vlokkentank vóór het zand, uv en kool achter het zand, peroxide vóór de uv en kool achter de uv. Vóór de dag begint kun je stappen gratis verslepen of wisselen.
- Ionenwisseling (SIX) en keramische membranen (CeraMac) zijn bewust weggelaten.
- Bekken: mengt pieken uit en laat vuil bezinken. Filters raken vol en worden gespoeld. Uv werkt minder in troebel water.
- Druk: verhouding tussen pompen en verbruik. Te laag is geen water uit de kraan, te hoog een gesprongen leiding.
- Afnamepatroon: 24 uurfactoren (`UREN` in regels.js), nacht 33%, ochtend 2x, avond 1,75x het gemiddelde.
- Eén dag duurt anderhalve minuut, en ziekteverwekkers zie je normaal niet.
