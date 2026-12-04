import { setupTurnGame, baseTurnState, turnStatus, other, pcls } from '../core.js';

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const SYM = { Majkel: '★', Justina: '♥' };
const lineWinner = (arr, ok = v => v && v !== 'draw') => {
  for (const [a, b, c] of LINES) if (ok(arr[a]) && arr[a] === arr[b] && arr[a] === arr[c]) return arr[a];
  return null;
};

export function mount(el, ctx) {
  setupTurnGame(el, ctx, {
    intro: `<p class="muted" style="max-width:380px">Win three small boards in a row. Where you play inside a small board sends your opponent to that board next. If it's already decided, they can play anywhere.<br><b class="pm">Majkel ★</b> · <b class="pj">Justina ♥</b></p>`,
    newGame: prev => ({ ...baseTurnState(prev), cells: Array(81).fill(''), boards: Array(9).fill(''), next: -1, last: -1 }),
    render(st, area, status) {
      status.innerHTML = turnStatus(st, ctx);
      let html = '<div class="st-big">';
      for (let b = 0; b < 9; b++) {
        const active = !st.over && !st.boards[b] && (st.next === -1 || st.next === b);
        html += `<div class="st-small ${active ? 'active' : ''}">`;
        for (let c = 0; c < 9; c++) {
          const i = b * 9 + c, v = st.cells[i];
          html += `<button class="st-cell ${pcls(v)} ${i === st.last ? 'last' : ''}" data-i="${i}">${v ? SYM[v] : ''}</button>`;
        }
        const w = st.boards[b];
        if (w) html += `<div class="st-won ${w === 'draw' ? 'draw' : pcls(w)}">${w === 'draw' ? '🤝' : SYM[w]}</div>`;
        html += '</div>';
      }
      area.innerHTML = html + '</div>';
      area.onclick = e => {
        const btn = e.target.closest('[data-i]');
        if (!btn || !ctx.myTurn(st)) return;
        const i = +btn.dataset.i;
        ctx.move(s => {
          if (s.over || s.turn !== ctx.actor(s)) return null;
          const b = Math.floor(i / 9), c = i % 9;
          if (s.cells[i] || s.boards[b] || (s.next !== -1 && s.next !== b)) return null;
          s.cells[i] = s.turn; s.last = i;
          const small = s.cells.slice(b * 9, b * 9 + 9);
          const sw = lineWinner(small);
          if (sw) s.boards[b] = sw; else if (small.every(Boolean)) s.boards[b] = 'draw';
          const big = lineWinner(s.boards);
          if (big) { s.over = true; s.winner = big; }
          else if (s.boards.every(Boolean)) {
            s.over = true;
            const cnt = p => s.boards.filter(x => x === p).length;
            const m = cnt('Majkel'), j = cnt('Justina');
            if (m !== j) { s.winner = m > j ? 'Majkel' : 'Justina'; s.detail = 'won on board count'; }
          } else {
            s.next = s.boards[c] ? -1 : c;
            s.turn = other(s.turn);
          }
          return s;
        });
      };
    }
  });
}
