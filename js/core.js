import { db } from './db.js';

export const PLAYERS = ['Majkel', 'Justina'];
export const EMOJI = { Majkel: '💙', Justina: '💗' };
export const other = p => (p === PLAYERS[0] ? PLAYERS[1] : PLAYERS[0]);
export const pcls = p => (p === 'Majkel' ? 'pm' : p === 'Justina' ? 'pj' : '');
export const tag = p => `<span class="ptag ${pcls(p)}">${p} ${EMOJI[p] || ''}</span>`;

// ---------- settings ----------
export const settings = {
  // per-tab value first (lets two tabs be two different players), then the remembered one
  get mode() { return sessionStorage.getItem('mg-mode') || localStorage.getItem('mg-mode'); },
  set mode(v) { sessionStorage.setItem('mg-mode', v); localStorage.setItem('mg-mode', v); },
  get me() { return sessionStorage.getItem('mg-me') || localStorage.getItem('mg-me'); },
  set me(v) { sessionStorage.setItem('mg-me', v); localStorage.setItem('mg-me', v); },
  get(k, d) { const v = localStorage.getItem('mg-opt-' + k); return v == null ? d : v; },
  put(k, v) { localStorage.setItem('mg-opt-' + k, v); }
};

// ---------- helpers ----------
export const uid = () => Math.random().toString(36).slice(2, 10);
export const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export function today(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function hashStr(s) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return (h >>> 0);
}
export function rngFrom(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hashStr(String(seed));
  const f = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = n => Math.floor(f() * n);
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  return f;
}
export function timeAgo(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : d + ' days ago';
}

// ---------- UI bits ----------
export function toast(msg, ms = 2200) {
  let box = document.getElementById('toasts');
  const t = document.createElement('div');
  t.className = 'toast'; t.innerHTML = msg;
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

export function modal({ title = '', html = '', buttons = [{ label: 'OK', value: true, cls: 'primary' }], dismiss = true }) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal card pop">${title ? `<h2>${title}</h2>` : ''}<div class="modal-body">${html}</div>
      <div class="modal-btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
    const close = v => { wrap.remove(); resolve(v); };
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-i]');
      if (b) close(buttons[+b.dataset.i].value);
      else if (dismiss && e.target === wrap) close(null);
    });
    document.body.appendChild(wrap);
  });
}
export const confirmBox = (text, yes = 'Yes', no = 'Cancel') =>
  modal({ html: `<p>${text}</p>`, buttons: [{ label: no, value: false, cls: 'ghost' }, { label: yes, value: true, cls: 'primary' }] });

export function celebrate(n = 36) {
  const layer = document.createElement('div');
  layer.className = 'confetti';
  const bits = ['💗', '💙', '💕', '✨', '💖', '🌸', '⭐'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span');
    s.textContent = bits[i % bits.length];
    s.style.left = Math.random() * 100 + 'vw';
    s.style.animationDelay = Math.random() * 0.6 + 's';
    s.style.fontSize = 16 + Math.random() * 22 + 'px';
    s.style.setProperty('--drift', (Math.random() * 120 - 60) + 'px');
    layer.appendChild(s);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3200);
}

// ---------- results & scores ----------
export function recordResult({ game, mode, winner = null, coop = false, detail = '', scores = null }) {
  const entry = { g: game, m: mode, w: winner || '', c: coop ? 1 : 0, d: detail, t: db().now() };
  if (scores) entry.s = scores;
  return db().push('history', entry);
}
export function recordScore(board, player, score) {
  return db().push(`scores/${board}`, { p: player, s: score, t: db().now(), d: today() });
}

// ---------- state sync for turn games ----------
export function localSync(initial = null) {
  let state = initial; const subs = new Set();
  const emit = () => subs.forEach(c => c(state));
  return {
    get: () => state,
    subscribe(cb) { subs.add(cb); cb(state); return () => subs.delete(cb); },
    async set(s) { state = clone(s); emit(); },
    async update(fn) {
      const n = fn(clone(state));
      if (!n) return null;
      state = n; emit(); return clone(state);
    },
    destroy() { subs.clear(); }
  };
}

