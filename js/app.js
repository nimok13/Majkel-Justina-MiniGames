import { initDB, db, isFirebaseConfigured } from './db.js';
import { PLAYERS, EMOJI, other, tag, settings, makeCtx, esc, timeAgo, pcls, toast } from './core.js';
import { GAMES, CATEGORIES, gameById } from './games/index.js';

const app = document.getElementById('app');
const header = document.getElementById('header');
let current = null;          // running game ctx
let historyCache = [];
let presence = {};
let presenceLoaded = false;

function mode() { return settings.mode; }
const connected = () => db() && db().kind === 'firebase';
const offlineNote = () => isFirebaseConfigured
  ? `<p class="note">⚠️ Couldn't reach the online server, so online play and shared scores won't sync right now. Check your internet connection and refresh the page.</p>`
  : `<p class="note">⚠️ Online sync isn't set up yet, so "Online" only works between tabs in this browser. See README.md to connect Firebase.</p>`;
function me() { return settings.me; }

// ---------- presence (online mode) ----------
let presenceTimer = null, presenceGame = '';
function beat() {
  if (mode() !== 'online' || !me()) return;
  db().set(`presence/${me()}`, { t: db().now(), g: presenceGame });
}
function startPresence() {
  clearInterval(presenceTimer);
  if (mode() !== 'online' || !me()) return;
  db().onDisconnectRemove(`presence/${me()}`);
  beat();
  presenceTimer = setInterval(beat, 15000);
}
function isOnline(p) { const x = presence[p]; return x && db().now() - x.t < 40000; }

// ---------- header ----------
function renderHeader() {
  const m = mode();
  if (!m) { header.innerHTML = ''; return; }
  const who = m === 'online' ? `${tag(me())}` : `<span class="chip">👫 Together</span>`;
  header.innerHTML = `
    <a href="#/games" class="logo">💞 <span>Our Little Arcade</span></a>
    <nav>
      <a href="#/stats" class="btn small ghost">🏆 Stats</a>
      <a href="#/" class="btn small ghost switch" title="Switch mode">${m === 'online' ? '🌐' : '👫'} ${m === 'online' ? esc(me()) : 'Together'} ⇄</a>
    </nav>`;
}

// ---------- screens ----------
function screenLanding() {
  app.innerHTML = `
  <section class="landing">
    <div class="hero pop">
      <div class="hero-hearts"><span>💙</span><span>💕</span><span>💗</span></div>
      <h1>Majkel <span class="amp">&</span> Justina</h1>
      <p class="sub">our little arcade of mini-games</p>
    </div>
    <div class="mode-pick">
      <button class="mode-card card" data-mode="together">
        <div class="big-emoji">👫</div><h2>Together</h2><p>One device, side by side.<br>Pass the phone or share the keyboard.</p>
      </button>
      <button class="mode-card card" data-mode="online">
        <div class="big-emoji">🌐</div><h2>Online</h2><p>Each on your own device.<br>Play live from anywhere.</p>
      </button>
    </div>
  </section>`;
  app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    settings.mode = b.dataset.mode;
    location.hash = b.dataset.mode === 'online' ? '#/who' : '#/games';
  });
}

function screenWho() {
  app.innerHTML = `
  <section class="landing">
    <h1 class="title">Who are you? 🥰</h1>
    <div class="mode-pick">
      ${PLAYERS.map(p => `<button class="mode-card card who ${pcls(p)}" data-p="${p}">
        <div class="big-emoji">${EMOJI[p]}</div><h2>${p}</h2></button>`).join('')}
    </div>
    ${!connected() ? offlineNote() : ''}
  </section>`;
  app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
    settings.me = b.dataset.p; settings.mode = 'online';
    startPresence(); location.hash = '#/games';
  });
}

function rivalry(hist, gameId) {
  const r = { Majkel: 0, Justina: 0, draws: 0 };
  for (const h of hist) {
    if (h.c || (gameId && h.g !== gameId)) continue;
    if (h.w && r[h.w] !== undefined) r[h.w]++; else r.draws++;
  }
  return r;
}

