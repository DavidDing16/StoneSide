// Chapter one. Five-line diagrams use Go coordinates, just like a saved game.
// All choices, including the companion's responses, go through the game rules.
;(() => {
  'use strict'
  const lessons = [
    {
      title: '最后一口气',
      rounds: [
        {
          kind: 'take', black: 'C4 B3 D3', white: 'C3',
          goal: '堵住白棋最后的气',
          ask: '黑先白后，轮流下在交叉点。棋子上下左右紧挨的空点叫「气」。点星光试试。',
          win: '没气的白子被拿走了，这叫「提子」。普通围棋比的是谁占的地盘大。'
        },
        {
          kind: 'take', black: 'B3 D3 C2', white: 'C3',
          goal: '吃掉中央的白子',
          ask: '这回，白棋只剩哪一口气？',
          hint: '沿着线从白子往四个方向看，哪边还空着？',
          win: '上面这一堵，白棋就没气了。虚线圈是刚才白子的位置。'
        },
        {
          kind: 'take', black: 'A4 A2', white: 'A3',
          goal: '吃掉边上的白子',
          ask: '我躲到边上了。这里还要四颗黑子来围吗？',
          hint: '棋盘外面没有交叉点。看看白子的右边。',
          win: '边上只有三个方向。棋盘的边也帮了你一把！'
        },
        {
          kind: 'take', black: 'D1', white: 'E1',
          goal: '吃掉角上的白子',
          ask: '这次躲在角落。斜着的空点也算气吗？',
          hint: '从角上沿线只能往左、往上走。左边已有黑子。',
          win: '角上只有两个方向，斜着的空点不算气。'
        }
      ]
    },
    {
      title: '快跑',
      rounds: [
        {
          kind: 'atari', black: 'B3 C4 D4 E3', white: 'C3 D3',
          goal: '让白棋只剩一口气',
          ask: '沿线挨着的同色棋子是一串，共用气。把白棋堵到只剩一口气，叫「打吃」。',
          win: '白棋被打吃了。看见小圆点了吗？那是整串最后的气。'
        },
        {
          kind: 'atari', black: 'B5 A4 A3 B2', white: 'B4 B3',
          goal: '打吃两颗白子',
          ask: '想一想，两颗白子一共有几口气？只要堵到剩下一口。',
          hint: '两颗白子的右边各有一个空点，选一个。',
          win: '这两处都能打吃。白棋若不应对，你下一手就能提两子。'
        },
        {
          kind: 'escape', black: 'D4 D3', white: 'C4 C3 E3 E4 D5',
          goal: '帮两颗黑子逃出去',
          ask: '换我打吃你了！沿着最后一口气，给黑棋找条出路。',
          hint: '顺着两颗黑子往下看。沿最后一口气长一手，能多出气吗？',
          win: '连着往外走一步叫「长」。现在有三口气，白棋一手吃不掉了。'
        },
        {
          kind: 'rescue', black: 'A4 A3 C5 C4', white: 'A5 B4 B3 B2',
          goal: '提白子救左边两颗黑子',
          ask: '只往下跑，还是一口气。看看包围你的白棋，谁也只剩一口气？',
          hint: '左上角那颗白子也被打吃了。把它提走，会空出一口气。',
          win: '提掉角上的白子，左边两颗黑子又有两口气了。被打吃时，也要看对方的气。'
        }
      ]
    },
    {
      title: '牵住手',
      rounds: [
        {
          kind: 'join', black: 'B3 D3', white: 'C4',
          goal: '把两颗黑子连起来',
          ask: '两颗黑子中间只隔一个空点。填上它，两边就能一起用气了。',
          win: '三颗黑子连成了一串。看，小圆点标出了它们共有的气。'
        },
        {
          kind: 'join', black: 'B4 B2', white: 'C3 C2',
          goal: '把两颗黑子连起来',
          ask: '这回上下两颗黑子，想在哪儿牵住手？',
          hint: '从上面的黑子往下走一步，能同时挨到两颗黑子。',
          win: '上下相连也能共用气。要提走这一串，就得把所有的气都堵住。'
        },
        {
          kind: 'cut', black: 'C3', white: 'B2 D2',
          goal: '挡住白棋的连接点',
          ask: '要是轮到我，我就把白棋连起来。你能抢先占住那个点吗？',
          hint: '白棋想填的，正是两颗白子中间的空点。',
          win: '这叫「断」。白棋没法从这里连了，想碰头还得绕路。'
        },
        {
          kind: 'join', black: 'C3 D2', white: 'B3 E2 D3 D4 D5',
          goal: '一手连起两颗黑子',
          ask: '两颗黑子斜对着。白棋已经挡住一边，你能抢先接上另一边吗？',
          hint: '看两颗黑子斜对着的那个小方格。四个角里，哪个还空着？',
          win: '接上了！我刚想从这里断呢。现在三颗黑子共有四口气。',
          // Acknowledge the atari without treating it as a connection.
          prompts: {
            E3: '你打吃了右边那颗白子，可竖着的三颗白子还有四口气。我会从哪儿断？',
            E1: '右边那颗白子被你打吃了。要是我先去断你的黑棋呢？'
          }
        }
      ]
    }
  ]
  const size = 5
  const points = list => list.split(' ').map(p => (size - Number(p[1])) * size + p.charCodeAt(0) - 65)

  function diagram(rules, round) {
    const black = points(round.black), white = points(round.white)
    const board = rules.empty(size)
    for (const p of black) board[p] = 1
    for (const p of white) board[p] = 2
    const kind = round.kind
    const [first, other] = ['take', 'atari', 'cut'].includes(kind) ? white : black
    const group = rules.group(board, first)
    const link = kind === 'join' || kind === 'cut'
    const bridges = link ? group.libs.filter(p => rules.group(board, other).libs.includes(p)) : []
    const targets = link ? [first, other] : group.stones

    function meetsGoal(move, play) {
      if (!play.ok) return false
      const {stones, libs} = rules.group(play.board, first)
      switch (kind) {
        case 'take': return play.captured.includes(first)
        case 'atari': return libs.length === 1
        case 'escape': return stones.includes(move) && libs.length >= 2
        case 'rescue': return play.captured.length > 0 && libs.length >= 2
        case 'join': return stones.includes(other)
        case 'cut': return bridges.includes(move)
      }
    }

    function tryPoint(move) {
      if (!Number.isInteger(move) || move < 0 || move >= board.length) return {reason: 'outside'}
      const play = rules.play(board, move, 1, [board])
      if (!play.ok) return {reason: play.reason}
      const solved = meetsGoal(move, play)
      const after = rules.group(play.board, first)
      const result = {move, play, solved, libs: after.libs}
      if (!solved) {
        // Show one possible reply. A cut need not be permanent or optimal.
        for (const p of link ? bridges : after.libs) {
          const answer = rules.play(play.board, p, 2, [board, play.board])
          if (!answer.ok) continue
          result.reply = {move: p, play: answer}
          if (kind === 'join' && bridges.length === 1) {
            const cuttingStone = rules.group(answer.board,p)
            const groups = targets.map(t => rules.group(answer.board,t))
            if (cuttingStone.libs.length === 1) {
              const capture = rules.play(answer.board,cuttingStone.libs[0],1,[board,play.board,answer.board])
              if (capture.ok && capture.captured.includes(p)) result.reply.cutInAtari = true
            } else if (groups.every(g => g.libs.length === 1)) {
              result.reply.lastLiberties = groups.map(g => g.libs[0])
            }
          }
          break
        }
      }
      return result
    }
    const solutions = rules.legal(board, 1, [board]).filter(p => meetsGoal(p, rules.play(board, p, 1, [board])))
    return {board, targets, bridges, solutions, libs: group.libs, tryPoint}
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {lessons, diagram}
    return
  }

  // Explanations are the same for every player. The companion sets the tone
  // of the guided first move, the second lesson and the final connection.
  const greetings = {
    snow: ['先借你一颗黑子。', '这回一起数气。', '替它们搭座小桥吧。'],
    gem: ['抓得到我吗？', '这两颗是搭档哦！', '猜猜我想抢哪儿？'],
    deep: ['陪我找个出口吧。', '挤在一起就能共用气。', '我最喜欢连起来了。'],
    yan: ['请君执黑。', '两子同心，气也相通。', '补上这一笔，如何？'],
    ye: ['先找我的退路！', '数清退路，再动手。', '来，拉同伴一把。'],
    zhou: ['我们一人一下。', '先听我数两拍。', '把两端接起来吧。']
  }
  // A learner can finish a lesson on any exercise or revisit an earlier one.
  // Match the reaction to the move on the board, independently of progress.
  const cheers = {
    snow: {take:'抓到我了！', rescue:'救回来了。'},
    gem: {take:'送你一颗星！', rescue:'嘿，反过来吃！'},
    deep: {take:'啊呜，吃掉啦。', rescue:'呼，能喘气了！'},
    yan: {take:'这一笔，妙。', rescue:'好个转身。'},
    ye: {take:'第一关，拿下！', rescue:'找到支点了！'},
    zhou: {take:'落得真准。', rescue:'节奏变了。'}
  }
  const explainReply = {
    take: '白 2 顺着剩下的气走了出来。黑 1 没堵住最后的气。',
    atari: '黑 1 后白棋仍有两口气。看，白 2 还能从这里走出来。',
    escape: '白 2 堵住最后的气，两颗黑子都被提走了。',
    rescue: '白 2 还是能提掉左边的黑棋。试试反过来提一颗白子。',
    join: '白 2 抢了连接点。黑 1 没能把两边连在一起。',
    cut: '白 2 正好把两颗白子连成了一串。'
  }
  const beforeReply = {
    take: '黑 1 下完，白棋还有一口气。它能从哪里走出来？',
    atari: '黑 1 下完，白棋还有两口气。你找到了吗？',
    escape: '黑 1 下完，黑棋只剩一口气。白棋下一手会下哪儿？',
    rescue: '黑 1 下完，左边那串黑棋仍然只有一口气。白棋会下哪儿？',
    join: '黑 1 没有同时挨着两颗黑子。空着的连接点在哪儿？',
    cut: '黑 1 没有占到连接点。白棋可以在哪里连？'
  }

  const tr = text => window.I18n?.t(text) ?? text
  const count = lessons.length * 3
  const key = 'onemove.v1.school'
  const book = {at: 0, results: Array(count).fill(0), helped: Array(count).fill(false), mute: false}
  let dialog, sessionOnly = false

  // Keep practice independent of active games, puzzles and the game archive.
  // 0 = unfinished, 1 = finished with a hint, 2 = finished unassisted.
  function readProgress(first) {
    if (sessionOnly) return
    try {
      const data = JSON.parse(localStorage.getItem(key))
      if (!data) return
      if (Array.isArray(data.results)) {
        book.results = book.results.map((v,i) => Math.max(v,[1,2].includes(data.results[i]) ? data.results[i] : 0))
      }
      if (first) {
        if (Array.isArray(data.helped)) book.helped = book.helped.map((v,i) => data.helped[i] === true)
        book.mute = data.mute === true
        if (Number.isInteger(data.at) && data.at >= 0 && data.at < lessons.length * 4) book.at = data.at
      }
    } catch (err) {
      if (!(err instanceof SyntaxError)) sessionOnly = true
    }
  }

  function saveProgress() {
    if (sessionOnly) return
    readProgress(false)
    try { localStorage.setItem(key, JSON.stringify(book)) }
    catch { sessionOnly = true }
  }

  function open() {
    if (dialog?.open) return
    readProgress(true)
    const box = document.createElement('dialog')
    dialog = box
    box.id = 'school'
    box.translate = false
    box.dataset.input = document.activeElement?.matches(':focus-visible') ? 'keyboard' : 'pointer'
    box.setAttribute('aria-labelledby','schoolTitle')
    box.style.backgroundImage = document.querySelector('#land')?.style.backgroundImage || ''
    box.innerHTML = `
      <div class="ss-shell">
        <div class="ss-bar">
          <div class="ss-brand">${icon('book')}<span></span></div>
          <label class="ss-select">
            <span id="schoolTitle"></span>${icon('fwd')}
            <select>${lessons.map((_,i) => '<option value="'+i+'"></option>').join('')}</select>
          </label>
          <span class="ss-count" role="img"></span>
          <span class="ss-session"></span>
          <button class="tool" type="button" data-school="sound"></button>
          <button class="tool" type="button" data-school="exit">${icon('close')}</button>
        </div>
        <div class="ss-stage">
          <div class="ss-steps" role="group">
            ${[0,1,2,3].map(i => '<button type="button" data-step="'+i+'"><span></span><i>'+icon('mark')+'</i></button>').join('')}
          </div>
          <div class="ss-mentor">
            <div class="ss-art" aria-hidden="true">
              <img alt="" draggable="false">
              <i>${icon('star')}</i><i>${icon('star')}</i><i>${icon('star')}</i>
            </div>
            <div class="ss-speech">
              <div class="ss-name"><b></b>${icon('wave')}<span></span></div>
              <p role="status" aria-live="polite" aria-atomic="true"></p>
            </div>
          </div>
          <div class="ss-table">
            <div class="ss-goal"><span></span><h3></h3></div>
            <div class="ss-fit">
              <div class="ss-board">
                <canvas width="900" height="900" aria-hidden="true"></canvas>
                <div class="ss-grid" role="grid" aria-describedby="schoolKeys"></div>
              </div>
            </div>
            <span id="schoolKeys"></span>
          </div>
          <div class="ss-actions">
            <button type="button" class="minor"><span></span></button>
            <button type="button" class="primary"><span></span></button>
            <p></p>
          </div>
        </div>
      </div>`
    const get = selector => box.querySelector(selector)
    const select = get('select')
    const grid = get('.ss-grid')
    const board = get('canvas')
    const stepButtons = [...box.querySelectorAll('[data-step]')]
    const sound = get('[data-school=sound]')
    const primary = get('.ss-actions .primary')
    const secondary = get('.ss-actions .minor')
    const portrait = get('.ss-art img')
    const role = comp()
    const hasVoice = () => !opt.mute && !opt.quiet && opt.voice > 0
    const voicesOn = () => hasVoice() && !book.mute
    function speak(cue) {
      if (cue === 'stop' || voicesOn()) window.schoolVoice?.(cue)
    }
    function pose(mood) {
      const src = art[mood + role] ? mood + role : 'mini' + role
      if (art[src] && portrait.dataset.pose !== src) {
        portrait.dataset.pose = src
        portrait.src = atlas(src)
      }
      box.dataset.mood = mood
    }
    function name(node, label) {
      node.title = label
      node.setAttribute('aria-label',label)
    }
    // The semantic grid and the drawn stones share board.js geometry. Keep
    // the buttons alive during redraws so keyboard focus never changes cells.
    grid.style.inset = (edge(size)-unit(size)/2)/10 + '%'
    const cells = []
    const center = Math.floor(size*size/2)
    let cursor = center
    for (let y = 0; y < size; y++) {
      const row = document.createElement('div')
      row.setAttribute('role','row')
      grid.append(row)
      for (let x = 0; x < size; x++) {
        const cell = document.createElement('div')
        cell.setAttribute('role','gridcell')
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.point = cells.length
        button.tabIndex = cells.length === center ? 0 : -1
        cell.append(button)
        row.append(cell)
        cells.push(button)
      }
    }
    function focusCell(point, moveFocus) {
      cells[cursor].tabIndex = -1
      cursor = point
      cells[cursor].tabIndex = 0
      if (moveFocus) cells[cursor].focus({preventScroll:true})
    }
    let lesson, step, round, position, attempt, replyVisible
    let hint, invalid, returnTo = 0
    // Returning to a demo or switching practice diagrams must not erase that
    // help was used. Start fresh only after the exercise is actually solved.
    function helpUsed() {
      if (!step || attempt?.solved) return
      book.helped[lesson*3+step-1] = true
      saveProgress()
    }
    function load(index, focus = true) {
      speak('stop')
      lesson = Math.floor(index/4)
      step = index%4
      if (step) returnTo = 0
      round = lessons[lesson].rounds[step]
      position = diagram(F, round)
      attempt = null
      replyVisible = false
      hint = 0
      invalid = null
      book.at = index
      saveProgress()
      render()
      focusCell(center, focus)
    }

    function nextIndex() {
      const offset = lesson * 3
      if (!step) return lesson*4 + (returnTo || 1)
      const remaining = book.results.slice(offset,offset+3).indexOf(0)
      if (remaining >= 0) return lesson*4 + remaining + 1
      for (let i=1;i<lessons.length;i++) {
        const l = (lesson + i) % lessons.length
        if (book.results.slice(l*3,l*3+3).includes(0)) return l*4
      }
      return 0
    }

    // A wrong legal move stays on screen. Black 1 and White 2 can be
    // inspected at the learner's own pace, then retried from the same point.
    function play(point, auto = false) {
      if (attempt) return
      const result = position.tryPoint(point)
      if (result.reason) {
        invalid = result.reason
        render()
        return
      }
      invalid = null
      attempt = result
      if (result.solved) {
        if (step) {
          const k = lesson*3 + step-1
          book.results[k] = Math.max(book.results[k],book.helped[k] ? 1 : 2)
          book.helped[k] = false
        }
        book.at = nextIndex()
        saveProgress()
      }
      if (!auto) {
        const cue = result.solved ? 'right' : 'wrong'
        // Keep familiar voices varied. Audition roles only have take one.
        const take = result.solved ? [1,2,1,3][step] : [2,1,3,2][step]
        speak(cue + (voiceBook()[cue+take]?.[2] ? take : 1))
      }
      render()
      const first = result.solved ? primary : secondary
      first.focus({preventScroll:true})
    }

    function words() {
      if (invalid) {
        if (invalid === 'suicide') return '下在这里，黑棋就没气了，也没提到白子。换个空点吧。'
        if (invalid === 'ko') return '这样会重现之前的盘面。试试别处。'
        return '这个交叉点已经有棋子了。点线和线相交的空点试试。'
      }
      if (attempt?.solved) return round.win
      if (attempt) {
        if (!replyVisible) return round.prompts?.[F.coord(size,attempt.move)] || beforeReply[round.kind]
        if (attempt.reply?.cutInAtari) return '白 2 只剩一口气，你下一手能提掉它。想一手连好，黑 1 该下在哪儿？'
        if (attempt.reply?.lastLiberties) return '白 2 抢了连接点。看两个小圆点，原来的两颗黑子各只剩一口气。'
        if (position.bridges.length > 1) return '白 2 抢了一处。两颗黑子仍分着，还有另一处能连。'
        return explainReply[round.kind]
      }
      if (hint === 1) return round.hint
      if (hint === 2) return position.solutions.length > 1 ? '两处星光都可以，挑一处落子吧。' : '点星光落下黑子，看看接下来会怎样。'
      return round.ask
    }

    function draw() {
      if (!box.open || !position) return
      const showingReply = replyVisible && attempt?.reply
      const played = showingReply ? attempt.reply.play : attempt?.play
      const stones = played?.board || position.board
      const numbers = {}
      if (attempt && !attempt.solved) numbers[attempt.move] = 1
      if (showingReply) numbers[attempt.reply.move] = 2
      const marks = !attempt && (!step || hint === 2) ? position.solutions : []
      const libs = !attempt ? (!step && ['atari','take'].includes(round.kind) ? position.libs : []) :
        showingReply ? showingReply.lastLiberties || [] :
        (attempt.solved ? round.kind !== 'cut' : !position.bridges.length) ? attempt.libs : []
      boardDraw(board, stones, {coords: true, nums: numbers, last: attempt?.solved ? attempt.move : -1, taken: played?.captured})
      const labels = ['空交叉点','黑棋','白棋'].map(tr)
      cells.forEach((button,i) => {
        const detail = [F.coord(size,i),labels[stones[i]]]
        let mark = ''
        if (marks.includes(i)) {
          mark = 'star'
          detail.push(tr('提示落点'))
        } else if (libs.includes(i)) {
          mark = 'liberty'
          detail.push(tr('气'))
        }
        if (numbers[i]) detail.push(tr(numbers[i] === 1 ? '黑 1' : '白 2'))
        if (attempt?.solved && i === attempt.move) detail.push(tr('刚下的棋子'))
        if (played?.captured.includes(i)) detail.push(tr('提子的位置'))
        if (button.dataset.mark !== mark) {
          button.dataset.mark = mark
          button.innerHTML = mark === 'star' ? icon('star') : ''
        }
        button.dataset.stone = stones[i]
        button.setAttribute('aria-label',detail.join(' · '))
        button.setAttribute('aria-disabled',!!attempt)
      })
    }

    function action(button, key, label, glyph, after = false) {
      button.dataset.school = key
      button.querySelector('svg')?.remove()
      button.querySelector('span').textContent = tr(label)
      if (glyph) button.insertAdjacentHTML(after ? 'beforeend' : 'afterbegin',icon(glyph))
    }
    function controls() {
      const note = get('.ss-actions p')
      // Keep the board and both actions still when the game invitation appears.
      const canFinish = step && book.results.slice(lesson*3,lesson*3+3)
        .every((passed,i) => passed || i === step-1) && typeof window.schoolMatch === 'function'
      note.textContent = canFinish ? tr('一吃棋是小游戏，先提子就赢。普通围棋比占地。') : ''
      note.style.visibility = canFinish && attempt?.solved ? 'visible' : 'hidden'
      // Let the learner predict the reply first, with no timer or surprise move.
      const predict = attempt && !attempt.solved && !replyVisible
      secondary.className = predict ? 'primary' : 'minor'
      primary.className = predict ? 'minor' : 'primary'
      if (!attempt) {
        if (!step) {
          action(secondary,'next',returnTo ? '回到练习' : '直接练习','fwd',true)
          action(primary,'show','看我下一手','play')
        } else {
          action(secondary,'demo','重看示范','play')
          action(primary,'hint',['给个提示','标出落点','收起提示'][hint],'hint')
        }
      } else if (!attempt.solved) {
        action(secondary,'reply',replyVisible ? '看黑 1' : '看白 2',replyVisible ? 'prev' : 'fwd')
        action(primary,'retry','再试一次','retry')
      } else {
        const done = step && !book.results.slice(lesson*3,lesson*3+3).includes(0)
        const complete = done && !book.results.includes(0)
        let next = !step ? (returnTo ? '回到练习' : '动手练习') : done ? '下一课' : '下一题'
        if (complete) next = '重温第一课'
        action(secondary,'again','重新摆一遍','undo')
        action(primary,'next',next,'next',true)
        if (canFinish) {
          action(complete ? primary : secondary,'match','来局一吃棋','puzzle')
        }
      }
    }

    function render() {
      const completed = book.results.filter(Boolean).length
      const total = get('.ss-count')
      const status = step && attempt?.solved && completed === count
      get('.ss-brand span').textContent = tr('学围棋')
      name(select,tr('选择课程'))
      lessons.forEach((unit,i) => {
        const done = book.results.slice(i*3,i*3+3).filter(Boolean).length
        const title = tr('第 '+(i+1)+' 课')+' · '+tr(unit.title)
        select.options[i].textContent = title+'  ('+done+'/3)'
        if (i === lesson) get('#schoolTitle').textContent = title
      })
      select.value = lesson
      name(total,tr('已完成 '+completed+' 道练习，共 9 道。'))
      total.textContent = completed+' / '+count
      get('.ss-session').textContent = sessionOnly ? tr('仅本次') : ''
      sound.disabled = !hasVoice()
      name(sound,tr(!hasVoice() ? '已在偏好设置中关闭语音' : voicesOn() ? '关闭学棋语音' : '开启学棋语音'))
      sound.innerHTML = icon(voicesOn() ? 'sound' : 'mute')
      name(get('[data-school=exit]'),tr('关闭'))
      get('.ss-steps').setAttribute('aria-label',tr('示范与练习'))
      stepButtons.forEach((el,i) => {
        const result = i ? book.results[lesson*3+i-1] : 0
        const title = i ? tr('练习 '+i) : tr('示范')
        const status = result ? ' · '+tr(result === 1 ? '跟提示完成' : '独立完成') : ''
        el.querySelector('span').textContent = i || title
        el.dataset.done = result
        el.setAttribute('aria-current',step === i ? 'step' : 'false')
        name(el,title+status)
      })
      pose(attempt?.solved ? 'good' : attempt || invalid ? 'retry' : 'mini')
      get('.ss-name b').textContent = tr(pal())
      const passed = step && attempt?.solved && !book.results.slice(lesson*3,lesson*3+3).includes(0)
      box.dataset.celebrate = status ? 'chapter' : passed ? 'lesson' : ''
      const greeting = !step && !attempt && !invalid ? greetings[role]?.[lesson] : ''
      get('.ss-name span').textContent = tr((status ? '九题都完成啦！' : passed ? cheers[role]?.[round.kind] : greeting) || '')
      get('.ss-speech p').textContent = tr(words())
      get('.ss-goal span').textContent = tr('你执黑')
      get('.ss-goal h3').textContent = tr(round.goal)
      grid.setAttribute('aria-label',tr('五路练习棋盘')+' · '+tr(round.goal))
      get('#schoolKeys').textContent = tr('用方向键选择交叉点，回车或空格落子。')
      controls()
      draw()
    }

    function onClick(e) {
      e.stopPropagation()
      const button = e.target.closest('button')
      if (!button) return
      if (button.dataset.point != null) {
        focusCell(Number(button.dataset.point),false)
        play(cursor)
        return
      }
      if (button.dataset.step != null) {
        if (button.dataset.step === '0' && step) { helpUsed(); returnTo = step }
        load(lesson*4 + Number(button.dataset.step))
        return
      }
      switch (button.dataset.school) {
        case 'exit': box.close(); break
        case 'sound':
          book.mute = !book.mute
          if (book.mute) speak('stop')
          saveProgress()
          render()
          break
        case 'demo':
          helpUsed()
          returnTo = step
          load(lesson*4)
          break
        case 'show': play(position.solutions[0], true); break
        case 'next': load(nextIndex()); break
        case 'again': load(lesson*4+step); break
        case 'retry':
          attempt = null
          replyVisible = false
          invalid = null
          speak('stop')
          render()
          focusCell(center,true)
          break
        case 'reply':
          replyVisible = !replyVisible
          render()
          break
        case 'hint':
          invalid = null
          helpUsed()
          hint = (hint+1)%3
          render()
          if (hint === 2) focusCell(position.solutions[0],true)
          break
        case 'match':
          box.close()
          window.schoolMatch()
          break
      }
    }
    function onKey(e) {
      box.dataset.input = 'keyboard'
      e.stopPropagation()
      if (!grid.contains(e.target)) return
      const column = cursor % size
      const moves = {
        ArrowUp: cursor >= size ? -size : 0,
        ArrowDown: cursor < size*(size-1) ? size : 0,
        ArrowLeft: column > 0 ? -1 : 0,
        ArrowRight: column < size-1 ? 1 : 0,
        Home: -column, End: size-1-column
      }
      if (!Object.hasOwn(moves,e.key)) return
      e.preventDefault()
      focusCell(cursor+moves[e.key],true)
    }
    grid.addEventListener('focusin',e => {
      if (e.target.dataset.point != null) focusCell(Number(e.target.dataset.point),false)
    })
    select.onchange = () => { returnTo = 0; load(Number(select.value)*4) }
    box.addEventListener('click',onClick)
    box.addEventListener('pointerdown',() => { box.dataset.input = 'pointer' })
    box.addEventListener('keydown',onKey)
    const observer = new ResizeObserver(draw)
    observer.observe(board)
    window.addEventListener('stoneside-language',render)
    box.addEventListener('close',() => {
      observer.disconnect()
      window.removeEventListener('stoneside-language',render)
      box.remove()
      if (dialog === box) {
        dialog = null
        speak('stop')
      }
    },{once:true})
    document.body.append(box)
    box.showModal()
    load(book.at)
  }

  window.School = Object.freeze({open, get active() { return !!dialog?.open }})
})()