export function roomSync(roomId) {
  const path = `rooms/${roomId}/s`;
  let state = null, loaded = false; const subs = new Set();
  const off = db().on(path, v => {
    loaded = true;
    try { state = v ? JSON.parse(v) : null; } catch { state = null; }
    subs.forEach(c => c(state));
  });
  return {
    get: () => state,
    subscribe(cb) { subs.add(cb); if (loaded) cb(state); return () => subs.delete(cb); },
    set(s) { return db().set(path, JSON.stringify(s)); },
    async update(fn) {
      const res = await db().transaction(path, cur => {
        if (cur == null) return null;
        const n = fn(JSON.parse(cur));
        if (!n) return; // abort
        return JSON.stringify(n);
      });
      return res ? JSON.parse(res) : null;
    },
    destroy() { off(); subs.clear(); }
  };
}

// Context handed to every game
export function makeCtx(game, mode, me) {
  const online = mode === 'online';
  const cleanups = [];
  const ctx = {
    game, mode, online, me: online ? me : null, players: PLAYERS,
    roomPath: `rooms/${game.id}`,
    sync: online ? roomSync(game.id) : localSync(null),
    onCleanup(fn) { cleanups.push(fn); },
    cleanup() { cleanups.splice(0).reverse().forEach(f => { try { f(); } catch (e) { console.error(e); } }); ctx.sync.destroy(); },
    // whose action is this client allowed to take for state s
    actor(s) { return online ? me : s.turn; },
    myTurn(s) { return !!s && !s.over && (!online || s.turn === me); },
    record(r) { return recordResult({ game: game.id, mode, ...r }); },
    // apply a move; record the result once, by the client that ended the game
    async move(fn) {
      let wasOver = true;
      const st = await ctx.sync.update(s => { if (!s) return null; wasOver = !!s.over; return fn(s); });
      if (st && st.over && !wasOver) ctx.record({ winner: st.winner || null, detail: st.detail || '' });
      return st;
    }
  };
  return ctx;
}

// ---------- shared frame for turn-based games ----------
export function nextFirst(prev) {
  return prev && prev.first ? other(prev.first) : PLAYERS[Math.random() < 0.5 ? 0 : 1];
}
export function baseTurnState(prev) {
  const first = nextFirst(prev);
  return { id: uid(), first, turn: first, over: false, winner: null };
}
export function turnStatus(st, ctx) {
  if (st.over) return st.winner ? `${tag(st.winner)} wins! 🎉` : `It's a draw 🤝`;
  if (ctx.online) return st.turn === ctx.me ? `Your turn! ${EMOJI[ctx.me]}` : `Waiting for ${tag(st.turn)}…`;
  return `${tag(st.turn)}'s turn`;
}
export function setupTurnGame(el, ctx, { newGame, render, startLabel = 'Start game', intro = '' }) {
  el.innerHTML = `<div class="game-status"></div><div class="game-area"></div>
    <div class="game-actions"><button class="btn ghost" data-act="new">↻ New game</button></div>`;
  const status = el.querySelector('.game-status');
  const area = el.querySelector('.game-area');
  const start = () => ctx.sync.set(newGame(ctx.sync.get()));
  el.querySelector('[data-act=new]').onclick = async () => {
    const s = ctx.sync.get();
    if (s && !s.over && !(await confirmBox('Start a new game? The current one will be lost.'))) return;
    start();
  };
  let celebrated = null, first = true;
  const unsub = ctx.sync.subscribe(st => {
    if (!st) {
      status.innerHTML = '';
      area.innerHTML = `<div class="center-col">${intro}<button class="btn primary big" data-start>${startLabel}</button></div>`;
      area.querySelector('[data-start]').onclick = start;
      first = false;
      return;
    }
    if (first && st.over) celebrated = st.id;
    first = false;
    render(st, area, status);
    if (st.over && celebrated !== st.id) {
      celebrated = st.id;
      if (st.winner) { celebrate(); }
    }
  });
  ctx.onCleanup(unsub);
  return { start, area, status };
}
