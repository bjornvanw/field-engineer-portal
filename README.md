# Field engineer portal

Tools voor field engineers, gemaakt voor de iPhone: https://bjornvanw.github.io/field-engineer-portal/

## Tabs

- **Speedtest**: drie rondes op 5 en 2,4 GHz met één knop, advies bij de uitslag en hulp bij het kiezen van een wifi-kanaal. Delen of kopiëren.
- **Mijn IP**: publiek IP met CGNAT-check, lokaal IP en subnet zelf invullen.
- **VLAN**: VLAN's per provider. Tik op een provider om ze over te nemen.
- **Kabeltest**: uitslag van de UNI-T UT685B met uitleg bij lengte, wiremap en PoE.
- **Glasvezel**: lichtniveau beoordelen (GPON, XGS-PON, P2P) en het dempingsbudget van de route.
- **Klus af**: een werkbontekst met de metingen erin, om zelf in OutSmart te plakken. Er gaat niets automatisch naar OutSmart.
- **Onderweg**: op het beginscherm zetten en offline gebruik.

## Meterkast-app

`meterkast.html` is een aparte app (eigen icoon) om een groepenkast in te delen en te bedraden. Elke plaatsing en draad wordt gecontroleerd volgens NEN 1010-richtlijnen voor woningen. De app maakt een groepenverklaring, labelstroken en een materiaallijst, met ABB-typenummers als je dat kiest.

## Privacy

Alles wat je invult blijft in de browser van je telefoon (localStorage). De portal heeft geen server en bewaart geen klantgegevens.

## Controle

Bij elke push draait de workflow **Controle**:

- `node tools/check.mjs`: syntax van alle scripts, de manifests en de cachelijst van de service worker;
- `node tools/smoke.cjs`: opent alle tabs en de Meterkast-app in headless Chromium;
- `node tools/regels.cjs`: test de NEN 1010-regels van de Meterkast-app.
- `node tools/portal.cjs`: test de rekenhulpen (glasvezel, dempingsbudget, wifi-kanaal, IP, kabeltest, VLAN).

Verhoog bij elke release de cachenaam in `sw.js`.

## Licenties

De speedtest gebruikt [@cloudflare/speedtest](https://www.npmjs.com/package/@cloudflare/speedtest) 1.17.0 (MIT), meegeleverd als `speedtest.js`, zie `LICENSE-speedtest`.
