import { db } from '../db.js';
import { PLAYERS, other, tag, EMOJI, esc, celebrate, toast, confirmBox, pcls } from '../core.js';

const SUGGEST = [
  'What is my favourite food?', 'Where would I love to travel?', 'What was my dream job as a kid?', 'What is my biggest fear?',
  'What is my favourite movie?', 'Which song do I secretly love?', 'What is my comfort snack?', 'What annoys me the most?',
  'What would I do with a free day?', 'What was my first impression of you?', 'Which superpower would I pick?',
  'What is my favourite season?', 'What is my favourite thing about us?', 'Which animal am I most like?',
  'What would I order at a café?', 'What is my guilty pleasure?', 'What makes me laugh every time?', 'What do I do when I’m stressed?'
];

export function mount(el, ctx) {
  let player = ctx.online ? ctx.me : PLAYERS[0];
  let tab = 'answer';
  let Q = {}, A = {}, current = null, picked = null;
  const redraw = () => { if (tab !== 'write') draw(); };   // don't wipe a half-written question
  const offs = [db().on('knowme/q', v => { Q = v || {}; redraw(); }), db().on('knowme/ans', v => { A = v || {}; redraw(); })];
  ctx.onCleanup(() => offs.forEach(f => f()));

  const stats = guesser => {
    const answered = Object.entries(A).filter(([id, a]) => a.by === guesser && Q[id]);
    return { n: answered.length, ok: answered.filter(([, a]) => a.ok).length };
  };
  const pending = p => Object.entries(Q).filter(([id, q]) => q.a === other(p) && !A[id]).sort((a, b) => a[1].t - b[1].t);

  function draw() {
    const opp = other(player);
    const head = `${!ctx.online ? `<div class="row" style="margin-bottom:10px"><span class="muted">Who's playing now?</span>
      <div class="seg" id="who">${PLAYERS.map(p => `<button data-p="${p}" class="${p === player ? 'on' : ''}">${EMOJI[p]} ${p}</button>`).join('')}</div></div>` : ''}
      <div class="tabs">
        <button data-tab="answer" class="${tab === 'answer' ? 'on' : ''}">💭 Guess ${opp}'s answers (${pending(player).length})</button>
        <button data-tab="write" class="${tab === 'write' ? 'on' : ''}">✍️ Write about me</button>
        <button data-tab="mine" class="${tab === 'mine' ? 'on' : ''}">📋 My questions</button>
        <button data-tab="score" class="${tab === 'score' ? 'on' : ''}">🏆 Scores</button>
      </div>`;
    let body = '';
    if (tab === 'answer') {
      const list = pending(player);
      if (current && (!Q[current] || (A[current] && picked == null))) current = null;
      if (!current && list.length) current = list[0][0];
      const q = current && Q[current];
      if (!q) body = `<div class="center-col"><div class="big-emoji">💌</div><p>No new questions from ${tag(opp)} yet.</p>
        <p class="muted">Ask ${opp} to write some — or write a few about yourself!</p></div>`;
      else {
        const done = picked != null;
        body = `<div class="sa-box"><p class="muted" style="text-align:center;margin:0">${tag(opp)} asks:</p>
          <div class="km-q">${esc(q.q)}</div>
          <div class="km-opts">${q.o.map((o, i) => `<button class="km-opt ${done && i === q.c ? 'right' : ''} ${done && i === picked && i !== q.c ? 'wrong' : ''}" data-o="${i}" ${done ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
          ${done ? `<div class="center-col" style="padding-bottom:0"><b>${picked === q.c ? 'Correct! You know me so well 🥰' : `Nope! It was “${esc(q.o[q.c])}” 🙈`}</b>
            <button class="btn primary" id="nextq">${list.filter(x => x[0] !== current).length ? 'Next question ▶' : 'Done'}</button></div>` : ''}</div>`;
      }
    } else if (tab === 'write') {
      body = `<div class="sa-box"><p class="muted" style="margin-top:0">Write a question about <b>yourself</b> with 4 answers — tick the true one. ${opp} will try to guess!</p>
        <div class="sugg">${SUGGEST.map(s => `<button data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
        <div class="field"><label>Question</label><input id="kq" maxlength="140" placeholder="What is my favourite…?"></div>
        ${[0, 1, 2, 3].map(i => `<div class="field opt-row"><input type="radio" name="kc" value="${i}" ${i === 0 ? 'checked' : ''} title="correct answer"><input type="text" id="ko${i}" maxlength="80" placeholder="Answer ${i + 1}${i === 0 ? ' (tick the correct one)' : ''}"></div>`).join('')}
        <div class="row"><button class="btn primary" id="ksave">Save question 💌</button></div></div>`;
    } else if (tab === 'mine') {
      const mine = Object.entries(Q).filter(([, q]) => q.a === player).sort((a, b) => b[1].t - a[1].t);
      body = mine.length ? `<ul class="qlist">${mine.map(([id, q]) => {
        const a = A[id];
        const st = !a ? '<span class="muted">not answered yet</span>' : a.ok ? `${tag(opp)} got it ✅` : `${tag(opp)} guessed “${esc(q.o[a.ch])}” ❌`;
        return `<li><span><b>${esc(q.q)}</b><br><small class="muted">✓ ${esc(q.o[q.c])}</small></span><span style="text-align:right">${st}<br><button class="btn small ghost" data-del="${id}">🗑</button></span></li>`;
      }).join('')}</ul>` : `<p class="muted" style="text-align:center">You haven't written any questions yet.</p>`;
    } else {
      const sm = stats('Majkel'), sj = stats('Justina');
      const pct = s => s.n ? Math.round(s.ok / s.n * 100) + '%' : '–';
      body = `<div class="sa-box"><div class="sa-vs">
        <div><div class="muted">Majkel knows Justina</div><div class="num pm">${pct(sm)}</div><small>${sm.ok}/${sm.n} right</small></div><div>💞</div>
        <div><div class="muted">Justina knows Majkel</div><div class="num pj">${pct(sj)}</div><small>${sj.ok}/${sj.n} right</small></div></div></div>
        <p class="muted" style="text-align:center">${sm.n && sj.n ? (sm.ok / sm.n === sj.ok / sj.n ? 'Perfectly matched 🥰' : `${(sm.ok / sm.n > sj.ok / sj.n) ? 'Majkel' : 'Justina'} is ahead!`) : 'Answer more questions to compare!'}</p>`;
    }
    el.innerHTML = `<div class="game-area"><div class="km">${head}${body}</div></div>`;
  }

  el.addEventListener('click', async e => {
    const t = e.target;
    const p = t.closest('[data-p]'); if (p) { player = p.dataset.p; current = null; picked = null; draw(); return; }
    const tb = t.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; picked = null; current = null; draw(); return; }
    const s = t.closest('[data-s]'); if (s) { el.querySelector('#kq').value = s.dataset.s; el.querySelector('#ko0').focus(); return; }
    const o = t.closest('[data-o]');
    if (o && current && picked == null) {
      const q = Q[current]; picked = +o.dataset.o;
      const ok = picked === q.c;
      if (ok) celebrate(14);
      await db().set(`knowme/ans/${current}`, { by: player, ch: picked, ok, t: db().now() });
      draw(); return;
    }
    if (t.id === 'nextq') { current = null; picked = null; draw(); return; }
    if (t.id === 'ksave') {
      const q = el.querySelector('#kq').value.trim();
      const opts = [0, 1, 2, 3].map(i => el.querySelector('#ko' + i).value.trim());
      const c = +el.querySelector('input[name=kc]:checked').value;
      if (!q || opts.some(x => !x)) { toast('Fill in the question and all 4 answers 💕'); return; }
      db().push('knowme/q', { a: player, q, o: opts, c, t: db().now() });
      toast('Saved! 💌'); draw(); return;
    }
    const d = t.closest('[data-del]');
    if (d && await confirmBox('Delete this question?')) { db().remove(`knowme/q/${d.dataset.del}`); db().remove(`knowme/ans/${d.dataset.del}`); }
  });
  draw();
}
