import { mountScoreAttack } from './scoreattack.js';

export function mount(el, ctx) {
  mountScoreAttack(el, ctx, {
    unit: 'hearts',
    rules: `<p class="muted">30 seconds. Pop the hearts as fast as you can — they get smaller! Missing costs a point.</p>`,
    play(area, rng, opts, done) {
      area.innerHTML = `<div class="hud"><span>⏱ <b id="tm">30</b>s</span><span>💗 <b id="hs">0</b></span></div>
        <div class="aim-area" id="aa"><div class="overlay" id="ao"><div>Tap the first heart to start!</div></div></div>`;
      const aa = area.querySelector('#aa'), tm = area.querySelector('#tm'), hs = area.querySelector('#hs'), ao = area.querySelector('#ao');
      let score = 0, startT = 0, timer = null, over = false, target = null, count = 0;
      const spawn = () => {
        if (target) target.remove();
        const size = Math.max(26, 62 - count * 1.2);
        const x = 8 + rng() * 84, y = 8 + rng() * 84;
        target = document.createElement('button');
        target.className = 'aim-target'; target.textContent = ['💗', '💖', '💕', '💘'][count % 4];
        target.style.left = x + '%'; target.style.top = y + '%'; target.style.fontSize = size + 'px';
        aa.appendChild(target); count++;
      };
      const popText = (e, txt, color) => {
        const r = aa.getBoundingClientRect(), p = document.createElement('div');
        p.className = 'aim-pop'; p.textContent = txt; if (color) p.style.color = color;
        p.style.left = (e.clientX - r.left) + 'px'; p.style.top = (e.clientY - r.top) + 'px';
        aa.appendChild(p); setTimeout(() => p.remove(), 600);
      };
      aa.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (over) return;
        if (e.target === target) {
          if (!startT) {
            startT = performance.now(); ao.remove();
            timer = setInterval(() => {
              const left = Math.max(0, 30 - (performance.now() - startT) / 1000);
              tm.textContent = Math.ceil(left);
              if (left <= 0 && !over) { over = true; clearInterval(timer); if (target) target.remove(); done(Math.max(0, score)); }
            }, 100);
          }
          score++; popText(e, '+1'); spawn();
        } else if (startT) { score = Math.max(0, score - 1); popText(e, '−1', '#999'); }
        hs.textContent = score;
      });
      spawn();
      return () => clearInterval(timer);
    }
  });
}
