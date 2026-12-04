import { setupTurnGame, baseTurnState, turnStatus, other, tag, PLAYERS } from '../core.js';

const S = 10, SHIPS = [5, 4, 3, 3, 2];

function randomFleet() {
  for (let attempt = 0; attempt < 200; attempt++) {
    const taken = new Set(), fleet = [];
    let ok = true;
    for (const len of SHIPS) {
      let placed = false;
      for (let t = 0; t < 300 && !placed; t++) {
        const horiz = Math.random() < 0.5;
        const r = Math.floor(Math.random() * (horiz ? S : S - len + 1));
        const c = Math.floor(Math.random() * (horiz ? S - len + 1 : S));
        const cells = Array.from({ length: len }, (_, k) => horiz ? r * S + c + k : (r + k) * S + c);
        // no overlap and no touching
        const bad = cells.some(i => {
          const rr = Math.floor(i / S), cc = i % S;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const r2 = rr + dr, c2 = cc + dc;
            if (r2 >= 0 && r2 < S && c2 >= 0 && c2 < S && taken.has(r2 * S + c2)) return true;
          }
          return false;
        });
        if (!bad) { cells.forEach(i => taken.add(i)); fleet.push(cells); placed = true; }
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return fleet;
  }
}

const shipAt = (fleet, i) => fleet ? fleet.find(sh => sh.includes(i)) : null;
const isSunk = (ship, shots) => ship.every(i => shots.includes(i));

export function mount(el, ctx) {
  let draft = randomFleet();
  let revealed = null;   // together: who is currently looking
  let afterShot = null;  // together: shooter still looking at their result
  let st = null;

  const grid = (st, defender, shooter, { target = false, small = false, showShips = false, fleetOverride = null } = {}) => {
    const fleet = fleetOverride || st.fleets[defender];
    const shots = st && st.shots ? st.shots[shooter] || [] : [];
    const last = st && st.lastShot && st.lastShot.by === shooter ? st.lastShot.i : -1;
    let h = `<div class="sea-grid ${target ? 'target' : ''} ${small ? 'small' : ''}">`;
    for (let i = 0; i < S * S; i++) {
      const ship = shipAt(fleet, i);
      let cls = 'unk';
      if (shots.includes(i)) cls = ship ? (isSunk(ship, shots) ? 'sunk' : 'hit') : 'miss';
      else if (ship && showShips) cls = 'ship';
      h += `<button class="sea-cell ${cls} ${i === last ? 'fresh' : ''}" ${target && cls === 'unk' ? `data-i="${i}"` : ''}></button>`;
    }
    return h + '</div>';
  };
  const board = (title, inner) => `<div class="sea-board"><h3>${title}</h3>${inner}</div>`;
  const shotMsg = s => {
    const ls = s.lastShot; if (!ls) return '';
    return ls.sunk ? '🔥 Sunk a ship!' : ls.hit ? '💥 Hit!' : '🌊 Miss…';
  };

  const fire = i => ctx.move(s => {
    if (s.phase !== 'battle' || s.over || s.turn !== ctx.actor(s)) return null;
    const me = s.turn, opp = other(me);
    if (s.shots[me].includes(i)) return null;
    s.shots[me].push(i);
    const ship = shipAt(s.fleets[opp], i);
    s.lastShot = { by: me, i, hit: !!ship, sunk: !!ship && isSunk(ship, s.shots[me]) };
    if (s.fleets[opp].every(sh => isSunk(sh, s.shots[me]))) {
      s.over = true; s.winner = me;
      s.detail = `${s.shots[me].length} shots`;
    } else s.turn = opp;
    return s;
  }).then(ns => { if (ns && !ctx.online && !ns.over) afterShot = { by: ns.lastShot.by }; if (ns) render(ns); });

  const placeUI = (who) => `
    <p class="muted">Your fleet: 5 ships, they can't touch. Shuffle until you like it.</p>
    ${board(`${tag(who)}'s fleet`, grid(null, who, null, { showShips: true, fleetOverride: draft }))}
    <div class="row" style="margin-top:12px"><button class="btn" data-act="shuffle">🔀 Shuffle</button><button class="btn primary" data-act="ready">Ready ✓</button></div>`;

  const cover = (who, text, btn) => `<div class="cover"><div class="big-emoji">🙈</div>
    <h2>${text}</h2><p class="muted">${who === 'Majkel' ? 'Justina' : 'Majkel'}, no peeking!</p>
    <button class="btn primary big" data-act="reveal" data-who="${who}">${btn}</button></div>`;

  let area, status;
  function render(s) {
    st = s;
    if (!s) return;
    const fleets = s.fleets;
    // ---------- placement ----------
    if (s.phase === 'place') {
      if (ctx.online) {
        const me = ctx.me;
        if (!fleets[me]) { status.innerHTML = 'Place your ships ⚓'; area.innerHTML = placeUI(me); }
        else { status.innerHTML = `Waiting for ${tag(other(me))} to place ships…`; area.innerHTML = board('Your fleet', grid(s, me, other(me), { showShips: true })); }
      } else {
        const placer = !fleets[s.first] ? s.first : other(s.first);
        status.innerHTML = `${tag(placer)} places ships`;
        area.innerHTML = revealed === placer ? placeUI(placer) : cover(placer, `${placer}, place your ships`, `I'm ${placer} — show me`);
      }
      return;
    }
    // ---------- battle / over ----------
    if (s.over) {
      status.innerHTML = turnStatus(s, ctx);
      const v = ctx.online ? ctx.me : s.winner;
      area.innerHTML = `<div class="sea-wrap">
        ${board(`${tag(other(v))}'s waters`, grid(s, other(v), v, { showShips: true }))}
        ${board(`${tag(v)}'s waters`, grid(s, v, other(v), { showShips: true }))}</div>`;
      return;
    }
    let viewer;
    if (ctx.online) viewer = ctx.me;
    else if (afterShot) viewer = afterShot.by;
    else if (revealed === s.turn) viewer = s.turn;
    else {
      status.innerHTML = `${tag(s.turn)}'s turn`;
      area.innerHTML = cover(s.turn, `Pass the device to ${s.turn}`, `I'm ${s.turn} — show my boards`);
      return;
    }
    const canFire = ctx.online ? s.turn === ctx.me : !afterShot;
    const msg = shotMsg(s);
    status.innerHTML = ctx.online
      ? `${msg ? msg + ' · ' : ''}${s.turn === ctx.me ? 'Your turn — fire! 🎯' : `Waiting for ${tag(s.turn)}…`}`
      : afterShot ? msg : `${tag(viewer)}, fire! 🎯`;
    area.innerHTML = `<div class="sea-wrap">
      ${board(`🎯 ${tag(other(viewer))}'s waters`, grid(s, other(viewer), viewer, { target: canFire }))}
      ${board(`⚓ Your fleet`, grid(s, viewer, other(viewer), { showShips: true, small: true }))}</div>
      ${afterShot ? `<div class="row" style="margin-top:14px"><button class="btn primary" data-act="pass">Done — pass to ${other(viewer)} ➜</button></div>` : ''}`;
  }

  const ui = setupTurnGame(el, ctx, {
    intro: `<p class="muted">Hide your fleet, then take turns firing. Sink all 5 ships to win!</p>`,
    newGame: prev => { draft = randomFleet(); revealed = null; afterShot = null;
      return { ...baseTurnState(prev), phase: 'place', fleets: { Majkel: null, Justina: null }, shots: { Majkel: [], Justina: [] }, lastShot: null }; },
    render: (s, a, stt) => { area = a; status = stt; render(s); }
  });

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-act], [data-i]');
    if (!b || !st) return;
    const act = b.dataset.act;
    if (act === 'shuffle') { draft = randomFleet(); render(st); }
    else if (act === 'reveal') { revealed = b.dataset.who; render(st); }
    else if (act === 'pass') { afterShot = null; revealed = null; render(st); }
    else if (act === 'ready') {
      const who = ctx.online ? ctx.me : (!st.fleets[st.first] ? st.first : other(st.first));
      const fleet = draft;
      draft = randomFleet(); revealed = null;
      ctx.sync.update(s => {
        if (!s || s.phase !== 'place' || s.fleets[who]) return null;
        s.fleets[who] = fleet;
        if (PLAYERS.every(p => s.fleets[p])) s.phase = 'battle';
        return s;
      });
    } else if (b.dataset.i !== undefined) fire(+b.dataset.i);
  });
}
