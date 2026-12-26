// Controleert of alle scripts van de portal geldig JavaScript zijn.
// Gebruik: node tools/check.mjs
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
let fout=0;
const test=(naam,code)=>{try{new vm.Script(code,{filename:naam})}catch(e){fout++;console.error(`FOUT ${naam}: ${e.message}`)}};
test('sw.js',readFileSync('sw.js','utf8'));
{const t=join(mkdtempSync(join(tmpdir(),'fe-')),'speedtest.mjs');writeFileSync(t,readFileSync('speedtest.js'));
  const r=spawnSync(process.execPath,['--check',t],{encoding:'utf8'});if(r.status){fout++;console.error('FOUT speedtest.js: '+r.stderr.trim())}}
for(const f of ['index.html','meterkast.html']){
  const html=readFileSync(f,'utf8');let n=0;
  for(const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)){n++;
    if(/type=["']module["']/.test(m[1]))continue;test(`${f} script ${n}`,m[2])}
  for(const f2 of ['manifest.webmanifest','meterkast.webmanifest'])try{JSON.parse(readFileSync(f2,'utf8'))}catch(e){fout++;console.error(`FOUT ${f2}: ${e.message}`)}
}
const sw=readFileSync('sw.js','utf8');const lijst=[...sw.matchAll(/'\.\/([^']+)'/g)].map(m=>m[1]);
for(const f of lijst){try{readFileSync(f)}catch{fout++;console.error(`FOUT sw.js noemt ${f}, maar dat bestand bestaat niet`)}}
console.log(fout?`${fout} fout(en)`:'Alles in orde');process.exit(fout?1:0);
