import { setupTurnGame, baseTurnState, turnStatus, other, pcls } from '../core.js';

const W = 7, H = 6;

function findLine(b, i) {
  const p = b[i], r0 = Math.floor(i / W), c0 = i % W;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [i];
    for (const s of [1, -1]) {
      let r = r0 + dr * s, c = c0 + dc * s;
      while (r >= 0 && r < H && c >= 0 && c < W && b[r * W + c] === p) { line.push(r * W + c); r += dr * s; c += dc * s; }
    }
    if (line.length >= 4) return line;
  }
  return null;
}

export function mount(el, ctx) {
  setupTurnGame(el, ctx, {
    newGame: prev => ({ ...baseTurnState(prev), board: Array(W * H).fill(''), line: [], last: -1 }),
    render(st, area, status) {
      status.innerHTML = turnStatus(st, ctx);
      let html = '<div class="c4">';
      for (let i = 0; i < W * H; i++) {
        const v = st.board[i];
        html += `<button class="c4-cell" data-col="${i % W}" aria-label="column ${i % W + 1}"><span class="disc ${pcls(v)} ${st.line.includes(i) ? 'win' : ''} ${i === st.last ? 'drop' : ''}"></span></button>`;
      }
      area.innerHTML = html + '</div>';
      area.onclick = e => {
        const b = e.target.closest('[data-col]');
        if (!b || !ctx.myTurn(st)) return;
        const col = +b.dataset.col;
        ctx.move(s => {
          if (s.over || s.turn !== ctx.actor(s)) return null;
          let i = -1;
          for (let r = H - 1; r >= 0; r--) if (!s.board[r * W + col]) { i = r * W + col; break; }
          if (i < 0) return null;
          s.board[i] = s.turn; s.last = i;
          const line = findLine(s.board, i);
          if (line) { s.over = true; s.winner = s.turn; s.line = line; }
          else if (s.board.every(Boolean)) { s.over = true; }
          else s.turn = other(s.turn);
          return s;
        });
      };
    }
  });
}
