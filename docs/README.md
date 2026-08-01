# Red Tetris — Documentation

Comprehensive documentation for the Red Tetris project: a networked, multiplayer Tetris built
with an exclusively Full-Stack JavaScript/TypeScript stack (React + Redux Toolkit on the client,
Node + Express + Socket.IO on the server, a shared pure game engine in between).

## Contents

| Doc | What it covers |
|---|---|
| [architecture.md](./architecture.md) | The big picture: thin-server/fat-client split, repository layout, data flow, determinism, and why the design follows the subject's constraints. |
| [game-rules.md](./game-rules.md) | How the game plays: field, the 7 tetriminoes, gravity & lock delay, controls, line clears, penalty lines, the spectrum, win conditions, solo vs multiplayer. |
| [engine.md](./engine.md) | The pure game engine (`src/shared/engine`): every type and function, and the two delicate mechanics (indestructible penalty lines, lock delay). |
| [server.md](./server.md) | The object-oriented server (`src/server`): the class model, lifecycle state machine, deterministic piece sequence, host migration, winner detection, static serving. |
| [protocol.md](./protocol.md) | The Socket.IO contract (`src/shared/protocol.ts`): every event, payload, and when it fires, plus end-to-end message flows. |
| [client.md](./client.md) | The React client (`src/client`): the Redux store, the socket middleware, hooks, selectors, the component tree, and how rendering obeys the no-canvas/no-`this` rules. |
| [testing.md](./testing.md) | The test strategy and coverage: what each layer tests, the numbers, and how to run it. |
| [deployment.md](./deployment.md) | How (and where) to deploy — including why Vercel isn't suitable for the realtime server — with env vars and a Docker option. |

## Quick start

```bash
npm install
npm run dev          # client on :5173 (HMR), server on :3000
# then open two browser tabs at:
#   http://localhost:5173/<room>/<player_name>
```

Production:

```bash
npm run build && npm start   # single Node server serves the SPA + socket.io on :3000
```

## The one-paragraph summary

Each player has a 10×20 field. Everyone in a room receives the **same sequence of pieces** (the
server is the source of truth, using a seeded 7-bag). Clearing *n* lines drops *n − 1*
**indestructible** penalty lines onto every opponent. Players see opponents' names and a live
**spectrum** (the height outline) of each opponent's field. The first player to join is the **host**
and controls start/restart; if they leave, the role migrates. The **last player standing wins**. The
game also runs solo. See [game-rules.md](./game-rules.md) for the full rules.

## Key constraints (from the subject)

These shaped the whole architecture and are enforced in code/CI:

- Client/browser code is **`this`-free** (functional only; the sole exception is the custom `Error`
  subclass). Enforced by ESLint.
- The board & piece logic are **pure functions** (`src/shared/engine`).
- The server is **object-oriented** with classes `Game`, `Player`, `Piece` (+ helpers).
- Rendering uses **CSS grid/flexbox `<div>`s** — no Canvas, SVG, jQuery, or `<table>`.
- Tests cover **≥70%** statements/functions/lines and **≥50%** branches.
- Secrets live only in a gitignored `.env`.
