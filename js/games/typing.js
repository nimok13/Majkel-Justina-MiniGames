import { mountScoreAttack } from './scoreattack.js';
import { esc } from '../core.js';

const WORDS = {
  en: `the of and to in is you that it he was for on are as with his they at be this have from or one had by word but not what all were we when your can said there use an each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first water been call who oil its now find long down day did get come made may part love heart happy sweet kiss smile honey dream cute baby hug sunny warm cozy cake tea coffee movie dance music song star moon light night home pizza cookie flower ocean beach summer snow walk talk laugh play game win lose best friend together forever always little big small funny silly lovely pretty bright soft yes maybe never again today tomorrow morning evening week year cat dog bird fish house garden window door table chair book paper letter phone car train city road river tree green blue pink red yellow purple orange white black gold`.split(/\s+/),
  pl: `i w nie na to się że z do jest jak co tak ale ja ty on ona my wy oni po od za już tylko jeszcze bardzo dzień noc dom kot pies las rzeka morze góry niebo słońce księżyc gwiazda deszcz śnieg wiatr woda ogień ziemia drzewo kwiat róża serce miłość buziak uśmiech radość szczęście sen marzenie kawa herbata ciasto chleb masło zupa obiad kolacja śniadanie lody czekolada miód cukier mleko jabłko gruszka truskawka okno drzwi stół krzesło łóżko kanapa koc poduszka lampa książka list telefon muzyka piosenka taniec film kino spacer park plaża wakacje podróż miasto ulica droga auto rower pociąg samolot statek zawsze nigdy dzisiaj jutro wczoraj teraz razem kocham lubię chcę mogę wiem mam jestem będę idę robię mówię patrzę słucham czytam piszę śpiewam tańczę gotuję śpię biegam ładny piękny słodki miły dobry wielki mały nowy stary ciepły zimny szczęśliwy zielony niebieski różowy czerwony żółty biały czarny`.split(/\s+/)
};

export function mount(el, ctx) {
  mountScoreAttack(el, ctx, {
    unit: 'WPM',
    rules: `<p class="muted">You have 30 seconds. Type each word and press space. Mistyped words don't count.</p>`,
    options: [{ key: 'lang', values: [['en', '🇬🇧 English'], ['pl', '🇵🇱 Polski']] }],
    board: o => `typing-${o.lang}`,
    play(area, rng, opts, done) {
      const list = WORDS[opts.lang] || WORDS.en;
      const words = Array.from({ length: 160 }, () => list[Math.floor(rng() * list.length)]);
      area.innerHTML = `<div class="hud"><span>⏱ <b id="tm">30</b>s</span><span>✅ <b id="wc">0</b> words</span></div>
        <div class="typing-words" id="tw"></div>
        <input class="typing-input" id="ti" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="start typing…">`;
      const tw = area.querySelector('#tw'), ti = area.querySelector('#ti'), tm = area.querySelector('#tm'), wc = area.querySelector('#wc');
      let idx = 0, results = [], startT = 0, timer = null, over = false, correctChars = 0;
      const render = () => {
        tw.innerHTML = words.map((w, i) => `<span id="w${i}" class="${i < idx ? (results[i] ? 'ok' : 'no') : i === idx ? 'cur' : ''}">${esc(w)}</span>`).join('');
        const cur = tw.querySelector('#w' + idx);
        if (cur) tw.scrollTop = cur.offsetTop - tw.offsetTop - 6;
      };
      const finish = () => {
        if (over) return; over = true; clearInterval(timer); ti.disabled = true;
        done(Math.round(correctChars / 5 * 2)); // 30 s → ×2 for per minute
      };
      const submit = val => {
        const ok = val === words[idx];
        results[idx] = ok;
        if (ok) { correctChars += words[idx].length + 1; wc.textContent = results.filter(Boolean).length; }
        idx++; render();
      };
      ti.addEventListener('input', () => {
        if (over) return;
        if (!startT) {
          startT = performance.now();
          timer = setInterval(() => {
            const left = Math.max(0, 30 - (performance.now() - startT) / 1000);
            tm.textContent = Math.ceil(left);
            if (left <= 0) finish();
          }, 100);
        }
        const v = ti.value;
        if (/\s/.test(v)) {
          const w = v.trim();
          ti.value = '';
          if (w) submit(w);
          return;
        }
        const cur = tw.querySelector('#w' + idx);
        if (cur) cur.classList.toggle('bad', !words[idx].startsWith(v));
      });
      ti.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const w = ti.value.trim(); ti.value = ''; if (w && !over) submit(w); } });
      render();
      setTimeout(() => ti.focus(), 50);
      return () => clearInterval(timer);
    }
  });
}
