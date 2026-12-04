import { db } from '../db.js';
import { other, tag, EMOJI, celebrate, uid, PLAYERS, confirmBox } from '../core.js';

const TARGET = 3;
const randDelay = () => 1500 + Math.random() * 3000;

export function mount(el, ctx) {
  if (ctx.online) return mountOnline(el, ctx);
  return mountTogether(el, ctx);
}

/* ---------------- Together: two pads on one screen ---------------- */
function mountTogether(el, ctx) {
  let score = { Majkel: 0, Justina: 0 }, phase = 'idle', goTime = 0, timer = null, msg = 'Tap here to start';
  el.innerHTML = `
    <div class="game-status" id="rs"></div>
    <div class="game-area">
      <div class="react">
        <button class="react-pad pj flip" data-p="Justina">Justina 💗<br><small>tap here · key L</small></button>
        <div class="react-center" id="rc"></div>
        <button class="react-pad pm" data-p="Majkel">Majkel 💙<br><small>tap here · key A</small></button>
      </div>
    </div>`;
  const rc = el.querySelector('#rc'), rs = el.querySelector('#rs');
  const draw = () => {
    rs.innerHTML = `<span class="pm">Majkel ${score.Majkel}</span> : <span class="pj">${score.Justina} Justina</span> <span class="muted">· first to ${TARGET}</span>`;
    rc.className = 'react-center ' + ({ wait: 'wait', go: 'go', early: 'early' }[phase] || '');
    rc.innerHTML = phase === 'wait' ? 'Wait for it… ⏳' : phase === 'go' ? 'TAP! ⚡' : msg;
  };
  const point = (p, text) => {
    score[p]++;
    if (score[p] >= TARGET) {
      phase = 'over'; msg = `${tag(p)} wins the duel! 🎉<br><button class="btn small primary" id="again">Play again</button>`;
      ctx.record({ winner: p, detail: `${score[p]}–${score[other(p)]}` });
      celebrate();
    } else {
      phase = 'result'; msg = text;
      timer = setTimeout(startRound, 1800);
    }
    draw();
  };
  const startRound = () => {
    clearTimeout(timer);
    phase = 'wait'; draw();
    timer = setTimeout(() => { phase = 'go'; goTime = performance.now(); draw(); }, randDelay());
  };
  const tap = p => {
    if (phase === 'wait') { clearTimeout(timer); point(other(p), `${tag(p)} jumped too early! 😬 Point to ${tag(other(p))}`); }
    else if (phase === 'go') { const ms = Math.round(performance.now() - goTime); point(p, `${tag(p)} was faster — ${ms} ms ⚡`); }
  };
  el.addEventListener('pointerdown', e => {
    const pad = e.target.closest('[data-p]');
    if (pad) { e.preventDefault(); tap(pad.dataset.p); return; }
    if (e.target.id === 'again') { score = { Majkel: 0, Justina: 0 }; startRound(); return; }
    if (e.target.closest('#rc') && phase === 'idle') startRound();
  });
  const onKey = e => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'a') tap('Majkel');
    else if (k === 'l') tap('Justina');
    else if ((k === ' ' || k === 'enter') && phase === 'idle') startRound();
  };
  window.addEventListener('keydown', onKey);
  ctx.onCleanup(() => { clearTimeout(timer); window.removeEventListener('keydown', onKey); });
  draw();
}

