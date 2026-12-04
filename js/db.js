// Tiny data layer. Uses Firebase Realtime Database when configured,
// otherwise a localStorage database that syncs between tabs of one browser.
import { firebaseConfig } from './firebase-config.js';

const ROOT = 'minigames/';
let impl = null;

export const isFirebaseConfigured = !!(firebaseConfig && firebaseConfig.apiKey &&
  !firebaseConfig.apiKey.startsWith('PASTE') && firebaseConfig.databaseURL);

export async function initDB() {
  if (isFirebaseConfigured) {
    try { impl = await firebaseImpl(); return impl; }
    catch (e) { console.warn('Firebase failed to start, falling back to local storage', e); }
  }
  impl = localImpl();
  return impl;
}

export function db() { return impl; }

async function firebaseImpl() {
  const V = '10.12.2';
  const appM = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const d = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`);
  const app = appM.initializeApp(firebaseConfig);
  const database = d.getDatabase(app);
  const r = p => d.ref(database, ROOT + p);
  let offset = 0;
  d.onValue(d.ref(database, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
  return {
    kind: 'firebase',
    on(path, cb) { return d.onValue(r(path), s => cb(s.val())); },
    async get(path) { return (await d.get(r(path))).val(); },
    set(path, v) { return d.set(r(path), v); },
    update(path, v) { return d.update(r(path), v); },
    push(path, v) { return d.push(r(path), v).key; },
    remove(path) { return d.remove(r(path)); },
    async transaction(path, fn) {
      const res = await d.runTransaction(r(path), fn);
      return res.committed ? res.snapshot.val() : undefined;
    },
    now() { return Date.now() + offset; },
    onDisconnectRemove(path) { d.onDisconnect(r(path)).remove(); }
  };
}

function localImpl() {
  const KEY = 'mg-localdb';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
  let tree = load();
  const listeners = new Set();
  const clone = v => v == null ? null : JSON.parse(JSON.stringify(v));
  const split = p => p.split('/').filter(Boolean);
  const getAt = p => {
    let n = tree;
    for (const k of split(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; }
    return n === undefined ? null : n;
  };
  const setAt = (p, v) => {
    const ks = split(p);
    let n = tree;
    for (let i = 0; i < ks.length - 1; i++) {
      if (typeof n[ks[i]] !== 'object' || n[ks[i]] === null) n[ks[i]] = {};
      n = n[ks[i]];
    }
    const last = ks[ks.length - 1];
    if (v === null || v === undefined) delete n[last]; else n[last] = clone(v);
  };
  const notify = () => {
    for (const l of listeners) {
      const v = getAt(l.path); const j = JSON.stringify(v);
      if (j !== l.last) { l.last = j; l.cb(clone(v)); }
    }
  };
  const save = () => { localStorage.setItem(KEY, JSON.stringify(tree)); queueMicrotask(notify); };
  window.addEventListener('storage', e => { if (e.key === KEY) { tree = load(); notify(); } });
  let n = 0;
  return {
    kind: 'local',
    on(path, cb) {
      const l = { path, cb, last: undefined };
      listeners.add(l);
      setTimeout(() => { if (listeners.has(l)) { const v = getAt(path); l.last = JSON.stringify(v); cb(clone(v)); } }, 0);
      return () => listeners.delete(l);
    },
    async get(path) { return clone(getAt(path)); },
    async set(path, v) { setAt(path, v); save(); },
    async update(path, obj) { for (const k in obj) setAt(path + '/' + k, obj[k]); save(); },
    push(path, v) {
      const key = Date.now().toString(36).padStart(9, '0') + (n++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6);
      setAt(path + '/' + key, v); save(); return key;
    },
    async remove(path) { setAt(path, null); save(); },
    async transaction(path, fn) {
      tree = load();
      const nv = fn(clone(getAt(path)));
      if (nv === undefined) return undefined;
      setAt(path, nv); save(); return clone(nv);
    },
    now() { return Date.now(); },
    onDisconnectRemove() {}
  };
}
