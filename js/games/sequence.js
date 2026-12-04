import { mountScoreAttack } from './scoreattack.js';
import { sleep } from '../core.js';

const PADS = [
  { c: '#ff7aa8', e: '💗', f: 329.6 },
  { c: '#a98bff', e: '💜', f: 392.0 },
  { c: '#5fd3a5', e: '💚', f: 440.0 },
  { c: '#ffb347', e: '🧡', f: 523.3 }
];
let audio = null;
function tone(f, ms) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + ms / 1000);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + ms / 1000 + 0.05);
  } catch { /* no audio */ }
}

export function mount(el, ctx) {
  mountScoreAttack(el, ctx, {
    unit: 'rounds',
    rules: `<p class="muted">Watch the hearts light up, then repeat the pattern. It grows by one each round.</p>`,
    play(area, rng, opts, done) {
      area.innerHTML = `<div class="hud"><span>Round <b id="lv">1</b></span><span id="msg" class="muted">Watch…</span></div>
        <div class="seq-pads">${PADS.map((p, i) => `<button class="seq-pad" data-i="${i}" style="background:${p.c};color:${p.c}" disabled><span style="filter:none">${p.e}</span></button>`).join('')}</div>`;
      const pads = [...area.querySelectorAll('.seq-pad')], lv = area.querySelector('#lv'), msg = area.querySelector('#msg');
      let seq = [], pos = 0, alive = true, accepting = false;
      const flash = async (i, ms) => { pads[i].classList.add('lit'); tone(PADS[i].f, ms); await sleep(ms); pads[i].classList.remove('lit'); };
      const setEnabled = on => { accepting = on; pads.forEach(p => p.disabled = !on); };
      const nextRound = async () => {
        seq.push(Math.floor(rng() * 4));
        lv.textContent = seq.length; msg.textContent = 'Watch…'; setEnabled(false);
        await sleep(700);
        const speed = Math.max(230, 520 - seq.length * 22);
        for (const i of seq) { if (!alive) return; await flash(i, speed); await sleep(speed * 0.35); }
        if (!alive) return;
        pos = 0; msg.textContent = 'Your turn!'; setEnabled(true);
      };
      area.querySelector('.seq-pads').addEventListener('pointerdown', async e => {
        const b = e.target.closest('[data-i]'); if (!b || !accepting) return;
        e.preventDefault();
        const i = +b.dataset.i;
        flash(i, 180);
        if (i !== seq[pos]) {
          setEnabled(false); alive = false;
          msg.textContent = 'Oops! 💔';
          await sleep(300); await flash(seq[pos], 500);
          done(seq.length - 1);
          return;
        }
        pos++;
        if (pos === seq.length) { setEnabled(false); msg.textContent = 'Nice! ✨'; await sleep(400); nextRound(); }
      });
      nextRound();
      return () => { alive = false; };
    }
  });
}
