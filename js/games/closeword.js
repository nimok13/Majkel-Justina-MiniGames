import { setupTurnGame, baseTurnState, turnStatus, other, tag, EMOJI, settings, celebrate, esc } from '../core.js';
import { WORDS, ALPHABET, KEYBOARD } from '../words.js';

const ROWS = 6, LEN = 5;

function grade(guess, word) {
  const g = [...guess], w = [...word], res = Array(LEN).fill('miss'), left = {};
  w.forEach((c, i) => { if (g[i] === c) res[i] = 'hit'; else left[c] = (left[c] || 0) + 1; });
  g.forEach((c, i) => { if (res[i] !== 'hit' && left[c] > 0) { res[i] = 'near'; left[c]--; } });
  return res;
}

export function mount(el, ctx) {
  let typed = '', shownRows = 0, st = null, area = null, status = null;
  const lang = () => settings.get('cw-lang', 'en');
  const langSeg = () => `<div class="seg" id="cwlang"><button data-l="en" class="${lang() === 'en' ? 'on' : ''}">🇬🇧 English</button><button data-l="pl" class="${lang() === 'pl' ? 'on' : ''}">🇵🇱 Polski</button></div>`;
  const canType = s => s && !s.over && (!ctx.online || s.turn === ctx.me);

  const ui = setupTurnGame(el, ctx, {
    startLabel: 'Start ▶',
    intro: `<p class="muted" style="max-width:400px">Guess the 5-letter word in ${ROWS} tries.<br>
      <span class="cw-tile hit" style="display:inline-grid;width:26px;height:26px;font-size:14px">A</span> right spot ·
      <span class="cw-tile near" style="display:inline-grid;width:26px;height:26px;font-size:14px">B</span> in the word ·
      <span class="cw-tile miss" style="display:inline-grid;width:26px;height:26px;font-size:14px">C</span> not in it<br><br>
      ${ctx.online ? 'Online: you take turns guessing on the same board. Whoever finds the word wins!' : 'Together: you solve it as a team 💞'}</p>${langSeg()}`,
    newGame: prev => {
      typed = ''; shownRows = 0;
      const l = lang(), list = WORDS[l];
      return { ...baseTurnState(prev), lang: l, word: list[Math.floor(Math.random() * list.length)], guesses: [] };
    },
    render: (s, a, stt) => { st = s; area = a; status = stt; render(); }
  });

  function keyStates(s) {
    const m = {};
    for (const g of s.guesses) grade(g.w, s.word).forEach((r, i) => {
      const c = [...g.w][i], rank = { miss: 1, near: 2, hit: 3 };
      if (!m[c] || rank[r] > rank[m[c]]) m[c] = r;
    });
    return m;
  }

  function render() {
    const s = st;
    if (!s) return;
    const solved = s.guesses.some(g => g.w === s.word);
    if (s.over) {
      status.innerHTML = ctx.online
        ? (s.winner ? `${tag(s.winner)} found it! 🎉` : `Nobody got it 😢`)
        : (solved ? `You got it together in ${s.guesses.length}! 💞` : `So close! 😢`);
    } else {
      status.innerHTML = ctx.online ? turnStatus(s, ctx) : `Guess ${s.guesses.length + 1} of ${ROWS} · ${s.lang === 'pl' ? '🇵🇱' : '🇬🇧'}`;
    }
    let html = '<div class="cw-board">';
    for (let r = 0; r < ROWS; r++) {
      const g = s.guesses[r];
      const isNew = g && r >= shownRows;
      html += `<div class="cw-row" ${r === s.guesses.length ? 'id="cwcur"' : ''}>`;
      if (g && ctx.online) html += `<span class="by">${EMOJI[g.by]}</span>`;
      if (g) {
        const res = grade(g.w, s.word), letters = [...g.w];
        letters.forEach((c, i) => html += `<div class="cw-tile ${res[i]} ${isNew ? 'flip' : ''}" style="${isNew ? `animation-delay:${i * 0.12}s` : ''}">${esc(c)}</div>`);
      } else if (r === s.guesses.length && !s.over) {
        const letters = canType(s) ? [...typed] : [];
        for (let i = 0; i < LEN; i++) html += `<div class="cw-tile ${letters[i] ? 'filled' : ''}">${letters[i] ? esc(letters[i]) : ''}</div>`;
      } else for (let i = 0; i < LEN; i++) html += `<div class="cw-tile"></div>`;
      html += '</div>';
    }
    html += '</div>';
    shownRows = s.guesses.length;
    if (s.over) {
      html += `<p style="font-size:1.15rem">The word was <b style="text-transform:uppercase;letter-spacing:2px">${esc(s.word)}</b></p>
        <div class="row">${langSeg()}<button class="btn primary" id="cwnext">Next word ▶</button></div>`;
    } else {
      const ks = keyStates(s);
      html += `<div class="kb">${KEYBOARD[s.lang].map(row => `<div class="kb-row">${[...row].map(k => {
        if (k === '⏎') return `<button class="wide" data-k="enter">Enter</button>`;
        if (k === '⌫') return `<button class="wide" data-k="back">⌫</button>`;
        return `<button data-k="${k}" class="${ks[k] || ''}">${k}</button>`;
      }).join('')}</div>`).join('')}</div>`;
    }
    area.innerHTML = html;
  }

  const shake = () => { const r = area && area.querySelector('#cwcur'); if (r) { r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); } };

  async function submit() {
    if (!canType(st)) return;
    if ([...typed].length !== LEN) { shake(); return; }
    const guess = typed;
    typed = '';
    if (ctx.online) {
      await ctx.move(s => {
        if (s.over || s.turn !== ctx.me) return null;
        s.guesses.push({ w: guess, by: ctx.me });
        if (guess === s.word) { s.over = true; s.winner = ctx.me; s.detail = `${s.word.toUpperCase()} in ${s.guesses.length}`; }
        else if (s.guesses.length >= ROWS) { s.over = true; s.detail = `nobody got ${s.word.toUpperCase()}`; }
        else s.turn = other(s.turn);
        return s;
      });
    } else {
      const ns = await ctx.sync.update(s => {
        if (s.over) return null;
        s.guesses.push({ w: guess, by: '' });
        if (guess === s.word || s.guesses.length >= ROWS) s.over = true;
        return s;
      });
      if (ns && ns.over) {
        const ok = ns.guesses.some(g => g.w === ns.word);
        ctx.record({ coop: true, detail: ok ? `Solved ${ns.word.toUpperCase()} in ${ns.guesses.length}/${ROWS}` : `Not solved: ${ns.word.toUpperCase()}` });
        if (ok) setTimeout(celebrate, 600);
      }
    }
  }

  function key(k) {
    if (!canType(st)) return;
    if (k === 'enter') return submit();
    if (k === 'back') typed = [...typed].slice(0, -1).join('');
    else if ([...typed].length < LEN && ALPHABET[st.lang].includes(k)) typed += k;
    else return;
    render();
  }

  el.addEventListener('click', e => {
    const l = e.target.closest('[data-l]');
    if (l) { settings.put('cw-lang', l.dataset.l); el.querySelectorAll('#cwlang button').forEach(b => b.classList.toggle('on', b.dataset.l === l.dataset.l)); return; }
    if (e.target.id === 'cwnext') { ui.start(); return; }
    const b = e.target.closest('[data-k]');
    if (b) key(b.dataset.k);
  });
  const onKey = e => {
    if (e.ctrlKey || e.metaKey || !st) return;
    if (e.key === 'Enter') { e.preventDefault(); key('enter'); }
    else if (e.key === 'Backspace') key('back');
    else if ([...e.key].length === 1) key(e.key.toLowerCase().normalize('NFC'));
  };
  window.addEventListener('keydown', onKey);
  ctx.onCleanup(() => window.removeEventListener('keydown', onKey));
}