function rivalryBar(r) {
  const tot = r.Majkel + r.Justina || 1;
  const lead = r.Majkel === r.Justina ? 'All tied up 💞' : `${r.Majkel > r.Justina ? 'Majkel' : 'Justina'} is in the lead!`;
  return `<div class="rivalry card">
    <div class="riv-names"><span class="pm">Majkel 💙</span><span class="riv-score"><b class="pm">${r.Majkel}</b> : <b class="pj">${r.Justina}</b></span><span class="pj">💗 Justina</span></div>
    <div class="riv-bar"><div class="pm-bg" style="width:${r.Majkel / tot * 100}%"></div><div class="pj-bg" style="width:${r.Justina / tot * 100}%"></div></div>
    <div class="riv-lead">${lead}</div>
  </div>`;
}

function screenGames() {
  if (!mode()) { location.hash = '#/'; return; }
  if (mode() === 'online' && !me()) { location.hash = '#/who'; return; }
  const r = rivalry(historyCache);
  const opp = mode() === 'online' ? other(me()) : null;
  let presenceHtml = '';
  if (opp) {
    const p = presence[opp];
    if (isOnline(opp)) {
      const g = p.g && gameById(p.g);
      presenceHtml = `<div class="presence card on">🟢 ${tag(opp)} is online${g ? ` — playing <b>${g.emoji} ${g.name}</b> <a class="btn small primary" href="#/play/${g.id}">Join</a>` : ' right now!'}</div>`;
    } else {
      presenceHtml = `<div class="presence card">⚪ ${tag(opp)} is offline${p ? ` · last seen ${timeAgo(p.t)}` : ''}</div>`;
    }
  }
  app.innerHTML = `
    ${!connected() && mode() === 'online' ? offlineNote() : ''}
    ${presenceHtml}
    ${rivalryBar(r)}
    ${CATEGORIES.map(c => `
      <section class="cat">
        <h2>${c.name} <small>${c.blurb}</small></h2>
        <div class="grid">
          ${GAMES.filter(g => g.cat === c.id).map(g => {
            const gr = rivalry(historyCache, g.id);
            const showScore = c.id !== 'us';
            return `<a class="game-card card" href="#/play/${g.id}">
              <div class="g-emoji">${g.emoji}</div>
              <div class="g-text"><h3>${g.name}</h3><p>${g.desc}</p>
              ${showScore ? `<div class="g-score"><span class="pm">${gr.Majkel}</span> · <span class="pj">${gr.Justina}</span></div>` : ''}</div>
            </a>`;
          }).join('')}
        </div>
      </section>`).join('')}
  `;
}

async function screenPlay(id) {
  const g = gameById(id);
  if (!g) { location.hash = '#/games'; return; }
  if (!mode()) { location.hash = '#/'; return; }
  if (mode() === 'online' && !me()) { location.hash = '#/who'; return; }
  presenceGame = id; beat();
  app.innerHTML = `
    <div class="game-head">
      <a href="#/games" class="btn small ghost">← Games</a>
      <h1>${g.emoji} ${g.name}</h1>
      <span class="chip">${mode() === 'online' ? `🌐 Online · ${tag(me())}` : '👫 Together'}</span>
    </div>
    <div class="game-body card" id="game-body"><div class="center-col"><div class="spinner">💗</div></div></div>`;
  const body = document.getElementById('game-body');
  try {
    const mod = await g.load();
    if (location.hash !== `#/play/${id}`) return;
    const ctx = makeCtx(g, mode(), me());
    current = ctx;
    body.innerHTML = '';
    mod.mount(body, ctx);
  } catch (e) {
    console.error(e);
    body.innerHTML = `<p>Oops, this game failed to load 😢<br><small>${esc(e.message)}</small></p>`;
  }
}

