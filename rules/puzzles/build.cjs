// node build.cjs [--solve] -- 国内外通用的 Node.js，无 npm 依赖。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const lessons = require('./lessons.cjs');
process.chdir(__dirname);
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g,'');
const rows = read('positions.txt').trim().split('\n').map(l=>l.split(' '));
if (process.argv.includes('--solve')) {
  const win = process.platform === 'win32';
  const exe = path.resolve('.proof',win?'solver.exe':'solver');
  fs.mkdirSync('.proof',{recursive:true});
  const tool = process.env.CXX || (win?'clang++':'c++');
  const env = { ...process.env, TMP:path.dirname(exe), TEMP:path.dirname(exe), TMPDIR:path.dirname(exe) };
  cp.execFileSync(tool,['-std=c++17','-O3','solver.cpp','-o',exe],{stdio:'inherit',windowsHide:true,env});
  const input=rows.map(([id,d,s])=>s+' '+((Number(d)+1)/2)).join('\n')+'\n';
  const text = cp.execFileSync(exe,['book'],{input,encoding:'utf8',windowsHide:true}).replace(/\r/g,'');
  fs.writeFileSync('book.txt',text);
}
const records=read('book.txt').trim().split('\n.\n');
assert.equal(records.length,rows.length);
const books=rows.map(([id,d,s],k)=>{
  const [title,intro,hints,explain,comments=[]] = lessons[id];
  const plies=Number(d);
  const lines=records[k].split('\n').filter(l=>l!=='.' && l).map(line=>{
    let [key,left,move,...other]=line.split(' ');
    return [key,Number(left),Number(move),other.flatMap(t=>t.split(',').map(Number))];
  });
  assert.equal(lines[0][0],s,id+' position');
  assert.equal((plies+1)/2,hints.length,id+' hints');
  assert.equal(lines.length,hints.length,id+' single line');
  assert.ok(!comments.length || comments.length===hints.length-1,id+' comments');
  for (const [,remaining,,data] of lines) {
    assert.equal(data.filter((v,i)=>i%4===2 && v>0).length,1,'unique on chosen defence');
    assert.equal(data.find((v,i)=>i%4===2 && v>0),remaining,'shortest');
  }
  return [id,plies,title,intro,hints,explain,comments,lines];
});
const out=read('engine.part').trimEnd()+'\n\n  const library = [\n    '+books.map(x=>JSON.stringify(x)).join(',\n    ')+'\n  ];\n'+read('api.part');
fs.writeFileSync('../baygo.js',out);
console.log('baygo.js',Buffer.byteLength(out),'bytes',books.length,'puzzles');

