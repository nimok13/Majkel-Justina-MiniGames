import { setupTurnGame, baseTurnState, turnStatus, other, pcls, EMOJI } from '../core.js';

const N = 5;              // boxes per side
const G = 60, P = 14;     // gap and padding in svg units
const hIdx = (r, c) => r * N + c;           // (N+1) rows x N
const vIdx = (r, c) => r * (N + 1) + c;     // N rows x (N+1)
const boxSides = (s, r, c) => [s.h[hIdx(r, c)], s.h[hIdx(r + 1, c)], s.v[vIdx(r, c)], s.v[vIdx(r, c + 1)]];

export function mount(el, ctx) {
  setupTurnGame(el, ctx, {
    intro: `<p class="muted">Draw lines between dots. Complete a box to claim it and go again!</p>`,
    newGame: prev => ({ ...baseTurnState(prev), h: Array((N + 1) * N).fill(''), v: Array(N * (N + 1)).fill(''), boxes: Array(N * N).fill(''), last: '' }),
    render(st, area, status) {
      status.innerHTML = turnStatus(st, ctx);
      const cnt = p => st.boxes.filter(x => x === p).length;
      const size = N * G + 2 * P;
      let svg = `<div class="scoreline"><span class="pm">Majkel ${EMOJI.Majkel} ${cnt('Majkel')}</span><span class="pj">${cnt('Justina')} ${EMOJI.Justina} Justina</span></div>
        <svg class="dots-svg" viewBox="0 0 ${size} ${size}">`;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const o = st.boxes[r * N + c];
        if (o) svg += `<rect class="box ${pcls(o)}" x="${P + c * G + 4}" y="${P + r * G + 4}" width="${G - 8}" height="${G - 8}" rx="8"/>
          <text x="${P + c * G + G / 2}" y="${P + r * G + G / 2 + 8}" text-anchor="middle" font-size="22">${EMOJI[o]}</text>`;
      }
      const edge = (k, x1, y1, x2, y2, owner) => {
        const horiz = y1 === y2;
        const hx = horiz ? x1 + 6 : x1 - 12, hy = horiz ? y1 - 12 : y1 + 6;
        const hw = horiz ? G - 12 : 24, hh = horiz ? 24 : G - 12;
        return `<rect class="edge-hit" data-e="${k}" x="${hx}" y="${hy}" width="${hw}" height="${hh}"/>
          <line class="edge ${owner ? pcls(owner) : 'empty'} ${st.last === k ? 'last' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
      };
      for (let r = 0; r <= N; r++) for (let c = 0; c < N; c++)
        svg += edge(`h${hIdx(r, c)}`, P + c * G, P + r * G, P + (c + 1) * G, P + r * G, st.h[hIdx(r, c)]);
      for (let r = 0; r < N; r++) for (let c = 0; c <= N; c++)
        svg += edge(`v${vIdx(r, c)}`, P + c * G, P + r * G, P + c * G, P + (r + 1) * G, st.v[vIdx(r, c)]);
      for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++)
        svg += `<circle class="dot" cx="${P + c * G}" cy="${P + r * G}" r="5"/>`;
      area.innerHTML = svg + '</svg>';
      area.onclick = e => {
        const hit = e.target.closest('[data-e]');
        if (!hit || !ctx.myTurn(st)) return;
        const k = hit.dataset.e, arr = k[0], idx = +k.slice(1);
        ctx.move(s => {
          if (s.over || s.turn !== ctx.actor(s) || s[arr][idx]) return null;
          s[arr][idx] = s.turn; s.last = k;
          let gained = 0;
          for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
            if (!s.boxes[r * N + c] && boxSides(s, r, c).every(Boolean)) { s.boxes[r * N + c] = s.turn; gained++; }
          }
          if (s.boxes.every(Boolean)) {
            s.over = true;
            const m = s.boxes.filter(x => x === 'Majkel').length, j = N * N - m;
            s.winner = m > j ? 'Majkel' : 'Justina';
            s.detail = `${Math.max(m, j)}–${Math.min(m, j)}`;
          } else if (!gained) s.turn = other(s.turn);
          return s;
        });
      };
    }
  });
}
