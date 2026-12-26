// No HTML from an SGF, no remote script and no full games in the booklet.
const fs=require('node:fs'),path=require('node:path')
const {dir}=require('./run.cjs')
const {load,compact,aggregates}=require('./study.cjs')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const records=load(Number(process.argv[2]||48)),counts=aggregates(records)
const samples=records.map(compact)
require('./blind.cjs').order(samples).forEach((g,i)=>g.number=i+1)
const base=read('../../web/board.js').split('const opposite=')[0]
const css=read('../../web/stage.css').split('\n').find(line=>line.startsWith(':root'))
const total=counts.all,partial=samples.length!==96
const tabular=Object.entries(counts).map(([id,v])=>{
  const name=({all:'合计',cwi:'职业',fox9k:'野狐九级'})[id]
  return `<tr><th scope="row">${name}</th><td>${v.ab.n}</td><td>${v.any}</td><td>${v.every}</td><td>${v.debated}</td></tr>`
}).join('')
const follow=[['B10 · 48 B',total.ab],['B10 · 192',total.ad],['B18 · 48',total.an]].map(([label,x])=>
  `<tr><th scope="row">${label}</th><td>${x.persist}</td><td>${x.change}</td><td>${x.abstain}</td><td>${x.new}</td></tr>`).join('')
