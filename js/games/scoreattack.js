import { db } from '../db.js';
import { PLAYERS, other, tag, EMOJI, settings, today, rngFrom, uid, recordScore, celebrate, timeAgo } from '../core.js';

/*
 game = {
   unit: 'points',
   rules: 'html',
   options: [{ key, label, values: [[value, label], ...] }],
   board(opts) -> leaderboard id,
   play(area, rng, opts, done(score)) -> cleanup fn
 }
*/
export function mountScoreAttack(el, ctx, game) {
  const opts = {};
  for (const o of game.options || []) opts[o.key] = settings.get(`${ctx.game.id}-${o.key}`, o.values[0][0]);
  let cleanupPlay = null, offs = [];
  const stopPlay = () => { if (cleanupPlay) { cleanupPlay(); cleanupPlay = null; } };
  ctx.onCleanup(() => { stopPlay(); offs.forEach(f => f()); });

  el.innerHTML = `<div class="game-status" id="sas"></div><div class="game-area" id="saa"></div>`;
  const status = el.querySelector('#sas'), area = el.querySelector('#saa');
  const board = () => game.board ? game.board(opts) : ctx.game.id;
  const unit = game.unit || 'points';

  const optionsHtml = () => (game.options || []).map(o => `
    <div class="seg" data-opt="${o.key}">${o.values.map(([v, l]) => `<button data-v="${v}" class="${opts[o.key] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`).join('');
  const bindOptions = rerender => area.querySelectorAll('[data-opt]').forEach(seg => seg.onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    opts[seg.dataset.opt] = b.dataset.v; settings.put(`${ctx.game.id}-${seg.dataset.opt}`, b.dataset.v); rerender();
  });

  const runPlay = (seed, onDone) => {
    stopPlay();
    area.innerHTML = '';
    const holder = document.createElement('div');
    holder.style.width = '100%'; holder.style.display = 'flex'; holder.style.flexDirection = 'column'; holder.style.alignItems = 'center';
    area.appendChild(holder);
    let finished = false;
    cleanupPlay = game.play(holder, rngFrom(seed), { ...opts }, score => {
      if (finished) return; finished = true;
      setTimeout(() => { stopPlay(); onDone(score); }, 700);
    }) || null;
  };

  // ---------------- leaderboard ----------------
  let scores = [];
  const watchBoard = () => {
    offs.forEach(f => f()); offs = [];
    offs.push(db().on(`scores/${board()}`, v => { scores = Object.values(v || {}); const lb = area.querySelector('#lb'); if (lb) lb.innerHTML = leaderboardHtml(); }));
  };
  const best = p => Math.max(0, ...scores.filter(s => s.p === p).map(s => s.s));
  const leaderboardHtml = () => {
    const top = [...scores].sort((a, b) => b.s - a.s).slice(0, 5);
    return `<div class="sa-vs"><div><div class="muted">Majkel's best</div><div class="num pm">${best('Majkel') || '–'}</div></div><div>🏆</div>
      <div><div class="muted">Justina's best</div><div class="num pj">${best('Justina') || '–'}</div></div></div>
      ${top.length ? `<ul class="toplist">${top.map((s, i) => `<li><span>${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${tag(s.p)}</span><span><b>${s.s}</b> ${unit} <span class="muted">· ${timeAgo(s.t)}</span></span></li>`).join('')}</ul>` : ''}`;
  };

  // ---------------- TOGETHER ----------------
  if (!ctx.online) {
    let first = PLAYERS[Math.random() < 0.5 ? 0 : 1];
    const setup = () => {
      status.innerHTML = 'Same challenge for both — highest score wins!';
      area.innerHTML = `<div class="sa-panel">
        <div class="sa-box center-col">${game.rules}${optionsHtml()}
          <button class="btn primary big" id="go">${EMOJI[first]} ${first} goes first ▶</button>
          <button class="btn small ghost" id="swap">⇄ Let ${other(first)} start</button></div>
        <div class="sa-box" id="lb">${leaderboardHtml()}</div></div>`;
      bindOptions(() => { watchBoard(); setup(); });
      area.querySelector('#swap').onclick = () => { first = other(first); setup(); };
      area.querySelector('#go').onclick = () => round();
    };
    const round = () => {
      const seed = uid(), order = [first, other(first)], res = {};
      const turn = idx => {
        const p = order[idx];
        status.innerHTML = `${tag(p)}'s turn`;
        runPlay(seed, score => {
          res[p] = score;
          recordScore(board(), p, score);
          if (idx === 0) {
            status.innerHTML = '';
            area.innerHTML = `<div class="cover"><div class="big-emoji">${EMOJI[p]}</div><h2>${tag(p)} scored ${score} ${unit}!</h2>
              <p class="muted">Pass to ${order[1]} — same challenge, can you beat it?</p>
              <button class="btn primary big" id="next">${EMOJI[order[1]]} ${order[1]}, go! ▶</button></div>`;
            area.querySelector('#next').onclick = () => turn(1);
          } else {
            const [a, b] = order, w = res[a] === res[b] ? null : (res[a] > res[b] ? a : b);
            ctx.record({ winner: w, detail: `${res.Majkel}–${res.Justina} ${unit}`, scores: res });
            if (w) celebrate();
            status.innerHTML = w ? `${tag(w)} wins! 🎉` : `A tie! 🤝`;
            area.innerHTML = `<div class="sa-panel"><div class="sa-box"><div class="sa-vs">
              <div><div>${tag('Majkel')}</div><div class="num pm">${res.Majkel}</div></div><div>vs</div>
              <div><div>${tag('Justina')}</div><div class="num pj">${res.Justina}</div></div></div></div>
              <div class="row"><button class="btn primary" id="again">Play again</button></div>
              <div class="sa-box" id="lb">${leaderboardHtml()}</div></div>`;
            first = other(first);
            area.querySelector('#again').onclick = setup;
          }
        });
      };
      turn(0);
    };
    watchBoard(); setup();
    return;
  }

  // ---------------- ONLINE ----------------
  const me = ctx.me, opp = other(me);
  let daily = {}, dailyOff = null;
  const dailyPath = () => `daily/${board()}/${today()}`;
  const watchDaily = () => {
    if (dailyOff) dailyOff();
    dailyOff = db().on(dailyPath(), v => { daily = v || {}; if (area.querySelector('#home')) home(); });
  };
  ctx.onCleanup(() => dailyOff && dailyOff());

  let flashMsg = '';
  const home = flash => {
    if (flash !== undefined) flashMsg = flash;
    const mine = daily[me], theirs = daily[opp];
    status.innerHTML = flashMsg;
    const theirTxt = theirs == null ? '<span class="muted">not played yet</span>'
      : mine == null ? '<b>done ✓</b> <span class="muted">(play to reveal!)</span>' : `<b class="num ${opp === 'Majkel' ? 'pm' : 'pj'}">${theirs}</b>`;
    let verdict = '';
    if (mine != null && theirs != null) verdict = mine === theirs ? 'Tied today 🤝' : `${tag(mine > theirs ? me : opp)} wins today's challenge!`;
    area.innerHTML = `<div class="sa-panel" id="home">
      <div class="sa-box center-col">${game.rules}${optionsHtml()}</div>
      <div class="sa-box">
        <h3 style="margin:0 0 8px;text-align:center">📅 Today's challenge <small class="muted">same puzzle for both of you</small></h3>
        <div class="sa-vs"><div><div>${tag(me)}</div><div>${mine == null ? '<span class="muted">not played yet</span>' : `<b class="num ${me === 'Majkel' ? 'pm' : 'pj'}">${mine}</b>`}</div></div><div>vs</div><div><div>${tag(opp)}</div><div>${theirTxt}</div></div></div>
        ${verdict ? `<p style="text-align:center;font-weight:700">${verdict}</p>` : ''}
        <div class="row" style="margin-top:10px">
          <button class="btn primary" id="daily" ${mine != null ? 'disabled' : ''}>${mine != null ? 'Done for today ✓' : "▶ Play today's challenge"}</button>
          <button class="btn" id="practice">🎲 Practice round</button>
        </div>
      </div>
      <div class="sa-box" id="lb">${leaderboardHtml()}</div></div>`;
    bindOptions(() => { watchBoard(); watchDaily(); home(); });
    area.querySelector('#daily').onclick = () => {
      status.innerHTML = `Today's challenge — good luck ${EMOJI[me]}`;
      runPlay(`${board()}-${today()}`, async score => {
        await db().set(`${dailyPath()}/${me}`, score);
        recordScore(board(), me, score);
        const t = (await db().get(dailyPath())) || {};
        let msg = `You scored ${score} ${unit}!`;
        if (t[opp] != null) {
          const w = score === t[opp] ? null : score > t[opp] ? me : opp;
          ctx.record({ winner: w, detail: `daily ${t.Majkel}–${t.Justina} ${unit}`, scores: { Majkel: t.Majkel, Justina: t.Justina } });
          if (w === me) { celebrate(); msg += ' You beat ' + opp + ' today! 🎉'; } else if (w) msg += ` ${opp} wins today 😢`; else msg += ` Tied with ${opp} 🤝`;
        } else msg += ` Waiting for ${opp} to play…`;
        home(msg);
      });
    };
    area.querySelector('#practice').onclick = () => {
      status.innerHTML = 'Practice round';
      runPlay(uid(), score => {
        const pb = score > best(me);
        recordScore(board(), me, score);
        if (pb && score > 0) celebrate(20);
        home(`You scored ${score} ${unit}${pb && score > 0 ? ' — new personal best! 🎉' : ''}`);
      });
    };
  };
  watchBoard(); watchDaily(); home();
}
