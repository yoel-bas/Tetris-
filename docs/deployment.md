# Deployment

> Deployment is **not required** by the subject — the project is evaluated by cloning the repo and
> running it locally. This guide is for hosting a live demo.

## TL;DR

Deploy the whole app as **one long-running Node process** (it serves the built SPA *and* Socket.IO on a
single port) to a host that supports persistent processes and WebSockets: **Render, Railway, Fly.io**,
a VPS, etc.

```
Build command:  npm install && npm run build
Start command:  npm start            # serves dist/ + socket.io on $PORT
```

The server already reads `PORT` from the environment and binds `0.0.0.0`, so it slots into these
platforms with no code changes.

## Can I use Vercel?

**Not for the realtime server.** Vercel is excellent for static front-ends and stateless serverless
functions, but this app's server is the opposite of stateless:

- **In-memory game state** — `GameManager` keeps rooms, players, and each game's seeded 7-bag
  sequence in memory. Vercel serverless functions are ephemeral and scale to zero, so that state
  wouldn't persist or be shared across invocations.
- **Persistent WebSockets** — Socket.IO needs a long-lived connection to one process. Vercel's
  serverless functions don't host a persistent WebSocket server.

So the coordinator/room logic can't run on Vercel functions. Two options if you specifically want
Vercel:

1. **Recommended: don't.** Use a single Node host (below) — it matches the architecture (one origin
   serving SPA + sockets) with zero extra wiring.
2. **Split deployment:** host the static SPA on Vercel and the Socket.IO server on Render/Fly. Then
   the client must connect to the *external* server URL instead of same-origin. You'd add a build-time
   env var (e.g. `VITE_SERVER_URL`), pass it to `io(import.meta.env.VITE_SERVER_URL)` in
   `socketMiddleware.ts`, and enable CORS for the Vercel origin on the server. More moving parts, two
   deployments — only worth it if you must use Vercel for the front-end.

## Runtime note (already handled)

`npm start` runs the server through **`tsx`** (it executes TypeScript directly, which also avoids an
extra server compile step). `tsx` is therefore listed under **`dependencies`** (not `devDependencies`)
so it's guaranteed present at runtime even on hosts that prune dev deps. The `render.yaml` build step
runs a full `npm install` (so the build's dev-only tools — Vite, TypeScript — are present too).

## Environment variables

| Var | Default | Notes |
|---|---|---|
| `PORT` | 3000 | Most hosts inject this; the server already honors it. |
| `HOST` | 0.0.0.0 | Keep `0.0.0.0` on hosted platforms. |
| `NODE_ENV` | (unset) | Set to `production` in prod (disables dev CORS → same-origin). |
| `CLIENT_ORIGIN` | http://localhost:5173 | Only used in dev. For a split deployment, set this to your Vercel origin and keep `NODE_ENV` unset so CORS allows it. |

Do **not** commit a `.env`; it's gitignored. Set these in the host's dashboard.

## Render (set up — recommended)

A ready-to-use [`render.yaml`](../render.yaml) Blueprint is committed at the repo root:

```yaml
services:
  - type: web
    name: red-tetris
    runtime: node
    plan: free
    autoDeploy: true
    buildCommand: npm install && npm run build
    startCommand: npm start
    healthCheckPath: /
    envVars:
      - key: NODE_VERSION
        value: "22"
```

**Deploy steps:**

1. Push this repo to GitHub (already done — `origin/main`).
2. In the [Render dashboard](https://dashboard.render.com), **New → Blueprint**, and connect this
   repository. Render reads `render.yaml` and creates the `red-tetris` web service.
3. Click **Apply**. Render runs `npm install && npm run build`, then `npm start`. First build takes a
   couple of minutes.
4. Open the assigned `https://red-tetris-<hash>.onrender.com` URL, then visit
   `…/<room>/<player_name>` (two tabs to test multiplayer).

`PORT` is injected by Render and read automatically; the server binds `0.0.0.0`. `NODE_ENV=production`
is set by the `start` script (intentionally **not** a Render env var — that would prune the dev tools
the build needs). Free instances sleep after ~15 min idle (≈1 min cold start), and the filesystem is
ephemeral, so `data/scores.json` resets on restart — the core game is unaffected.

## Docker (works anywhere)

A [`Dockerfile`](../Dockerfile) and [`docker-compose.yml`](../docker-compose.yml) are committed at the
repo root. One command builds the SPA and serves it + socket.io from a single container:

```bash
docker compose up --build      # then open http://localhost:3000/<room>/<name>
docker compose down            # stop + remove
```

How it works: the image runs `npm ci` (all deps, incl. dev) + `npm run build` to produce `dist/`, then
`npm start` serves `dist/` + socket.io (the `start` script sets `NODE_ENV=production` for the app). Because
the image carries the full toolchain, the whole quality suite runs in Docker too:

```bash
docker compose run --rm redtetris npm run coverage   # tests + coverage gate
docker compose run --rm redtetris npm test            # or npm run lint / npm run typecheck
```

`PORT`/`HOST` come from the compose `environment:` block (NODE_ENV is intentionally not forced there, so
test runs stay in the proper test env); a healthcheck polls `/`. To run without compose:
`docker build -t red-tetris . && docker run -p 3000:3000 red-tetris`.

## Persistence note (bonus)

High scores are written to `data/scores.json`. On hosts with **ephemeral filesystems** (most PaaS),
that file is wiped on redeploy/restart. For durable scores you'd mount a persistent volume or swap
`ScoreStore` for a small database — not necessary for a demo or the project itself.

---

Want this wired up for real? Tell me the platform and I'll add the config (`render.yaml` /
`Dockerfile` / `fly.toml`), apply the `tsx` fix, and verify a clean `build → start`.
