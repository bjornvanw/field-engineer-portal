// Test de rekenhulpen van de portal in headless Chromium.
// Gebruik: node tools/portal.cjs
const {chromium} = require('playwright');
const path = require('path');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 375, height: 812}});
  const errs = [], fout = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  const U = 'file://' + path.resolve(__dirname, '..') + '/index.html';
  const txt = sel => p.textContent(sel);
  const verwacht = (naam, tekst, re) => { if (!re.test(tekst || '')) fout.push(`${naam}: verwacht ${re}, kreeg "${(tekst || '').replace(/\s+/g, ' ').slice(0, 160)}"`); };

  // Glasvezel: oordeel per techniek en dempingsbudget.
  await p.goto(U + '#glas'); await p.waitForTimeout(150);
  for (const [t, v, re] of [['gpon', '-20', /Goed/], ['gpon', '-24.5', /Krap/], ['gpon', '-29', /Te zwak/], ['gpon', '-5', /Te sterk/], ['p2p', '-18', /Krap/], ['xgs', '-10', /Goed/]]) {
    await p.selectOption('#gTech', t); await p.fill('#gDb', v);
    verwacht(`glasvezel ${t} ${v}`, await txt('#gOut'), re);
  }
  await p.selectOption('#gTech', 'gpon'); await p.fill('#gDb', '-24.5');
  verwacht('dempingsbudget', await txt('#bOut'), /Demping route 20,8 dB.*-17,8 dBm.*6,7 dB onder/);

  // Wifi-kanaal.
  await p.goto(U + '#speedtest'); await p.waitForTimeout(150);
  await p.fill('#kk24', '1, 6, 6, 11, 3'); await p.fill('#kk5', '36, 36, 44, 100');
  verwacht('wifi 2,4 GHz', await txt('#kkOut'), /2,4 GHz: kanaal 11/);
  await p.fill('#kk5', '36,40,52,100,116,132');
  verwacht('wifi 5 GHz voorkeur niet-DFS', await txt('#kkOut'), /5 GHz: kanaal 36/);

  // Mijn IP: masker als /24 en router buiten subnet.
  await p.goto(U + '#ip'); await p.waitForTimeout(150);
  await p.fill('#ipA', '192.168.1.23'); await p.fill('#ipM', '/24'); await p.fill('#ipR', '192.168.1.1');
  verwacht('ip /24', await txt('#ipOut'), /192\.168\.1\.0\/24/);
  await p.fill('#ipR', '192.168.2.1');
  verwacht('ip router buiten subnet', await txt('#ipOut'), /buiten dit subnet/);
  await p.fill('#ipP', '100.70.1.2');
  verwacht('CGNAT', await txt('#ipOut'), /CGNAT/);

  // Kabeltest: plek van de fout.
  await p.goto(U + '#kabel'); await p.waitForTimeout(150);
  await p.fill('#kLen', '35'); await p.fill('#kFout', '34');
  verwacht('kabelfout aan de andere kant', await txt('#kabel'), /aan de andere kant/);
  await p.fill('#kPoe', '48');
  verwacht('PoE standaard', await txt('#kabel'), /standaard PoE aanwezig/);

  // VLAN overnemen.
  await p.goto(U + '#vlan'); await p.waitForTimeout(150);
  await p.fill('#vZoek', 'delta'); await p.click('#vRows tr >> nth=0');
  if (await p.inputValue('#vInt') !== '100' || await p.inputValue('#vTv') !== '101') fout.push('VLAN Delta niet overgenomen als 100/101');

  // Klus af: snel kiezen zet regels erbij en eraf, eigen tekst blijft.
  await p.goto(U + '#klus'); await p.waitForTimeout(150);
  await p.fill('#wWerk', 'Eigen regel'); await p.fill('#wMeld', 'sinds gisteren');
  const knop = (f, t) => p.click(`.snel[data-voor=${f}] button:text-is("${t}")`);
  await knop('wMeld', 'Trage wifi'); await knop('wWerk', 'ONT vervangen'); await knop('wWerk', 'Router ingesteld');
  await knop('wWerk', 'ONT vervangen');
  if (await p.inputValue('#wWerk') !== 'Eigen regel\nRouter ingesteld') fout.push('snel kiezen: werkzaamheden ' + JSON.stringify(await p.inputValue('#wWerk')));
  verwacht('snel kiezen in werkbontekst', await txt('#wbTxt'), /Melding: sinds gisteren, Trage wifi[\s\S]*- Router ingesteld/);
  await p.reload(); await p.waitForTimeout(150);
  if (await p.locator('.snel button[aria-pressed=true]').count() !== 2) fout.push('snel kiezen: keuze niet onthouden na herladen');

  // Klok: begin 75 minuten geleden, Klaar vult de tijd in.
  await p.evaluate(() => localStorage.setItem('fe-klok-v1', Date.now() - 75 * 6e4)); await p.reload(); await p.waitForTimeout(150);
  verwacht('klok loopt door na herladen', await txt('#kTijd'), /Begonnen om \d\d:\d\d, 1u15 bezig/);
  await p.click('#kKnop'); await p.waitForTimeout(50);
  verwacht('klok vult tijd in', await txt('#wbTxt'), /Tijd: \d\d:\d\d-\d\d:\d\d \(1u15\)/);
  if (await txt('#kKnop') !== 'Begin klus') fout.push('klok: knop niet terug naar Begin klus');

  // Nieuwe klus: pas bij de tweede tik alles leeg, ook adres en metingen.
  await p.fill('#kl2', 'Teststraat 1');
  await p.evaluate(() => { for (const [i, v] of [['gDb', '-20'], ['kk24', '1, 6']]) { const e = document.getElementById(i); e.value = v; e.dispatchEvent(new Event('input')); } });
  await p.click('#wReset');
  if (await p.inputValue('#kl2') !== 'Teststraat 1') fout.push('nieuwe klus: gewist zonder tweede tik');
  await p.click('#wReset'); await p.reload(); await p.waitForTimeout(150);
  const rest = await txt('#wbTxt');
  if (!/Meetwaarden:\s*- geen/.test(rest) || await p.inputValue('#kl2') || await p.inputValue('#ipA') || await p.inputValue('#kLen') || await p.inputValue('#gDb') || await p.inputValue('#kk24'))
    fout.push('nieuwe klus: gegevens van de vorige klant blijven staan: ' + rest);

  await b.close();
  const alles = [...errs.map(e => 'JS-fout: ' + e), ...fout];
  if (alles.length) { console.error('FOUT\n' + alles.join('\n')); process.exit(1); }
  console.log('Rekenhulpen in orde: glasvezel, dempingsbudget, wifi-kanaal, IP, kabeltest, VLAN, snel kiezen, klok, nieuwe klus');
})();
