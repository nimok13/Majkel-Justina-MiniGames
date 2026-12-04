import { db } from '../db.js';
import { other, tag, celebrate, uid, confirmBox } from '../core.js';

const W = 300, H = 480, PW = 66, PH = 10, R = 7, TARGET = 5;
const BOT_Y = H - 24, TOP_Y = 14;   // paddle top edges
const COLORS = { Majkel: '#5b8cff', Justina: '#ff5fa2' };

export function mount(el, ctx) {
  const online = ctx.online, me = ctx.me;
  const flip = online && me === 'Justina';   // everyone sees themselves at the bottom
  el.innerHTML = `
    <div class="game-status" id="ps"></div>
    <div class="canvas-wrap"><canvas class="gamecv" id="pcv"></canvas><div class="overlay" id="pov"></div></div>
    <p class="muted" style="text-align:center;font-size:.88rem">${online ? 'Drag on the field or use ← → / A D' : 'Majkel (bottom): ← → · Justina (top): A D · or drag on your half'}</p>
    ${online ? `<div class="game-actions"><button class="btn ghost" id="pnew">↻ New match</button></div>` : ''}`;
  const cv = el.querySelector('#pcv'), ov = el.querySelector('#pov'), ps = el.querySelector('#ps');
  const g = cv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.width = `min(100%, ${W * 1.2}px, calc((100vh - 260px) * ${W / H}))`;

  // world state
  const pad = { Majkel: W / 2, Justina: W / 2 };      // paddle centers
  const target = { Majkel: null, Justina: null };     // touch targets
  const keys = {};
  let ball = null, serveAt = 0, score = { Majkel: 0, Justina: 0 };
  let running = false, raf = 0, lastT = 0;
  let st = null;                // online synced meta
  let remoteBall = null;        // guest view
  const isHost = () => !online || (st && st.host === me);
  let newMatch = () => {};

  const serve = towards => {
    const dir = towards === 'Majkel' ? 1 : -1;      // Majkel is at the bottom (y grows down)
    const ang = (Math.random() * 0.8 - 0.4);
    ball = { x: W / 2, y: H / 2, vx: Math.sin(ang) * 230, vy: Math.cos(ang) * 230 * dir };
    serveAt = performance.now() + 900;
  };

  const toWorldX = clientX => {
    const r = cv.getBoundingClientRect();
    const sx = (clientX - r.left) / r.width * W;
    return flip ? W - sx : sx;
  };
  const halfOwner = clientY => {
    const r = cv.getBoundingClientRect();
    const bottom = (clientY - r.top) / r.height > 0.5;
    if (online) return me;
    return bottom ? 'Majkel' : 'Justina';
  };
  const pointers = new Map();
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = halfOwner(e.clientY); pointers.set(e.pointerId, p); target[p] = toWorldX(e.clientX); });
  cv.addEventListener('pointermove', e => { const p = pointers.get(e.pointerId); if (p) target[p] = toWorldX(e.clientX); });
  const up = e => { const p = pointers.get(e.pointerId); if (p) target[p] = null; pointers.delete(e.pointerId); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const kd = e => { keys[e.key.toLowerCase()] = true; if (['arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault(); };
  const ku = e => { keys[e.key.toLowerCase()] = false; };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  const movePaddles = dt => {
    const sp = 380 * dt;
    const ctrl = online ? { [me]: [['arrowleft', 'a'], ['arrowright', 'd']] } : { Majkel: [['arrowleft'], ['arrowright']], Justina: [['a'], ['d']] };
    for (const p in ctrl) {
      let dir = (ctrl[p][1].some(k => keys[k]) ? 1 : 0) - (ctrl[p][0].some(k => keys[k]) ? 1 : 0);
      if (online && flip) dir = -dir;
      if (dir) { pad[p] += dir * sp; target[p] = null; }
      else if (target[p] != null) { const d = target[p] - pad[p]; pad[p] += Math.sign(d) * Math.min(Math.abs(d), sp * 1.6); }
      pad[p] = Math.max(PW / 2, Math.min(W - PW / 2, pad[p]));
    }
  };

  const pointTo = p => {
    if (online) {
      ctx.move(s => {
        if (!s || s.over) return null;
        s.score[p]++;
        if (s.score[p] >= TARGET) { s.over = true; s.winner = p; s.detail = `${s.score[p]}–${s.score[other(p)]}`; }
        return s;
      });
      score[p]++;
      if (score[p] < TARGET) serve(other(p)); else ball = null;
    } else {
      score[p]++;
      if (score[p] >= TARGET) {
        running = false; ball = null;
        ctx.record({ winner: p, detail: `${score[p]}–${score[other(p)]}` });
        celebrate();
        showOverlay(`${tag(p)} wins! 🎉`, 'Play again');
      } else serve(other(p));
    }
    drawStatus();
  };

  const physics = dt => {
    if (!ball || performance.now() < serveAt) return;
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx); }
    if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx); }
    const hitPad = (p, yEdge, down) => {
      const within = Math.abs(ball.x - pad[p]) <= PW / 2 + R;
      if (!within) return;
      if (down && ball.vy > 0 && ball.y + R >= yEdge && ball.y + R <= yEdge + PH + 12) {
        bounce(p, -1); ball.y = yEdge - R;
      } else if (!down && ball.vy < 0 && ball.y - R <= yEdge + PH && ball.y - R >= yEdge - 12) {
        bounce(p, 1); ball.y = yEdge + PH + R;
      }
    };
    const bounce = (p, dirY) => {
      const off = (ball.x - pad[p]) / (PW / 2);
      const speed = Math.min(620, Math.hypot(ball.vx, ball.vy) * 1.06);
      const ang = off * 1.0;
      ball.vx = Math.sin(ang) * speed; ball.vy = Math.cos(ang) * speed * dirY;
    };
    hitPad('Majkel', BOT_Y, true);
    hitPad('Justina', TOP_Y, false);
    if (ball.y > H + R) pointTo('Justina');
    else if (ball.y < -R) pointTo('Majkel');
  };

  const draw = () => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (flip) { g.translate(W, H); g.rotate(Math.PI); }
    g.clearRect(0, 0, W, H);
    // halves
    g.fillStyle = '#eef3ff'; g.fillRect(0, H / 2, W, H / 2);
    g.fillStyle = '#fff0f6'; g.fillRect(0, 0, W, H / 2);
    g.setLineDash([8, 8]); g.strokeStyle = '#e7cfe0'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); g.setLineDash([]);
    // paddles
    const rr = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill(); };
    rr(pad.Majkel - PW / 2, BOT_Y, PW, PH, COLORS.Majkel);
    rr(pad.Justina - PW / 2, TOP_Y, PW, PH, COLORS.Justina);
    // ball
    let b = ball;
    if (online && !isHost() && remoteBall) {
      const dt = Math.min(0.25, Math.max(0, (db().now() - remoteBall.t) / 1000));
      const moving = db().now() >= remoteBall.go;
      b = { x: remoteBall.x + (moving ? remoteBall.vx * dt : 0), y: remoteBall.y + (moving ? remoteBall.vy * dt : 0) };
      b.x = Math.max(R, Math.min(W - R, b.x));
    }
    if (b) {
      g.font = '18px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(b.x, b.y); if (flip) g.rotate(Math.PI); g.fillText('💗', 0, 1); g.restore();
    }
  };

  let lastNet = 0, lastSentPad = null;
  const loop = t => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.033, (t - lastT) / 1000 || 0); lastT = t;
    movePaddles(dt);
    if (running && isHost()) physics(dt);
    if (online && running && t - lastNet > 50) {
      lastNet = t;
      if (isHost() && ball) {
        const now = db().now(), wait = Math.max(0, serveAt - performance.now());
        db().set(`${ctx.roomPath}/ball`, { x: Math.round(ball.x), y: Math.round(ball.y), vx: Math.round(ball.vx), vy: Math.round(ball.vy), t: now, go: now + wait, p: Math.round(pad[me]) });
      } else if (!isHost()) {
        const px = Math.round(pad[me]);
        if (px !== lastSentPad) { lastSentPad = px; db().set(`${ctx.roomPath}/pad/${me}`, px); }
      }
    }
    draw();
  };
  raf = requestAnimationFrame(loop);

  function drawStatus() {
    const sc = online && st ? st.score : score;
    ps.innerHTML = `<span class="pm">Majkel ${sc.Majkel}</span> : <span class="pj">${sc.Justina} Justina</span> <span class="muted">· first to ${TARGET}</span>`;
  }
  function showOverlay(html, btn) {
    ov.style.display = 'flex';
    ov.innerHTML = `<div>${html}</div>${btn ? `<button class="btn primary big" id="pgo">${btn}</button>` : ''}`;
    const b = ov.querySelector('#pgo');
    if (b) b.onclick = () => online ? newMatch() : startLocal();
  }
  const hideOverlay = () => { ov.style.display = 'none'; };

  function startLocal() {
    score = { Majkel: 0, Justina: 0 }; running = true; hideOverlay();
    serve(Math.random() < 0.5 ? 'Majkel' : 'Justina'); drawStatus();
  }

  if (!online) {
    drawStatus();
    showOverlay('Majkel 💙 at the bottom, Justina 💗 at the top.<br><small class="muted">Phone? Lay it flat between you!</small>', '▶ Start');
  } else {
    newMatch = () => ctx.sync.set({ id: uid(), host: me, score: { Majkel: 0, Justina: 0 }, over: false, winner: null });
    el.querySelector('#pnew').onclick = async () => { if (st && !st.over && !(await confirmBox('Restart the match?'))) return; newMatch(); };
    let curId = null, celebrated = null;
    const offs = [];
    offs.push(ctx.sync.subscribe(s => {
      st = s; drawStatus();
      if (!s) { running = false; showOverlay(`Both open Paddle Duel, then start.<br>First to ${TARGET} wins.`, '▶ Start match'); return; }
      if (s.over) {
        running = false; ball = null;
        if (celebrated !== s.id && curId === s.id) celebrate();
        celebrated = s.id;
        showOverlay(`${tag(s.winner)} wins! 🎉`, 'Rematch'); return;
      }
      if (s.id !== curId) {
        curId = s.id; score = { ...s.score }; running = true; hideOverlay();
        if (isHost()) serve(Math.random() < 0.5 ? 'Majkel' : 'Justina');
      }
    }));
    offs.push(db().on(`${ctx.roomPath}/pad/${other(me)}`, v => { if (isHost() && typeof v === 'number') pad[other(me)] = v; }));
    offs.push(db().on(`${ctx.roomPath}/ball`, v => {
      if (!v || isHost()) return;
      remoteBall = v; if (typeof v.p === 'number') pad[other(me)] = v.p;
    }));
    ctx.onCleanup(() => offs.forEach(f => f()));
    if (!st) showOverlay('Connecting…');
  }

  ctx.onCleanup(() => { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); });
}
