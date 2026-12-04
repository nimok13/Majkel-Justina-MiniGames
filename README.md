# 💞 Majkel & Justina — Our Little Arcade

A cute mini-game site for two. Play **Together** on one device, or **Online** each on your own phone or laptop, with a shared scoreboard and match history.

## Games
| Category | Games |
|---|---|
| Turn-based duels | Four in a Row · Super Tic-Tac-Toe · Dots & Boxes · Sea Battle |
| Real-time duels | Reaction Duel · Paddle Duel |
| Score attack | Snake · Typing Sprint (EN/PL) · Sequence Memory · Math Sprint · Aim Trainer |
| Just us | CloseWord (EN/PL: co-op together, take turns online) · How Well Do You Know Me? |

**Together:** you pass the device or share the keyboard. In score-attack games you each play the same challenge, one after the other.
**Online:** turn-based games stay in sync live. Score-attack games give you a **daily challenge** (the same puzzle for both of you, one official try each) plus unlimited practice rounds.

Plain HTML/CSS/JS with no build step. Online play and shared scores use the free tier of Firebase Realtime Database.

---

## 1. Set up the shared online part (Firebase, about 10 minutes, free)

1. Go to <https://console.firebase.google.com> and click **Create a project** (any name, Analytics can be off).
2. In the left menu: **Build → Realtime Database → Create database**. Pick a location near you and start in **locked mode**.
3. Open the **Rules** tab, paste the contents of [`database.rules.json`](database.rules.json), and click **Publish**.
4. Go to **Project settings** (gear icon) → **Your apps** → the **`</>`** (Web) icon. Register an app (no hosting needed).
5. Firebase shows a `firebaseConfig` object. Copy its values into [`js/firebase-config.js`](js/firebase-config.js).
   Make sure `databaseURL` is filled in. If it's missing, copy the URL shown at the top of the Realtime Database page.

> The Firebase web config isn't a secret, so it's fine for it to be in a public repo. The database rules only allow data under `minigames/`, but anyone who finds the config could still write there. For a private couple's arcade that's normally fine.

Until Firebase is set up, the site still works: Together mode is complete, and Online only syncs between tabs in the same browser.

## 2. Put it on GitHub Pages

1. Create a new **public** repository on <https://github.com/new>, e.g. `our-arcade` (don't add a README).
2. In this folder run:
   ```powershell
   git remote add origin https://github.com/<your-username>/our-arcade.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
4. After about a minute the site is live at `https://<your-username>.github.io/our-arcade/`. Send the link to Justina 💌

For any later change, run `python stamp-version.py` first (so phones load the new version instead of a cached one), then `git add -A`, `git commit -m "…"` and `git push`.

## Run locally
```powershell
python -m http.server 8000
```
Then open <http://localhost:8000>. (It has to be served over http; opening the file directly won't work because of ES modules.)

## Adding a game
Create `js/games/<id>.js` exporting `mount(el, ctx)` and add it to `js/games/index.js`. For turn-based games use `setupTurnGame` + `ctx.move` from `js/core.js` (they work in both modes automatically). For score games use `mountScoreAttack` from `js/games/scoreattack.js`.