const html=`<!doctype html><html lang="zh-Hans"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>这一手，值得提醒吗？ · 留一手</title>
<style>${css}\n${read('../tesuji/handout.css')}\n${read('book.css')}</style>
<header><span class="stamp">留<br>一手</span><h1>这一手，值得提醒吗？</h1><a id="evidence" href="#sources">看统计</a></header>
<main>${partial?'<b>开发抽查 · 尚非完整样本</b>':''}
<noscript>请在浏览器中开启脚本以逐手查看。汇总表可在下方直接阅读。</noscript>
<div id="reader" hidden>
<nav aria-label="筛选原谱"><button data-filter="split">提示分歧 <span>${total.debated}</span></button>
<button data-filter="agree">一致提示 <span>${total.every}</span></button>
<button data-filter="top">前三变动 <span>${total.anyTop-total.everyTop}</span></button>
<button data-filter="all">全部 <span>${samples.length}</span></button></nav>
<section class="study">
<div class="page">
  <canvas width="1000" height="1000" role="img" aria-label="原谱棋盘"></canvas>
  <div id="positions" class="controls" role="group" aria-label="查看原谱时点">
    <button data-stage="0">落子前</button><button data-stage="1"></button><button data-stage="2"></button>
    <button id="zoom" aria-pressed="false">放大</button>
  </div>
 <small id="crop" role="status" hidden>实战应手离得远，切回全盘可看到红圈。</small>
</div>
<article>
  <div class="select"><button id="prev" aria-label="上一个局面">‹</button><select id="pick" aria-label="选择棋谱和手数"></select><button id="next" aria-label="下一个局面">›</button></div>
  <div class="topline"><b id="subject"></b><div id="mode" role="group" aria-label="显示单位"><button data-unit="lead">目差</button><button data-unit="win">胜率</button></div></div>
  <table id="values">
    <caption id="unit"></caption>
    <thead><tr><th scope="col">搜索</th><th scope="col">落子前</th><th scope="col">本手后</th><th scope="col">应手后</th><th scope="col">判断</th></tr></thead>
    <tbody></tbody>
  </table>
  <p id="why" aria-live="polite" aria-atomic="true"></p>
  <p id="opinion" hidden></p>
  <small id="note"></small>
  <details id="votes">
    <summary>这手棋排进了前三吗？</summary>
    <table id="rankings">
      <caption>落子前各候选的访问次数</caption>
      <thead><tr><th scope="col">搜索</th><th scope="col">第一</th><th scope="col">第二</th><th scope="col">第三</th><th scope="col">第四</th><th scope="col">本手</th></tr></thead>
      <tbody></tbody>
    </table>
    <p>本手至少要有 3 次访问，且超过第四名。并列第四不算。若搜索几乎只看一个点，规则还可能跳过，即使本手排第一。横线表示返回的候选里没有相应的正数记录。</p>
  </details>
  <a id="original" target="_blank" rel="noopener noreferrer"></a>
</article>
</section></div>
<section id="sources">
<h2>同一手棋，四次搜索给了几种意见？</h2>
<details id="panel" hidden><summary>和自己的盲看记录对照</summary>
<p>在「换作你，会开口吗？」选过答案后，读入一份记录，或同时选两份独立记录。文件只在此页读取，刷新即清除。未答完两问的题仅供查看。</p>
<div class="files"><button id="load">读入盲看记录</button><button id="forget" hidden>移除记录</button>
<input type="file" id="papers" hidden multiple accept=".json,application/json"></div>
<p id="notice" role="status"></p>
<div id="responses" hidden>
<label for="question">按盲看题号查找</label>
<div class="files"><select id="question"></select><button id="browse">看这手棋</button></div>
<div id="summary"></div>
</div></details>
<p>从 ${samples.length} 盘实战中各取一手。<b>${total.any} 手</b>至少有一轮提示再摆，其中<b> ${total.every} 手</b>四轮都提示，<b>${total.debated} 手</b>有的轮次没有提示或跳过。表里数的是棋局，四轮共用同一批位置。</p>
<table><caption>按棋谱来源，单位为手</caption><thead><tr><th scope="col">来源</th><th scope="col">抽取</th><th scope="col">曾提示</th><th scope="col">都提示</th><th scope="col">有分歧</th></tr></thead><tbody>${tabular}</tbody></table>
<div id="examples" hidden><h3>从这几手看起</h3></div>
<p>保留实际落子和紧接着的应手，比较落下前、落下后、对手应手后的三次估计。所有结果都从该手执棋人的角度读。棋盘上，三角标出新落子，红圈标出本手。刚刚被提走的点用虚线标出。</p>
<h3>第一轮提示的 ${total.ab.initial} 手，再看一次呢？</h3>
<table><caption>与 B10 · 48 A 比较，单位为手</caption><thead><tr><th scope="col">复核</th><th scope="col">仍提示</th><th scope="col">未提示</th><th scope="col">跳过</th><th scope="col">另新增</th></tr></thead><tbody>${follow}</tbody></table>
<p>前三列合计为 ${total.ab.initial} 手。末列是第一次没有提示、复核才出现的，分母为余下的 ${samples.length-total.ab.initial} 手。只要有一轮获标「前三」，也有一轮未获标或跳过，就在「前三变动」里。筛选可以重叠。</p>
<h3>四行数字怎样看</h3>
<p>B10 是网页复核用的轻量 KataGo。48 A 和 48 B 各搜 48 次，随机种子不同。192 这一轮把访问次数增加到四倍，也换了随机种子。B18 是另一套常规 KataGo 模型和官方搜索程序，同样搜 48 次。它们都不负责模仿玩家，也没有看到后面的胜负。</p>
<p>「再摆」和「大幅」都表示形势下滑达到了同一套提醒规则的门槛。「前三」表示进入前三候选，且通过了访问次数、并列和可比性检查。「未提示」表示没有触发这两类结果。「跳过」表示候选太单一等原因让规则暂时不评价，表中仍保留估计值。即使一手排在第一，也可能因为基本没有别的候选而跳过。结果按完整精度计算，页面四舍五入。两个时点的差也会受到实战应手影响。</p>
<p>每组各取 ${samples.length/2} 盘，黑白各半。手数分布在第 31 至 80 手和第 101 至 150 手，使用本作统一贴目 7.5。职业样本中有 ${samples.filter(g=>g.id.startsWith('Hon-')).length} 盘出自本因坊战，不能代表所有赛事。引擎可能一起看漏，一致也不能证明谁下错了。是否应该打断玩家，还要看这手是不是有意的弃子、转换，或另有更大的着点。</p>
<footer><a href="https://github.com/DavidDing16/StoneSide/blob/dev/cloud-migration/studio/recheck/README.md">来源与复现</a><button id="return">回到棋盘 ↑</button></footer>
</section></main>
<script>'use strict'\n${base}\nconst samples=${JSON.stringify(samples).replace(/</g,'\\u003c')}\n${read('diagram.js')}\n${read('ballot.js')}\n${read('book.js')}\n${read('panel.js')}\ndraw()</script></html>`
const name=partial?'proof-'+samples.length:'judgment'
fs.writeFileSync(path.join(dir,name+'.html'),html)
console.log(name,samples.length,Buffer.byteLength(html))
