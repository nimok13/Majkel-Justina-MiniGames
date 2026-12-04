import { mountScoreAttack } from './scoreattack.js';

const N = 18;

export function mount(el, ctx) {
  mountScoreAttack(el, ctx, {
    unit: 'snacks',
    rules: `<p class="muted">Eat the treats, grow longer, don't hit the walls or yourself.<br>Arrows / WASD, swipe, or the buttons.</p>`,
    play(area, rng, opts, done) {
      area.innerHTML = `<div class="hud"><span>🍓 <b id="sc">0</b></span><span class="muted" id="hint">Press an arrow or swipe to start</span></div>
        <div class="canvas-wrap"><canvas class="gamecv" id="cv"></canvas></div>
        <div class="dpad"><button class="up" data-d="0,-1">▲</button><button class="left" data-d="-1,0">◀</button><button class="down" data-d="0,1">▼</button><button class="right" data-d="1,0">▶</button></div>`;
      const cv = area.querySelector('#cv'), g = cv.getContext('2d'), scEl = area.querySelector('#sc');
      const px = Math.min(420, area.clientWidth || 360);
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = px * dpr; cv.height = px * dpr; cv.style.width = px + 'px'; cv.style.height = px + 'px';
      const C = px / N;
      let snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
      let dir = { x: 1, y: 0 }, queue = [], food = null, score = 0, started = false, dead = false, timer = null, delay = 150;
      const treats = ['🍓', '🍒', '🍑', '🧁', '🍩', '🍪', '🍫'];
      const placeFood = () => {
        const free = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!snake.some(s => s.x === x && s.y === y)) free.push({ x, y });
        food = free[Math.floor(rng() * free.length)];
        food.e = treats[Math.floor(rng() * treats.length)];
      };
      placeFood();
      const draw = () => {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, px, px);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 2) { g.fillStyle = '#fdf0f7'; g.fillRect(x * C, y * C, C, C); }
        g.font = `${C * 0.85}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(food.e, food.x * C + C / 2, food.y * C + C / 2 + 1);
        snake.forEach((s, i) => {
          const t = i / snake.length;
          g.fillStyle = `hsl(${150 - t * 30}, 60%, ${55 + t * 15}%)`;
          g.beginPath(); g.roundRect(s.x * C + 1.5, s.y * C + 1.5, C - 3, C - 3, C * 0.35); g.fill();
        });
        const h = snake[0];
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(h.x * C + C * 0.35, h.y * C + C * 0.4, C * 0.12, 0, 7); g.arc(h.x * C + C * 0.65, h.y * C + C * 0.4, C * 0.12, 0, 7); g.fill();
        if (dead) { g.font = `${C * 2}px serif`; g.fillText('💥', h.x * C + C / 2, h.y * C + C / 2); }
      };
      const step = () => {
        if (queue.length) { const d = queue.shift(); if (d.x !== -dir.x || d.y !== -dir.y) dir = d; }
        const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        const eating = h.x === food.x && h.y === food.y;
        const body = eating ? snake : snake.slice(0, -1);
        if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= N || body.some(s => s.x === h.x && s.y === h.y)) {
          dead = true; draw(); done(score); return;
        }
        snake.unshift(h);
        if (eating) { score++; scEl.textContent = score; delay = Math.max(70, delay - 4); placeFood(); } else snake.pop();
        draw();
        timer = setTimeout(step, delay);
      };
      const turn = (x, y) => {
        if (dead) return;
        const last = queue.length ? queue[queue.length - 1] : dir;
        if ((x === last.x && y === last.y) || queue.length > 2) return;
        if (!started && x === -dir.x && y === -dir.y) return;
        queue.push({ x, y });
        if (!started) { started = true; area.querySelector('#hint').textContent = ''; step(); }
      };
      const onKey = e => {
        const k = e.key.toLowerCase();
        const m = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
        if (m) { e.preventDefault(); turn(...m); }
      };
      window.addEventListener('keydown', onKey);
      area.querySelector('.dpad').addEventListener('pointerdown', e => { const b = e.target.closest('[data-d]'); if (b) { e.preventDefault(); turn(...b.dataset.d.split(',').map(Number)); } });
      let sx = 0, sy = 0;
      cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
      cv.addEventListener('pointerup', e => {
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
        Math.abs(dx) > Math.abs(dy) ? turn(Math.sign(dx), 0) : turn(0, Math.sign(dy));
      });
      draw();
      return () => { clearTimeout(timer); window.removeEventListener('keydown', onKey); };
    }
  });
}
