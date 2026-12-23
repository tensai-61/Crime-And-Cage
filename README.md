# Crime and Cage

**A browser-based multiplayer social deduction game with cute chicken characters, three rival sides, and 31 special roles. No install needed.**

🎮 **Live Demo:** [crime-and-cage-production-5e35ba6c.up.railway.app](https://crime-and-cage-production-5e35ba6c.up.railway.app)

Crime and Cage is a 2D, real-time multiplayer game for **4–20 players**. Players belong to one of three sides: **Hens** (crew), **Roosters** (the hidden threat), and **Chicks** (neutral players with their own win goals). Everyone looks like the same round chicken, so you can only tell players apart by color and cosmetics. Complete tasks, call meetings, talk it out, and vote.

## Features

- **Three sides, 31 special roles:** 14 Hen roles, 11 Rooster roles, and 6 Chick roles (e.g. Police, Doctor, Security Guard, Sherlock, Ninja, Chameleon, Bomber, Joker, Assassin), each with host-tunable settings.
- **Two maps:** the Farm and the Mars Research Station, with vents, task stations, and sabotage points.
- **Full match loop:** tasks and mini-games, kills and bodies, reporting, emergency meetings, discussion and voting (including anonymous votes), ejection, ghosts, and win conditions for every side.
- **Sabotages:** lights, communications, reactor, oxygen, and doors, plus critical sabotages with a countdown.
- **Server-side vision:** line-of-sight checks through walls, so clients only receive what a player can actually see.
- **Proximity voice chat:** peer-to-peer WebRTC voice where the server decides who can hear whom (e.g. the living hear nearby players, the dead hear only the dead, and Roosters have their own line).
- **Lobbies:** join by 6-character invite code or link, browse public lobbies with filters, or host a Local lobby on the same network.
- **Accounts and cosmetics:** sign in to earn the in-game currency (Saman) and XP, and customize your chicken with skins, pets, nameplates, pants, hats, and glasses across 25 player colors. The market uses in-game currency only.
- **Training mode:** practice solo against bots, no internet required.
- **Desktop and mobile:** keyboard/mouse or touch joystick, plus a HUD customizer to move and resize action buttons.
- **Two languages:** English and Turkish.
- **Windows desktop app:** an Electron build that can host a LAN game.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Client | TypeScript, HTML5 Canvas, Vite |
| Server | Node.js (20+), `ws` WebSocket server, authoritative 30 Hz simulation |
| Voice | WebRTC (Opus), signaling over WebSocket |
| Data | libSQL (`@libsql/client`) for accounts and economy, Nodemailer for account emails |
| Desktop | Electron + electron-builder (Windows portable .exe) |
| Testing | Node.js built-in test runner, headless WebSocket bots, Playwright browser checks |

## Run Locally

```bash
git clone https://github.com/tensai-61/Crime-And-Cage.git
cd Crime-And-Cage/web
npm ci
npm run build
npm start
```

Then open [http://localhost:8080](http://localhost:8080). The `PORT` environment variable changes the port. A single Node process serves both the client and the WebSocket endpoint (`/ws`); the health check is `GET /healthz`.

Run the tests with:

```bash
npm test
```

## Project Layout

```
web/
  src/client/   Canvas client (rendering, input, HUD, voice, cosmetics)
  src/server/   Authoritative game server (rooms, roles, sabotage, voice, accounts)
  src/shared/   Shared rules, maps, role catalog, tasks, i18n (en/tr)
  public/art/   Game art and sprites
  desktop/      Electron desktop wrapper
  test/         Unit and multiplayer tests
```

The repository root also contains an earlier Unreal Engine 5 prototype of the game. The live browser version lives in `web/`.

## License

See [LICENSE](LICENSE). © 2026 WTS STUDIOS / Zeyd Özçelik. All rights reserved.

---

**Built by WTS STUDIOS.**
