// Opent elke tab van de portal en de Meterkast-app in headless Chromium
// en faalt bij een JavaScript-fout. Gebruik: node tools/smoke.cjs
const {chromium} = require('playwright');
const path = require('path');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 375, height: 812}});
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  const base = 'file://' + path.resolve(__dirname, '..') + '/';
  // Vast lettertype (Inter lijkt op dat van de iPhone), anders verschilt de
  // tekstbreedte per computer. In GitHub Actions: pakket fonts-inter.
  const meetInter = async () => {
    await p.addStyleTag({content: '*{font-family:Inter!important}'});
    await p.evaluate(() => document.fonts.ready);
  };
  await p.goto(base + 'index.html');
  const inter = await p.evaluate(() => {
    const c = document.createElement('canvas').getContext('2d');
    const w = f => { c.font = '40px ' + f; return c.measureText('Meterkast 192.168').width; };
    return w('Inter, monospace') !== w('monospace');
  });
  if (!inter) errs.push('lettertype Inter ontbreekt (installeer fonts-inter)');
  for (const t of ['speedtest', 'ip', 'vlan', 'kabel', 'glas', 'klus', 'onderweg']) {
    await p.goto(base + 'index.html#' + t);
    await meetInter();
    await p.waitForTimeout(150);
    if (!await p.isVisible('#' + t)) errs.push(`tab ${t} niet zichtbaar`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    if (sw > 375) errs.push(`tab ${t} is breder dan een iPhone-scherm (${sw} px)`);
    const af = await p.evaluate(t => {
      const c = document.createElement('canvas').getContext('2d');
      return [...document.querySelectorAll('#' + t + ' input[placeholder]')].filter(i => i.offsetWidth).filter(i => {
        const st = getComputedStyle(i); c.font = st.font;
        const ruimte = i.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
        return c.measureText(i.placeholder).width > ruimte + 1;
      }).map(i => i.id + ' "' + i.placeholder + '"');
    }, t);
    if (af.length) errs.push(`tab ${t}: placeholder afgekapt op 375 px: ` + af.join(', '));
  }
  await p.goto(base + 'meterkast.html');
  await p.waitForTimeout(400);
  if (!(await p.$$('.m')).length) errs.push('meterkast: geen modules getekend');
  const mw = await p.evaluate(() => document.documentElement.scrollWidth);
  if (mw > 375) errs.push(`meterkast is breder dan een iPhone-scherm (${mw} px)`);
  const volgorde = await p.evaluate(() => document.querySelector('.kastcard').getBoundingClientRect().top < document.querySelector('#palCard').getBoundingClientRect().top);
  if (!volgorde) errs.push('meterkast: kast staat op de telefoon niet boven de componenten');
  for (const merk of ['alg', 'abb']) {
    await p.selectOption('#mkMerk', merk);
    await p.waitForTimeout(150);
    const v = await p.evaluate(() => { const e = document.querySelector('#verkl'); return [e.scrollWidth, e.clientWidth]; });
    if (v[0] > v[1]) errs.push(`meterkast (${merk}): groepenverklaring afgekapt (${v[0]} van ${v[1]} px)`);
  }
  // Tik op een automaat bij Componenten: invulblok in beeld, Klaar gaat terug.
  const top = q => p.evaluate(q => Math.round(document.querySelector(q).getBoundingClientRect().top), q);
  await p.selectOption('#mkTpl', 'w1');
  await p.click('.pi[data-t="b16"], .pi:has-text("Automaat B16")');
  await p.waitForTimeout(900);
  let y = await top('#edit');
  if (!await p.isVisible('#edit') || y < 60 || y > 200) errs.push(`meterkast: invulblok niet in beeld na toevoegen (${y} px)`);
  await p.click('#eKlaar'); await p.waitForTimeout(900);
  y = await top('#palCard');
  if (y < 60 || y > 200) errs.push(`meterkast: Klaar gaat niet terug naar de componenten (${y} px)`);
  await p.locator('#kast .m[data-id]:has-text("B16")').first().click(); await p.waitForTimeout(900);
  await p.click('#eKlaar'); await p.waitForTimeout(900);
  y = await top('.kastcard');
  if (y < 60 || y > 200) errs.push(`meterkast: Klaar gaat niet terug naar de kast (${y} px)`);
  // Bedraden en Kamrail halen de kast in beeld als die weg is.
  for (const [knop, naam] of [['#mWire', 'Bedraden'], ['#mKam', 'Kamrail']]) {
    await p.evaluate(() => scrollTo(0, 0)); await p.click(knop); await p.waitForTimeout(900);
    y = await top('.kastcard');
    if (y < 60 || y > 200) errs.push(`meterkast: ${naam} haalt de kast niet in beeld (${y} px)`);
    const kop = await p.textContent('#toast b');
    if (kop !== naam) errs.push(`meterkast: melding bij ${naam} heet "${kop}"`);
  }
  const krap = await p.evaluate(() => [...document.querySelectorAll('.bar button, .bar a')]
    .filter(e => e.offsetWidth && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim()));
  if (krap.length) errs.push('meterkast: tekst past niet in knop: ' + krap.join(', '));
  await b.close();
  if (errs.length) {
    console.error('FOUT\n' + errs.join('\n'));
    process.exit(1);
  }
  console.log('Alle tabs en de Meterkast-app openen zonder fouten');
})();
