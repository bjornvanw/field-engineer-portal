// Test de NEN 1010-regels van de Meterkast-app in headless Chromium.
// Gebruik: node tools/regels.cjs
const {chromium} = require('playwright');
const path = require('path');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 1300, height: 1000}});
  const errs = [], fout = [];
  p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + path.resolve(__dirname, '..') + '/meterkast.html';
  await p.goto(url);
  await p.waitForTimeout(500);
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('fe-meterkast-v3')));
  const fouten = () => p.evaluate(() => [...document.querySelectorAll('#chk li')]
    .filter(l => /\bbad\b/.test(l.className)).map(l => l.textContent));
  const maxSchroef = () => p.evaluate(() => Math.max(0, ...Object.values(window.__occ || {})));

  // 1. Elk standaardsjabloon voldoet zonder fouten, max 2 draden per schroef.
  for (const k of ['w1', 'w3', 'w3lp']) {
    await p.selectOption('#mkTpl', k);
    await p.waitForTimeout(300);
    const f = await fouten();
    if (f.length) fout.push(`sjabloon ${k}: ${f.join(' | ')}`);
    const m = await maxSchroef();
    if (m > 2) fout.push(`sjabloon ${k}: ${m} draden onder één schroef`);
    const s = await st();
    if (!s.wires.length) fout.push(`sjabloon ${k}: geen bedrading`);
  }

  // 2. Een vijfde groep achter een aardlek met al 4 groepen wordt geweigerd.
  // Sjabloon w3, rij 3: aardlek met 3 groepen en ruimte over. De 4e mag, de 5e niet.
  const sleep = async (srcSel, dst) => {
    const src = p.locator(srcSel);
    await src.scrollIntoViewIfNeeded();
    const a = await src.boundingBox();
    await dst.scrollIntoViewIfNeeded();
    const c = await dst.boundingBox();
    const tx = c.x + c.width - 20, ty = c.y + c.height / 2;
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await p.mouse.move(a.x + a.width / 2 + (tx - a.x - a.width / 2) * i / 8, a.y + a.height / 2 + (ty - a.y - a.height / 2) * i / 8);
      await p.waitForTimeout(15);
    }
    await p.mouse.up();
    await p.waitForTimeout(300);
  };
  await p.selectOption('#mkTpl', 'w3');
  await p.waitForTimeout(300);
  const n0 = (await st()).rails[2].items.length;
  await sleep('.pi[data-t="b16"]', p.locator('.track[data-r="2"]'));
  const n1 = (await st()).rails[2].items.length;
  await sleep('.pi[data-t="b16"]', p.locator('.track[data-r="2"]'));
  const n2 = (await st()).rails[2].items.length;
  if (n1 !== n0 + 1) fout.push(`vierde groep achter aardlek werd niet geplaatst (${n0} -> ${n1})`);
  if (n2 !== n1) fout.push(`vijfde groep achter aardlek werd geplaatst (${n1} -> ${n2})`);

  // 3. Een lege kast meldt dat de hoofdschakelaar ontbreekt.
  await p.selectOption('#mkTpl', 'leeg');
  await p.waitForTimeout(300);
  if (!(await fouten()).some(t => /hoofdschakelaar/i.test(t))) fout.push('lege kast: geen melding over hoofdschakelaar');

  // 4. Materiaallijst telt adereindhulzen.
  await p.selectOption('#mkTpl', 'w3');
  await p.waitForTimeout(400);
  if (!/Adereindhuls/.test(await p.evaluate(() => window.__mat || ''))) fout.push('materiaallijst zonder adereindhulzen');

  // 5. Kast delen als link: een nieuw toestel opent precies dezelfde kast.
  await p.addInitScript(() => { navigator.share = async d => { window.__shared = d; }; });
  await p.reload(); await p.waitForTimeout(400);
  await p.selectOption('#mkTpl', 'w3lp'); await p.waitForTimeout(300);
  await p.click('.bewaar summary'); await p.click('#mkLink'); await p.waitForTimeout(100);
  const link = (await p.evaluate(() => window.__shared || {})).url;
  const orig = JSON.stringify(await st());
  if (!link) fout.push('link: geen link gemaakt');
  else {
    const c2 = await b.newContext(); const p2 = await c2.newPage();
    p2.on('pageerror', e => errs.push(e.message));
    await p2.goto(link); await p2.waitForTimeout(500);
    const kopie = JSON.stringify(await p2.evaluate(() => JSON.parse(localStorage.getItem('fe-meterkast-v3'))));
    if (kopie !== orig) fout.push('link: kast op nieuw toestel wijkt af');
    await c2.close();
  }

  await b.close();
  const alles = [...errs.map(e => 'JS-fout: ' + e), ...fout];
  if (alles.length) {
    console.error('FOUT\n' + alles.join('\n'));
    process.exit(1);
  }
  console.log('Meterkast-regels in orde: sjablonen, max 4 groepen per aardlek, hoofdschakelaar, materiaallijst, delen als link');
})();
