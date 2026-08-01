# Red Tetris

A networked, multiplayer Tetris built with an **exclusively Full-Stack JavaScript** stack
(TypeScript). Each player has their own 10×20 field, every player in a room receives the **same
sequence of pieces**, clearing *n* lines drops *n−1* indestructible penalty lines onto opponents,
and the **last player standing wins**.

## Documentation

Comprehensive docs live in [`docs/`](./docs/README.md):
[architecture](./docs/architecture.md) ·
[game rules](./docs/game-rules.md) ·
[engine](./docs/engine.md) ·
[server](./docs/server.md) ·
[protocol](./docs/protocol.md) ·
[client](./docs/client.md) ·
[testing](./docs/testing.md) ·
[deployment](./docs/deployment.md).

## Stack

| Layer | Tech |
|---|---|
| Client | React + Redux Toolkit + React Router, bundled by **Vite** |
| Server | Node.js + **Express** + **Socket.IO** (object-oriented: `Game`, `Player`, `Piece`) |
| Game engine | Framework-free **pure functions** shared between client and server |
| Tests | **Vitest** + React Testing Library (coverage ≥70% stmt/fn/line, ≥50% branch) |

## Architecture

The server is a thin **coordinator/relay**, not a physics engine — gravity, collision, rotation and
line-clearing all run client-side in pure functions (as the subject mandates). The server owns only:

1. **Room membership & lifecycle** (host, waiting/playing/finished),
2. **The shared piece sequence** (a seeded 7-bag; clients consume it by index so timing can differ),
3. **Cross-player effects** (penalty lines, opponent spectra, alive/dead, winner detection).

```
src/
  shared/    pure, framework-free engine + the socket protocol types (used by both halves)
  server/    OOP classes (GameManager/Game/Player/Piece) + the socket/HTTP layer
  client/    React + Redux Toolkit SPA (this-free, functional)
```

## Getting started

```bash
npm install
cp .env.example .env      # adjust PORT if needed (defaults to 3000)

# Development (Vite client on :5173 with HMR, Node server on :3000):
npm run dev

# Production (build the SPA, then serve it from the Node server):
npm run build
npm start                 # http://localhost:3000
```

Join a game by opening **`http://localhost:<port>/<room>/<player_name>`** in the browser
(open two tabs with different names and the same room to play multiplayer).

### With Docker

One command builds the SPA and serves it + socket.io from a single container:

```bash
docker compose up --build
```

Then open **`http://localhost:3000/<room>/<player_name>`**. Stop it with `docker compose down`.

The image also carries the full toolchain, so the whole quality suite runs in Docker too:

```bash
docker compose run --rm redtetris npm run coverage   # tests + coverage gate
docker compose run --rm redtetris npm run lint        # or: npm test / npm run typecheck
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Run client + server together for development |
| `npm run build` | Build the production SPA bundle into `dist/` |
| `npm start` | Serve the built SPA + socket.io from the Node server |
| `npm test` | Run the test suite once |
| `npm run coverage` | Run tests with a coverage report (enforces thresholds) |
| `npm run lint` | Lint (also enforces the "no `this`" client rule) |
| `npm run typecheck` | Type-check without emitting |

## Deploy

A [`render.yaml`](./render.yaml) Blueprint is included. On [Render](https://dashboard.render.com):
**New → Blueprint → connect this repo → Apply**. It builds the SPA and serves it together with
socket.io from one free Node web service. Full guide (and other hosts): [docs/deployment.md](./docs/deployment.md).

## Controls

| Key | Action |
|---|---|
| ← / → | Move piece horizontally |
| ↑ | Rotate piece |
| ↓ | Soft drop |
| Space | Hard drop |

On phones and tablets, on-screen touch buttons (move · rotate · soft/hard drop, with press-and-hold
to repeat) appear automatically — no keyboard needed.

## Bonus features

- **Scoring system** — points scale with the number of lines cleared at once.
- **Persistent high scores** — best score per player is saved to a gitignored
  `data/scores.json` (survives restarts); the all-time top scores show on the game-over screen.
- **Game modes** (host-selectable in the lobby): **invisible pieces** and **increased gravity**.

## Testing

```bash
npm test         # run the suite
npm run coverage # run with coverage (thresholds enforced)
```

The pure engine, the server classes, the socket layer (real socket.io client/server
integration tests), the Redux store/middleware, and the React components are all covered.
Coverage comfortably exceeds the subject's bar (≥70% statements/functions/lines, ≥50% branches).

## Constraints honored (from the subject)

- Client/browser code is **`this`-free** (functional; the only `this` is in custom `Error` subclasses) — enforced by ESLint.
- Board & piece logic are **pure functions**.
- Server code is **object-oriented** with `Game`, `Player`, `Piece` classes.
- Rendering uses **CSS grid/flexbox `<div>`s** — no Canvas, SVG, jQuery, or `<table>`.
- Secrets live in a **gitignored `.env`**.
