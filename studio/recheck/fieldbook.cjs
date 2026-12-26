// Second volume of the offline tesuji handout. No request is needed to read it.
const fs=require('node:fs'),path=require('node:path')
const {library}=require('./excerpts.cjs')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const samples=library()
const board=read('../../web/board.js').split('const opposite=')[0]
const css=read('../../web/stage.css').split('\n').find(line=>line.startsWith(':root'))
const groups=[...new Set(samples.map(s=>s.chapter))]
const records=samples.map(s=>`<li><a href="${s.source}">${s.id}</a>　${s.ply} 手后 · ${s.real?'实战':'推演'} · ${s.title}</li>`).join('')
const html=`<!doctype html><html lang="zh-Hans"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>这串棋，真的跑不掉吗？ · 留一手</title>
<style>${css}\n${read('../tesuji/handout.css')}\n${read('fieldbook.css')}</style>
<header><span class="stamp">留<br>一手</span><h1>这串棋，真的跑不掉吗？</h1><a href="#sources">核对证据</a></header>
<main><nav aria-label="棋例分组">${groups.map(g=>'<button>'+g+'</button>').join('')}</nav>
<section class="study">
<div class="page">
 <canvas width="1000" height="1000" aria-label="十九路棋盘" role="img"></canvas>
 <div class="legend"><i></i>目标　<i></i>气　<b>△</b> 刚落子　<button id="zoom" aria-pressed="false">放大局部</button></div>
</div>
<article>
 <div class="menu"><select id="pick" aria-label="切换棋例"></select></div>
 <div class="reading" aria-live="polite" aria-atomic="true">
  <div class="topline"><span id="location"></span><strong id="count"></strong></div>
  <p id="why"></p><p id="holes"></p>
 </div>
 <div class="steps"><label for="step" id="progress"></label><input id="step" type="range" min="0"></div>
 <div class="controls"><button id="start">起点</button><button id="prev">上一手</button><button id="auto">连播</button><button id="next">下一手</button><button id="end">结尾</button></div>
 <button id="compare"></button>
</article></section>
<section id="sources">
 <h2>先把这条路走完</h2>
 <p>这 ${samples.length} 条变化都从真实棋谱出发。「实战」沿原谱往下走，「推演」从标出的手数另摆。遇到红叉，棋子没有落下。虚线圈表示刚被提走，橙红圈跟着起点的目标，青点标出这串棋的气。一个空位连着同一串的几颗棋，也只算一口气。</p>
 <p>长征子和引征子特意从另一次筛查的野狐棋谱里选出。拿掉 C4 的一页，把第 4 手改为停一手，再从头核对到黑 73，其余落子仍然合法。对照只能说明 C4 改变了这一条征路。不能猜测白 4 时棋手的用意，也不保证双方在别处没有更好的选择。</p>
 <p>在固定的 2,160 盘实战中，倒扑和接不归的完整手顺各走出来 <b>32 次和 31 次</b>。末手后的 103,174 串棋里，<b>3,082 串</b>通过无条件活棋检查。找到两个空点、走出一种能吃的办法，都不足以代替双方确认死子。</p>
 <details><summary>对应棋谱和起始手数</summary><p>职业谱链接指向 CWI 的 SGF，野狐例子按棋谱校验值匿名编号。每条推演只使用起点以前的棋局，原谱后续只用于核实是否实战走出。以下外部链接需要联网。</p><ul>${records}</ul></details>
 <footer>
 <a href="https://github.com/DavidDing16/StoneSide/blob/dev/cloud-migration/studio/chase/README.md">追击与反例</a>
 <a href="https://github.com/DavidDing16/StoneSide/blob/dev/cloud-migration/studio/life/README.md">死活研究</a>
 <a href="https://homepages.cwi.nl/~aeb/go/games/">CWI 棋谱库</a>
 <a href="https://github.com/featurecat/go-dataset/tree/master/9k">野狐棋谱库</a>
 <a href="#pick">回棋盘 ↑</a>
 </footer>
</section></main>
<script>'use strict'\n${board}\nconst samples=${JSON.stringify(samples).replace(/</g,'\\u003c')}\n${read('diagram.js')}\n${read('fieldbook.js')}</script></html>`
const folder=path.join(__dirname,'../../.proof/recheck')
fs.mkdirSync(folder,{recursive:true})
fs.writeFileSync(path.join(folder,'fieldbook.html'),html)
console.log(samples.length,'verified examples',Buffer.byteLength(html),'bytes')
