export const CATEGORIES = [
  { id: 'turn', name: 'Turn-based duels', blurb: 'Take turns, outsmart each other' },
  { id: 'live', name: 'Real-time duels', blurb: 'Fast fingers win' },
  { id: 'score', name: 'Score attack', blurb: 'Same challenge for both — beat each other’s score' },
  { id: 'us', name: 'Just us', blurb: 'Word games & getting to know each other' }
];

export const GAMES = [
  { id: 'four', cat: 'turn', name: 'Four in a Row', emoji: '🔴', desc: 'Drop discs, connect four.', load: () => import('./four.js') },
  { id: 'supertic', cat: 'turn', name: 'Super Tic-Tac-Toe', emoji: '⭐', desc: 'Nine boards in one. Your move decides where they play next.', load: () => import('./supertic.js') },
  { id: 'dots', cat: 'turn', name: 'Dots & Boxes', emoji: '🟪', desc: 'Close a box, take another turn.', load: () => import('./dots.js') },
  { id: 'sea', cat: 'turn', name: 'Sea Battle', emoji: '🚢', desc: 'Hide your fleet, sink theirs.', load: () => import('./seabattle.js') },
  { id: 'reaction', cat: 'live', name: 'Reaction Duel', emoji: '⚡', desc: 'Wait for the signal… tap first! First to 3.', load: () => import('./reaction.js') },
  { id: 'paddle', cat: 'live', name: 'Paddle Duel', emoji: '🏓', desc: 'Bounce the ball past each other. First to 5.', load: () => import('./paddle.js') },
  { id: 'snake', cat: 'score', name: 'Snake', emoji: '🐍', desc: 'Eat, grow, don’t crash.', load: () => import('./snake.js') },
  { id: 'typing', cat: 'score', name: 'Typing Sprint', emoji: '⌨️', desc: '30 seconds. How many words per minute?', load: () => import('./typing.js') },
  { id: 'sequence', cat: 'score', name: 'Sequence Memory', emoji: '🎵', desc: 'Repeat the growing pattern.', load: () => import('./sequence.js') },
  { id: 'math', cat: 'score', name: 'Math Sprint', emoji: '➗', desc: 'Solve as many sums as you can in 60 s.', load: () => import('./math.js') },
  { id: 'aim', cat: 'score', name: 'Aim Trainer', emoji: '🎯', desc: 'Pop as many hearts as you can in 30 s.', load: () => import('./aim.js') },
  { id: 'closeword', cat: 'us', name: 'CloseWord', emoji: '🔤', desc: 'Guess the 5-letter word. English or Polish.', load: () => import('./closeword.js') },
  { id: 'knowme', cat: 'us', name: 'How Well Do You Know Me?', emoji: '💌', desc: 'Write questions about yourself, guess each other’s answers.', load: () => import('./knowme.js') }
];

export const gameById = id => GAMES.find(g => g.id === id);