/* ---------------- Online: synced signal, local timing ---------------- */
function mountOnline(el, ctx) {
  const me = ctx.me, opp = other(me);
  let st = null, myRound = -1, myMatch = null, phase = 'idle', timers = [], tapsOff = null, taps = {};
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  el.innerHTML = `<div class="game-status" id="rs"></div>
    <div class="game-area"><div class="react"><div class="react-center" id="rmsg"></div>
    <button class="react-single" id="rpad"></button></div></div>
    <div class="game-actions"><button class="btn ghost" id="rnew">↻ New match</button></div>`;
  const rs = el.querySelector('#rs'), pad = el.querySelector('#rpad'), rmsg = el.querySelector('#rmsg');

  const newMatch = () => ctx.sync.set({ id: uid(), host: me, round: 1, goAt: db().now() + 3000 + Math.random() * 2500, score: { Majkel: 0, Justina: 0 }, last: null, over: false, winner: null });

  function draw() {
    if (!st) {
      rs.innerHTML = '';
      rmsg.innerHTML = `Both of you open this game, then start. First to ${TARGET} points wins.`;
      pad.className = 'react-single'; pad.innerHTML = '▶ Start match';
      return;
    }
    rs.innerHTML = `<span class="pm">Majkel ${st.score.Majkel}</span> : <span class="pj">${st.score.Justina} Justina</span> <span class="muted">· first to ${TARGET}</span>`;
    rmsg.innerHTML = st.over ? `${tag(st.winner)} wins the duel! 🎉` : st.last ? st.last.text : `Get ready… wait for green!`;
    const cls = { wait: 'wait', go: 'go', early: 'early' }[phase] || '';
    pad.className = 'react-single ' + cls;
    pad.innerHTML = st.over ? '▶ Rematch' : phase === 'wait' ? 'Wait for it… ⏳' : phase === 'go' ? 'TAP! ⚡'
      : phase === 'early' ? 'Too early! 😬' : phase === 'tapped' ? `${taps[me] > 0 ? taps[me] + ' ms' : '…'}<br><small>waiting for ${opp}</small>` : 'Get ready…';
  }

  function resolveIfHost(force) {
    if (!st || st.over || st.host !== me) return;
    const round = st.round;
    const a = taps.Majkel, b = taps.Justina;
    let winner = null, text = null;
    const fs = p => taps[p] === -1;
    if (fs('Majkel') && fs('Justina')) text = 'Both jumped too early 😅 replay!';
    else if (fs('Majkel') || fs('Justina')) { const bad = fs('Majkel') ? 'Majkel' : 'Justina'; winner = other(bad); text = `${tag(bad)} jumped too early! Point to ${tag(winner)}`; }
    else if (a > 0 && b > 0) { winner = a <= b ? 'Majkel' : 'Justina'; text = `${tag(winner)} wins the round: ${Math.min(a, b)} vs ${Math.max(a, b)} ms`; }
    else if (force === 'late' && (a > 0 || b > 0)) { winner = a > 0 ? 'Majkel' : 'Justina'; text = `${tag(winner)} wins the round (${taps[winner]} ms)`; }
    else if (force === 'none') text = 'Nobody tapped 😴 replay!';
    if (!text) return;
    ctx.move(s => {
      if (!s || s.round !== round || s.over) return null;
      if (winner) s.score[winner]++;
      s.last = { text };
      if (winner && s.score[winner] >= TARGET) { s.over = true; s.winner = winner; s.detail = `${s.score[winner]}–${s.score[other(winner)]}`; }
      else { s.round++; s.goAt = db().now() + 2200 + randDelay(); }
      return s;
    });
  }

  function setupRound() {
    clearTimers();
    if (tapsOff) tapsOff();
    taps = {};
    myRound = st.round;
    const wait = st.goAt - db().now();
    phase = wait > 0 ? 'wait' : 'go';
    timers.push(setTimeout(() => { if (phase === 'wait') { phase = 'go'; draw(); } }, Math.max(0, wait)));
    timers.push(setTimeout(() => resolveIfHost('late'), Math.max(0, wait) + 2500));
    timers.push(setTimeout(() => resolveIfHost('none'), Math.max(0, wait) + 6000));
    tapsOff = db().on(`${ctx.roomPath}/taps/${st.id}/${st.round}`, v => { taps = v || {}; draw(); resolveIfHost(); });
  }

  const unsub = ctx.sync.subscribe(s => {
    const wasOver = st && st.over;
    st = s;
    if (!s) { clearTimers(); phase = 'idle'; draw(); return; }
    if (s.over) { clearTimers(); phase = 'idle'; if (!wasOver && myRound !== -1) celebrate(); myRound = -2; draw(); return; }
    if (s.round !== myRound || s.id !== myMatch) { myMatch = s.id; setupRound(); }
    draw();
  });

  pad.addEventListener('pointerdown', async e => {
    e.preventDefault();
    if (!st || st.over) { newMatch(); return; }
    if (phase === 'wait') { phase = 'early'; db().set(`${ctx.roomPath}/taps/${st.id}/${st.round}/${me}`, -1); draw(); }
    else if (phase === 'go') { const ms = Math.max(1, Math.round(db().now() - st.goAt)); phase = 'tapped'; taps[me] = ms; db().set(`${ctx.roomPath}/taps/${st.id}/${st.round}/${me}`, ms); draw(); }
  });
  el.querySelector('#rnew').onclick = async () => { if (st && !st.over && !(await confirmBox('Restart the match?'))) return; newMatch(); };
  ctx.onCleanup(() => { clearTimers(); if (tapsOff) tapsOff(); unsub(); });
  draw();
}