function screenStats() {
  if (!mode()) { location.hash = '#/'; return; }
  const r = rivalry(historyCache);
  const recent = historyCache.slice(-40).reverse();
  const coop = historyCache.filter(h => h.c);
  app.innerHTML = `
    <div class="game-head"><a href="#/games" class="btn small ghost">← Games</a><h1>🏆 Stats & History</h1><span></span></div>
    ${rivalryBar(r)}
    <div class="stats-grid">
      <div class="card">
        <h2>Wins per game</h2>
        <table class="tbl"><tr><th>Game</th><th class="pm">Majkel</th><th class="pj">Justina</th><th>Draw</th></tr>
        ${GAMES.filter(g => g.cat !== 'us' || g.id === 'closeword').map(g => { const x = rivalry(historyCache, g.id);
          return `<tr><td>${g.emoji} ${g.name}</td><td class="pm">${x.Majkel}</td><td class="pj">${x.Justina}</td><td>${g.id === 'closeword' ? '—' : x.draws}</td></tr>`; }).join('')}
        </table>
        ${coop.length ? `<p class="muted">💞 Solved together in CloseWord: <b>${coop.filter(h => h.d && !h.d.startsWith('Not')).length}</b> of ${coop.length}</p>` : ''}
      </div>
      <div class="card" id="highscores"><h2>High scores</h2><div class="muted">Loading…</div></div>
      <div class="card wide">
        <h2>Recent games</h2>
        ${recent.length ? `<ul class="hist">${recent.map(h => {
          const g = gameById(h.g) || { emoji: '🎲', name: h.g };
          const res = h.c ? `💞 ${esc(h.d)}` : h.w ? `${tag(h.w)} won` : 'Draw';
          const det = !h.c && h.d ? ` <span class="muted">· ${esc(h.d)}</span>` : '';
          return `<li><span>${g.emoji} ${g.name} <span class="chip tiny">${h.m === 'online' ? '🌐' : '👫'}</span></span><span>${res}${det}</span><span class="muted">${timeAgo(h.t)}</span></li>`;
        }).join('')}</ul>` : '<p class="muted">No games yet — go play! 💕</p>'}
      </div>
    </div>`;
  loadHighScores();
}

async function loadHighScores() {
  const all = (await db().get('scores')) || {};
  const box = document.getElementById('highscores');
  if (!box) return;
  const names = { snake: '🐍 Snake', 'typing-en': '⌨️ Typing (EN)', 'typing-pl': '⌨️ Typing (PL)', sequence: '🎵 Sequence', math: '➗ Math', aim: '🎯 Aim' };
  const rows = Object.keys(names).map(k => {
    const list = Object.values(all[k] || {});
    const best = p => Math.max(0, ...list.filter(x => x.p === p).map(x => x.s));
    const bm = best('Majkel'), bj = best('Justina');
    return `<tr><td>${names[k]}</td><td class="pm ${bm > bj ? 'lead' : ''}">${bm || '–'}</td><td class="pj ${bj > bm ? 'lead' : ''}">${bj || '–'}</td></tr>`;
  });
  box.innerHTML = `<h2>High scores</h2><table class="tbl"><tr><th>Game</th><th class="pm">Majkel</th><th class="pj">Justina</th></tr>${rows.join('')}</table>`;
}

// ---------- router ----------
function route() {
  if (current) { current.cleanup(); current = null; }
  presenceGame = '';
  const h = location.hash.replace(/^#\/?/, '');
  const [page, arg] = h.split('/');
  renderHeader();
  window.scrollTo(0, 0);
  if (!page) {
    if (mode() && location.hash === '' ) { location.hash = mode() === 'online' && !me() ? '#/who' : '#/games'; return; }
    return screenLanding();
  }
  if (page === 'who') return screenWho();
  if (page === 'games') { beat(); return screenGames(); }
  if (page === 'play') return screenPlay(arg);
  if (page === 'stats') return screenStats();
  location.hash = '#/';
}

function currentPage() { return location.hash.replace(/^#\/?/, '').split('/')[0]; }

async function boot() {
  await initDB();
  db().on('history', v => {
    historyCache = Object.entries(v || {}).sort((a, b) => a[0] < b[0] ? -1 : 1).map(e => e[1]);
    const p = currentPage();
    if (p === 'games') screenGames();
    if (p === 'stats') screenStats();
  });
  db().on('presence', v => {
    const before = JSON.stringify(Object.keys(presence).filter(isOnline).map(k => [k, presence[k].g]));
    presence = v || {};
    const after = JSON.stringify(Object.keys(presence).filter(isOnline).map(k => [k, presence[k].g]));
    if (currentPage() === 'games' && before !== after) screenGames();
    // gentle nudge when the other one comes online
    if (presenceLoaded && mode() === 'online' && me()) {
      const o = other(me());
      if (!before.includes(`"${o}"`) && after.includes(`"${o}"`)) toast(`${tag(o)} just came online!`);
    }
    presenceLoaded = true;
  });
  setInterval(() => { if (currentPage() === 'games') screenGames(); }, 30000);
  window.addEventListener('hashchange', route);
  startPresence();
  route();
}
boot();
