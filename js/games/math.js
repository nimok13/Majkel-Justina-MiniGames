import { mountScoreAttack } from './scoreattack.js';

function problem(rng, n) {
  const lvl = Math.min(4, Math.floor(n / 5));
  const r = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const ops = lvl < 1 ? ['+', '-'] : ['+', '-', '×'];
  const op = ops[Math.floor(rng() * ops.length)];
  let a, b;
  if (op === '+') { a = r(2, 10 + lvl * 15); b = r(2, 10 + lvl * 15); }
  else if (op === '-') { a = r(5, 15 + lvl * 15); b = r(1, a); }
  else { a = r(2, 5 + lvl * 2); b = r(2, 9 + lvl); }
  const ans = op === '+' ? a + b : op === '-' ? a - b : a * b;
  return { text: `${a} ${op} ${b}`, ans: String(ans) };
}

export function mount(el, ctx) {
  mountScoreAttack(el, ctx, {
    unit: 'solved',
    rules: `<p class="muted">60 seconds. Type the answer — it moves on by itself when it's right. Gets harder as you go!</p>`,
    play(area, rng, opts, done) {
      area.innerHTML = `<div class="hud"><span>⏱ <b id="tm">60</b>s</span><span>✅ <b id="ok">0</b></span></div>
        <div class="math-q" id="q"></div><div class="math-a" id="a"></div>
        <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="C">C</button><button data-k="0">0</button><button data-k="B">⌫</button></div>`;
      const q = area.querySelector('#q'), a = area.querySelector('#a'), tm = area.querySelector('#tm'), okEl = area.querySelector('#ok');
      let n = 0, cur = problem(rng, 0), val = '', startT = 0, timer = null, over = false;
      const show = () => { q.textContent = cur.text + ' = ?'; a.textContent = val || ' '; };
      const start = () => {
        if (startT) return;
        startT = performance.now();
        timer = setInterval(() => {
          const left = Math.max(0, 60 - (performance.now() - startT) / 1000);
          tm.textContent = Math.ceil(left);
          if (left <= 0 && !over) { over = true; clearInterval(timer); done(n); }
        }, 100);
      };
      const key = k => {
        if (over) return;
        start();
        if (k === 'B') val = val.slice(0, -1);
        else if (k === 'C') val = '';
        else if (val.length < 5) val += k;
        if (val === cur.ans) {
          n++; okEl.textContent = n; a.classList.add('right');
          setTimeout(() => a.classList.remove('right'), 150);
          cur = problem(rng, n); val = '';
        }
        show();
      };
      area.querySelector('.keypad').addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (b) { e.preventDefault(); key(b.dataset.k); } });
      const onKey = e => {
        if (/^\d$/.test(e.key)) key(e.key);
        else if (e.key === 'Backspace') key('B');
        else if (e.key === 'Escape') key('C');
      };
      window.addEventListener('keydown', onKey);
      show();
      q.textContent = cur.text + ' = ?  (timer starts on first key)';
      return () => { clearInterval(timer); window.removeEventListener('keydown', onKey); };
    }
  });
}
