// Opent elke tab van de portal en de Meterkast-app in headless Chromium
// en faalt bij een JavaScript-fout. Gebruik: node tools/smoke.cjs
const {chromium} = require('playwright');
const path = require('path');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 390, height: 844}});
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  const base = 'file://' + path.resolve(__dirname, '..') + '/';
  for (const t of ['speedtest', 'ip', 'vlan', 'kabel', 'glas', 'klus', 'onderweg']) {
    await p.goto(base + 'index.html#' + t);
    await p.waitForTimeout(150);
    if (!await p.isVisible('#' + t)) errs.push(`tab ${t} niet zichtbaar`);
  }
  await p.goto(base + 'meterkast.html');
  await p.waitForTimeout(400);
  if (!(await p.$$('.m')).length) errs.push('meterkast: geen modules getekend');
  await b.close();
  if (errs.length) {
    console.error('FOUT\n' + errs.join('\n'));
    process.exit(1);
  }
  console.log('Alle tabs en de Meterkast-app openen zonder fouten');
})();
