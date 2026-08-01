# Red Tetris — Defense Guide (explained simply)

> This is your study + defense cheat-sheet. It explains the **whole** project in plain English:
> what it is, how it works, why every choice was made, where everything lives in the code, the
> exact rules the evaluator checks, a demo script, and a big list of likely questions with answers.
>
> Read it top to bottom once. During the defense, jump to the section you need.
>
> (This file is just for you. Keep it, or `git rm --cached DEFENSE.md` + add to `.gitignore` if you
> don't want it in the submission. It doesn't affect anything.)

---

## Table of contents

1. [The 30-second pitch](#1-the-30-second-pitch)
2. [The big picture (architecture in plain English)](#2-the-big-picture)
3. [The tech stack & why each piece](#3-the-tech-stack--why)
4. [How to run it (for the demo)](#4-how-to-run-it)
5. [The rules of the game](#5-the-rules-of-the-game)
6. [The graded constraints — checklist + where to point](#6-the-graded-constraints)
7. [Code tour — folder by folder](#7-code-tour)
8. [The 6 clever bits they'll grill you on](#8-the-6-clever-bits)
9. [Testing explained](#9-testing-explained)
10. [The bonuses](#10-the-bonuses)
11. [Deployment (Render)](#11-deployment)
12. [Anticipated defense questions + answers](#12-defense-qa)
13. [Live demo script (do this in front of the evaluator)](#13-demo-script)
14. [Glossary (every weird word)](#14-glossary)
15. [Quick file map](#15-quick-file-map)

---

## 1. The 30-second pitch

**Red Tetris is an online multiplayer Tetris.** Everyone in the same "room" plays the *same* falling
pieces in the *same* order. When you clear lines, your opponents get junk lines dumped at the bottom of
their board. You can see a little outline ("spectrum") of each opponent's board. **Last player still
alive wins.** It also works solo (one player).

It's built **only with JavaScript/TypeScript** (the assignment's rule): React in the browser, Node.js on
the server, talking to each other in real time over **socket.io**.

If someone asks "what did you build?": *"A networked multiplayer Tetris. The browser runs the game with
pure functions and React; a Node server coordinates the rooms, hands everyone the same piece sequence,
and relays attacks between players over websockets."*

---

## 2. The big picture

### The one idea that explains the whole design: **thin server, fat client**

Think of it like a **board-game night**:

- **Each player (the browser/client)** has their *own* Tetris board in front of them and plays it
  themselves — pieces fall, you move them, lines clear. All the actual *game physics* happen in the
  browser.
- **The server is the "referee" in the middle of the table.** It does NOT play anyone's game. It only:
  1. Keeps the list of who's in each room and who's the host.
  2. Reads out the **same shuffled deck of pieces** to everyone (so everyone gets identical pieces).
  3. Passes **attacks** (penalty lines) and **opponent outlines** (spectrums) between players, and
     decides **who won**.

Why this split? Because the assignment **requires** the game logic (board + pieces) to be written as
**pure functions in the browser**. If the logic must live in the browser, the server *can't* be the
thing simulating gravity. So the server becomes a lightweight coordinator. This is the single most
important sentence to be able to say in your defense.

### The three parts of the code

```
src/
├── shared/   ← code BOTH sides use. The pure game "engine" + the message format.
├── server/   ← Node.js referee. Written with classes (object-oriented).
└── client/   ← the browser app (React). Written functionally, no `this`.
```

`shared/` is the clever bit: the **engine** (the rules for pieces/board) lives there as pure functions,
and the client uses it to actually play. The server reuses the same piece-shape tables so the server
and every browser **agree on exactly what each piece looks like** — that's what guarantees fairness.

### What happens, start to finish (the lifecycle)

1. You open `http://<server>/<room>/<yourname>` in the browser.
2. The browser app loads, connects to the server over socket.io, and says "I want to join room X as
   name Y."
3. First person in the room becomes the **host** (they get a Start button).
4. Host clicks **Start** → server tells everyone "go!" and sends the first batch of pieces.
5. Everyone plays their own board. As you play:
   - Your browser asks the server for more pieces when it runs low (always the same sequence).
   - When you clear ≥2 lines, the server tells your opponents to add penalty lines.
   - Your board outline (spectrum) is sent to opponents so they can see your "shape."
6. When you top out (can't fit a new piece), you're out. **Last one standing wins.**
7. Host can restart for another round.

---

## 3. The tech stack & why

| Layer | What we used | Why (say this in defense) |
|---|---|---|
| Language | **TypeScript** | "JavaScript with types." Catches mistakes before running. The subject allows it (it compiles to JS). |
| Browser UI | **React** | The subject recommends it. Lets us build the UI from small "components" (functions that return HTML). |
| Browser state | **Redux Toolkit** | One central box that holds all the game state. The subject recommends Redux. Makes state changes predictable + testable. |
| Routing | **React Router** | Turns the URL `/room/name` into "show this screen." |
| Bundler/dev | **Vite** | Modern, fast tool that turns our source into the `bundle.js` the browser loads, and gives instant reload while developing. |
| Server | **Node.js + Express** | Node runs JavaScript on the server. Express serves the files (HTML, JS) over HTTP. |
| Real-time | **Socket.IO** | A library on top of WebSockets for instant two-way messages (server↔browser). The subject requires socket.io. |
| Tests | **Vitest** + React Testing Library | Runs our automated tests and measures coverage. |

**One-liner for "is this Full-Stack JavaScript?":** *Yes — every line is TypeScript/JavaScript: React
in the browser, Node on the server, and a shared engine in between.*

---

## 4. How to run it

You'll most likely **clone and run it locally** during the eval. Commands:

```bash
npm install          # install dependencies (once)

# Development (two processes, auto-reload):
npm run dev          # browser app on http://localhost:5173 , server on :3000

# Production (one server serves everything):
npm run build        # makes the optimized bundle in dist/
npm start            # serves it on http://localhost:3000

# Quality:
npm test             # run all tests
npm run coverage     # tests + coverage report (the 70%/50% gate)
npm run lint         # checks code rules (including the "no this" rule)
npm run typecheck    # checks TypeScript types
```

**To play:** open `http://localhost:5173/<room>/<name>` (dev) or `http://localhost:3000/<room>/<name>`
(prod). Example: `http://localhost:5173/arena/alice`. Open a **second browser tab** with a different
name and the **same room** to test multiplayer.

> Live demo deploy (bonus, optional): **https://tetris-rvwb.onrender.com** (free host — first load can
> take ~50s if it's been asleep).

---

## 5. The rules of the game

- **Board:** each player has a grid **10 wide × 20 tall**.
- **7 pieces** (the classic Tetris shapes), each a fixed color:
  I=cyan, O=yellow, T=purple, S=green, Z=red, J=blue, L=orange. Each can rotate into 4 orientations.
- **Controls:** **← →** move, **↑** rotate, **↓** soft drop (down faster), **Space** hard drop (slam to
  the bottom and lock instantly).
- **Gravity:** pieces fall one row at a constant speed (every 800 ms normally; 320 ms in fast mode).
- **Lock delay:** when a piece lands it doesn't freeze instantly — you get ~150 ms to still nudge it
  (this matches the subject's "immobile only on the next frame"). Hard drop skips this.
- **Clearing lines:** fill a whole row and it disappears (with a quick flash animation).
- **Attacks (penalty lines):** when you clear **n** lines at once, every **opponent** gets **n − 1**
  indestructible junk lines pushed up from the bottom of *their* board. (Clear 1 line = no attack; clear
  4 = send 3.) Junk lines can **never** be cleared — they just shrink your space.
- **Spectrum:** opponents don't see your full board, just an **outline** — the height of each of your 10
  columns. Updates live.
- **Winning:** there's **no score-to-win** (score is a bonus). You lose when a new piece can't fit
  (you "top out"). **The last player alive wins.** Solo: the game just ends when you top out.
- **Rooms & host:** the **first** person to join is the **host** (controls Start/Restart). If the host
  leaves, someone else automatically becomes host. Once a game has started, **no new players can join**
  until the next round. Many rooms can run at once.

---

## 6. The graded constraints

These are the **rules from the subject the evaluator will check**. For each: what it means, and exactly
**how we satisfy it + where to point** in the code.

| # | Rule (from subject) | How we satisfy it | Point to |
|---|---|---|---|
| 1 | **Client must not use `this`** (functional style) | All client code is functions + React Hooks. A lint rule *bans* the `this` keyword in `src/client` and `src/shared`. The ONLY allowed `this` is in a custom Error class. | `src/client/**`, the ESLint rule in `eslint.config.js`, exception `src/shared/errors.ts`. Run `npm run lint`. |
| 2 | **Board & piece logic = pure functions** | The whole game "engine" is pure functions: same input → same output, no mutation, no side effects. | `src/shared/engine/` (`board.ts`, `lines.ts`, `moves.ts`, `tetriminoes.ts`). There's even a test that freezes a board and runs every function. |
| 3 | **Server must be object-oriented (classes Player, Piece, Game)** | The server is built from classes. | `src/server/game/` → `Game.ts`, `Player.ts`, `Piece.ts` (+ `GameManager`, `SevenBag`, `ScoreStore`). |
| 4 | **No Canvas, SVG, jQuery, `<table>`. Use grid/flexbox** | The board is a CSS **grid** of `<div>`s. No canvas/svg/table anywhere. | `src/client/components/Board.tsx`, `Cell.tsx`, `styles/index.css`. |
| 5 | **Single Page Application** (loads `index.html` + `bundle.js`, no more HTML) | Vite builds exactly that. The server serves `index.html` for every route. | `index.html`, `dist/` after build, `src/server/http/staticServer.ts`. |
| 6 | **HTTP + socket.io** | Express serves files over HTTP; socket.io handles real-time messages, both on one port. | `src/server/index.ts`, `src/server/net/`. |
| 7 | **URL `/<room>/<player>`** | React Router route `/:room/:playerName`. | `src/client/App.tsx`, `src/client/components/GameRoute.tsx`. |
| 8 | **Everyone gets the same pieces** | Server owns one seeded shuffled sequence; clients pull pieces by index. | `src/server/game/SevenBag.ts`, `Game.ts` (`pieceAt`). |
| 9 | **n − 1 indestructible penalty lines** | Computed on the server, applied as un-clearable `'X'` cells on the client. | `Game.applyLineClear`, `src/shared/engine/lines.ts` (`addPenaltyLines`, `clearLines`). |
| 10 | **Spectrum, real-time** | Client computes 10 column heights and sends them; server relays to opponents. | `computeSpectrum` in `board.ts`, `OpponentSpectrum.tsx`. |
| 11 | **Host + migration, last-one-wins, solo ok** | All in the `Game` class. | `Game.ts` (`addPlayer`, `removePlayer`, `checkEnd`). |
| 12 | **Tests ≥70% statements/functions/lines, ≥50% branches** | We're at ~91% / 92% / 93% / 77%. Enforced automatically. | `npm run coverage`. Config in `vitest.config.ts`. |
| 13 | **Secrets in a gitignored `.env`** | Config is read from `.env`, which is gitignored. Only `.env.example` is committed. | `.gitignore`, `.env.example`, `src/server/index.ts`. |

> Tip: in the defense you can literally open this table and walk the evaluator through each row.

---

## 7. Code tour

Plain-English explanation of each important file.

### `src/shared/` — used by both sides

- **`engine/types.ts`** — the basic "vocabulary": what a `Cell` is (`0` = empty, `1–7` = colored block,
  `'X'` = junk/penalty), what a `Board` is (a grid `board[y][x]`), what a `Piece` is (type + rotation +
  position).
- **`engine/tetriminoes.ts`** — the 7 piece shapes, each drawn out as little grids for all 4 rotations,
  plus their colors and where they spawn. "Rotating" is just picking the next pre-drawn grid (no math).
- **`engine/board.ts`** — pure functions on the board: make an empty board, check if a piece *collides*
  (hits a wall/floor/other blocks), *merge* a piece into the board, compute the *spectrum* (column
  heights), check *top-out*.
- **`engine/lines.ts`** — clearing lines (`clearLines`), adding penalty lines (`addPenaltyLines`), and
  `getFullRows` (which rows are complete, used for the flash animation). **Key detail:** a row clears
  only if it's full **and** has no `'X'` cell — that's why junk lines are indestructible.
- **`engine/moves.ts`** — move left/right, rotate (with simple "wall kick" nudges), soft drop, hard
  drop, `isGrounded` (is it resting?), `lockPiece` (merge + clear).
- **`protocol.ts`** — the **list of messages** the client and server send each other, with their exact
  shapes. Importing it on both sides means they can never disagree about message format.
- **`constants.ts`** — numbers: board size (10×20), gravity speeds, the animation timings, etc.
- **`errors.ts`** — a custom `GameError` class. This is the ONE place `this` is allowed (the subject
  explicitly permits it for Error subclasses).

### `src/server/` — the Node referee (classes)

- **`index.ts`** — the entry point. Reads config from `.env`, starts the HTTP server + socket.io on one
  port, creates the `GameManager` and the score store.
- **`http/staticServer.ts`** — serves `index.html`, `bundle.js`, assets. **Catch-all:** any unknown URL
  returns `index.html` so deep links like `/arena/alice` work on refresh (that's how a SPA does routing).
- **`net/ioServer.ts`** — creates the socket.io server.
- **`net/handlers.ts`** — the "switchboard": when a message arrives (join, start, lineClear, …) it calls
  the right method on the `Game`. **No game logic here** — it just wires messages to the classes.
- **`game/GameManager.ts`** — keeps the map of all rooms, and a lookup from socket → player (so when
  someone disconnects we know who left).
- **`game/Game.ts`** — the heart of the server: the players, the host, the room state
  (WAITING/PLAYING/FINISHED), the shared piece sequence, host migration, penalty math, win detection.
- **`game/Player.ts`** — one participant: name, are-they-host, are-they-alive, how many pieces they've
  taken, their score, their last spectrum.
- **`game/Piece.ts`** — wraps a piece type; gives its color/shape/spawn from the shared tables.
- **`game/SevenBag.ts` + `rng.ts`** — the shuffled-deck generator (see clever bit #1).
- **`game/ScoreStore.ts`** — saves best scores to a file (bonus).

### `src/client/` — the browser app (React, no `this`)

- **`main.tsx`** — boots React and connects the Redux store.
- **`App.tsx`** — the routes: `/` (join form), `/:room/:playerName` (the game), and a 404.
- **`store/`** — the central state box (Redux):
  - **`gameSlice.ts`** — *your* game: board, current piece, queue of next pieces, score, etc., and the
    functions ("reducers") that change them by calling the pure engine.
  - **`roomSlice.ts`** — lobby/multiplayer state: who's in the room, who's host, opponents' spectrums,
    the winner.
  - **`socketMiddleware.ts`** — the ONLY place that talks to socket.io. Incoming messages become state
    changes; certain state changes send outgoing messages. (See clever bit on this below.)
- **`hooks/`** — small reusable behaviors:
  - **`useGameLoop.ts`** — the "clock" that drops the piece every X ms.
  - **`useKeyboard.ts`** — turns key presses into moves.
  - **`useLockDelay.ts`** — the short timer that locks a landed piece (~150 ms).
  - **`useBoardAnimations.ts`** — runs the line-clear flash and the lock "pop" timings.
  - **`useSocketConnect.ts`** — connect/join when the page opens.
- **`selectors/displayBoard.ts`** — combines the locked board + the falling piece + the "ghost" preview
  into the grid that's actually drawn.
- **`components/`** — the screens and pieces of UI: `Board`, `Cell`, `Lobby`, `GameView`,
  `OpponentSpectrum`, `GameOver`, `HostControls`, `JoinForm`, etc.
- **`styles/index.css`** — all the visual style; the board grid; the flash/pop animations.

---

## 8. The 6 clever bits

These are the things evaluators love to ask about. Understand these 6 and you're 90% ready.

### #1 — How does everyone get the *same* pieces?

Tetris pieces are random — but in multiplayer, **everyone must get the identical random sequence**,
otherwise it's unfair.

Solution: the **server** is the single source of truth. It makes one shuffled sequence using a
**"7-bag"**: take all 7 pieces, shuffle them, deal them out; when empty, shuffle a fresh 7; repeat. (This
also means you never get droughts of one piece.) The shuffle uses a **seeded random generator** — a seed
is just a starting number; the same seed always produces the same "random" sequence (so it's
reproducible and testable).

Each player has a **cursor** (an index) into this one shared sequence. When your browser needs piece #20,
it asks the server "what's piece #20?" and the server always answers the same thing. A fast player at #50
and a slow player at #10 read from the **same list** — they just consume it at different speeds. That's
why it's identical for everyone "even at different times."

*Where:* `SevenBag.ts` (the deck), `Game.pieceAt(index)` (the answer), client asks via the
`client:getPieces` message.

### #2 — How are penalty lines "indestructible"?

A normal block is a number 1–7. A **penalty cell is the letter `'X'`**. The line-clearing function only
removes a row if it's **completely full AND contains no `'X'`**:

```
clear the row IF: every cell is not empty  AND  no cell is 'X'
```

A penalty line is full but made of `'X'`, so it never matches → it can never be cleared. It just sits at
the bottom and pushes your stack up. When you clear `n` lines, the server tells opponents to add `n − 1`
of these. *Where:* `lines.ts` (`clearLines`, `addPenaltyLines`), `Game.applyLineClear`.

### #3 — What's the spectrum and how is it sent?

The spectrum is a tiny "shadow" of your board: for each of the 10 columns, **how tall is the stack**.
It's just 10 numbers. Your browser computes it (`computeSpectrum`) whenever your board changes and sends
it to the server; the server forwards it to your opponents, who draw a little gray mini-board from those
heights. The server forwards it (it never sees your real board) because the board only exists in the
browser. *Where:* `computeSpectrum` in `board.ts`, sent via `client:spectrum`, drawn by
`OpponentSpectrum.tsx`.

### #4 — How does the lock delay work (and why a timer)?

When a piece lands, locking it *instantly* feels harsh and breaks the subject's rule that you can adjust
it "on the next frame." But waiting a full gravity tick (up to 800 ms) feels *floaty*. So: when a piece
becomes grounded, a **short 150 ms timer** starts; when it fires, the piece locks. Moving/rotating
restarts the timer (so you get your last-moment adjustment). Hard drop ignores all this and locks now.
*Where:* `useLockDelay.ts` (the timer) → dispatches `lockNow`; gravity (`tick`) no longer locks.

### #5 — Host, host-migration, and winner detection

- **Host** = the first player to join (stored as `hostId`). Only the host gets Start/Restart.
- **Migration:** if the host disconnects, the `Game` promotes the **oldest remaining player** to host
  and tells everyone.
- **Winner:** every time a player tops out (or disconnects), the server checks: in a multiplayer game,
  if only **one** player is still alive, that player **wins** and the round ends. Solo: ends when the
  single player tops out (no winner banner).
- **Join lock:** you can only join while the room is WAITING or FINISHED, never while PLAYING.

*Where:* all in `Game.ts` (`addPlayer`, `removePlayer`, `markDead`, `checkEnd`).

### #6 — The paradigm split: functional client, OOP server (and "no this")

The subject deliberately makes you use **two different programming styles**:

- **Client = functional, no `this`.** React function components + Hooks + a Redux store. Why no `this`?
  To force a functional style (pure functions, immutable data) instead of object-oriented. We enforce it
  with an **ESLint rule** that errors on the `this` keyword in `src/client` and `src/shared`.
- **Server = object-oriented.** Classes `Game`, `Player`, `Piece`, etc. — they hold state and have
  methods. This is the natural style for "things that change over time" like a game room.
- **The engine is pure functions** (in `shared/`) so the game rules are easy to test and reuse on both
  sides.

If asked "what is a pure function?": *a function that, given the same inputs, always returns the same
output and changes nothing outside itself (no mutation, no I/O).* Our engine never edits the board you
pass in — it returns a brand-new board.

#### Bonus clever bit — the socket middleware (one place for all networking)

In Redux, **"reducers" change state and must be pure** (no networking). So where do the socket messages
go? In a **middleware** — a layer that sits between "dispatching an action" and "the reducer running."
Our `socketMiddleware.ts` is the *only* thing that touches socket.io: it turns incoming server messages
into state changes, and watches state changes to send outgoing messages (e.g., your board changed → send
your spectrum; you cleared lines → send the attack; you topped out → tell the server). This keeps
components dumb (they just "dispatch") and keeps reducers pure.

---

## 9. Testing explained

**Why tests?** The subject requires automated tests covering ≥70% of statements/functions/lines and
≥50% of branches. Tests prove the game logic is correct and catch regressions.

**The 4 coverage numbers (what they mean, simply):**
- **Statements** — % of individual instructions that ran during tests.
- **Functions** — % of functions that got called.
- **Lines** — % of lines of code that ran.
- **Branches** — % of decision paths taken (e.g., both the `if` and the `else`).

**How to show it:** `npm run coverage`. It prints a table and **fails** if below the gate (the gate is
configured in `vitest.config.ts`). We're comfortably above: ~91% / 77% / 92% / 93% with **155 tests**.

**What's tested (so you can describe it):**
- The **pure engine** (biggest chunk — easy to test because pure): every piece/rotation, collisions,
  line clears (including that junk lines never clear), penalties, movement, spectrum.
- The **server classes**: the 7-bag is deterministic, two players get identical pieces, host migration,
  penalty math, winner detection, score persistence.
- **Real socket tests**: a real server + real socket client connect and we check join/start/penalty/
  spectrum/winner/host-migration over the actual wire.
- **The React side**: reducers, the socket middleware (with a fake socket), the hooks (with fake
  timers), and components rendered with React Testing Library.

If asked "what kind of tests?": *unit tests for the pure logic and classes, integration tests for the
socket layer (real client+server), and component tests for the UI.*

---

## 10. The bonuses

The subject says bonuses only count if the mandatory part is complete (it is). We did:

1. **Scoring system** — you earn points for clearing lines (more for clearing several at once:
   100/300/500/800 for 1/2/3/4 lines). Shown live during play.
2. **Persistent high scores** — best score per player name is **saved to a file** (`data/scores.json`,
   which is gitignored) so it survives server restarts; the all-time top scores show on the game-over
   screen. *Where:* `ScoreStore.ts`.
3. **Game modes** (host toggles them in the lobby):
   - **Invisible pieces** — the falling piece is hidden (it still locks normally). Pure render trick.
   - **Increased gravity** — pieces fall faster.

How to demo: in the lobby, the host ticks "Invisible pieces" / "Increased gravity" before Start.

---

## 11. Deployment

Not required by the subject (it's evaluated by running locally), but we deployed a live demo to
**Render** (a free host that runs a real Node process — needed because socket.io needs a always-on
server, unlike Vercel which is serverless).

- It's one web service that builds the app and serves it + socket.io on one port.
- Config is in `render.yaml`. It auto-deploys when we push to `main`.
- Free tier sleeps after 15 min idle, so the first visit can take ~50s to wake.

If asked "could you use Vercel?": *No — Vercel is serverless and can't keep a persistent websocket
server with in-memory game state. A long-running Node host (Render/Railway/Fly) is required.*

---

## 12. Defense Q&A

Short, confident answers to likely questions.

**Q: Walk me through what happens when I open the URL.**
A: React Router reads `/room/name`. The app connects to the server over socket.io and sends a `join`
message. The server puts me in that room (creating it if new), makes me host if I'm first, and replies
with the room state. I see the lobby; the host starts the game.

**Q: How do all players get the same pieces?**
A: The server holds one shuffled sequence (a seeded 7-bag). Each client pulls pieces by index; the same
index always returns the same piece, so everyone gets an identical sequence regardless of speed.

**Q: Why is the client functional (no `this`) but the server object-oriented?**
A: It's the subject's requirement, and it makes pedagogical sense: the browser game state suits a
functional/immutable style (pure functions + Redux), while the server's long-lived rooms suit classes.

**Q: Prove there's no `this` in the client.**
A: `npm run lint` — an ESLint rule bans the `this` keyword in `src/client` and `src/shared`. The only
exception is the `GameError` class in `errors.ts` (the subject allows `this` for Error subclasses).

**Q: Show me a pure function.**
A: e.g. `clearLines(board)` in `shared/engine/lines.ts` — it takes a board, returns a *new* board with
full rows removed, and never modifies the input. There's a test that deep-freezes a board and runs every
engine function to prove nothing mutates.

**Q: What's a reducer / what's middleware (Redux)?**
A: A reducer is a pure function `(state, action) → newState`; it's the only way state changes. Middleware
sits around reducers and can do side effects — ours does all the socket.io networking.

**Q: How do penalty lines work and why can't they be cleared?**
A: Clearing `n` lines sends `n − 1` to opponents. A penalty cell is the value `'X'`; the line-clear rule
only removes rows that are full **and** contain no `'X'`, so junk lines never clear.

**Q: What's the spectrum and how is it transmitted?**
A: 10 numbers = the height of each column. The client computes it and sends it; the server relays it to
opponents who draw a mini board. The server never has the real board (it lives in the browser).

**Q: What happens if the host leaves mid-game?**
A: The server promotes the oldest remaining player to host and broadcasts the new lobby. The game keeps
going; the win condition is re-checked in case the leaver's exit ended the round.

**Q: How does the game decide the winner?**
A: After any player dies or leaves, if only one is still alive in a multiplayer game, that player wins
and the room goes to FINISHED. Solo ends with no winner when the player tops out.

**Q: What if two players clear lines at the exact same time?**
A: socket.io processes messages one at a time on a single thread, so there's no true simultaneity — each
`lineClear` is handled in order and each sends its own attack. No shared board to corrupt.

**Q: What happens if I refresh on `/arena/alice`?**
A: The server's catch-all route returns `index.html` for any path, so the SPA loads and React Router
re-parses the URL. (That's the "SPA deep-link fallback.")

**Q: Why socket.io instead of plain WebSocket or HTTP polling?**
A: The subject requires it; it gives reliable real-time two-way events, rooms, automatic reconnection,
and acknowledgements out of the box.

**Q: Why Redux and not just React state?**
A: The subject recommends it; it centralizes game + room state, makes updates predictable and testable,
and the middleware gives one clean place for all networking.

**Q: How is gravity / the falling implemented?**
A: A hook (`useGameLoop`) dispatches a `tick` every `gravityMs`; `tick` moves the piece down one row via
the pure `softDrop`. Locking is a separate short timer (lock delay).

**Q: Can it run solo?**
A: Yes — one player in a room; the game just ends when they top out.

**Q: Where are your secrets / config?**
A: In a gitignored `.env` (only `.env.example` is committed). The server reads `PORT`, `HOST`, etc. from
it. There are no real secrets in this project, but the mechanism is there.

**Q: What did you find hardest?** (have a genuine answer ready)
A: Good honest answers: guaranteeing identical pieces for everyone (the seeded shared sequence + pull-by-
index); making the lock delay feel right (decoupling it from gravity into its own timer); and animating
the line clear without breaking the synchronous game logic (a two-phase flash → collapse).

---

## 13. Demo script

Do this, in order, in front of the evaluator. Have **two browser tabs** ready.

1. **Show it runs:** `npm install`, then `npm run dev`. Open `http://localhost:5173/arena/alice`.
2. **Lobby + host:** point out "alice" is host (Start button + mode toggles).
3. **Solo play:** click Start. Show pieces falling, moving (←→), rotating (↑), soft drop (↓), hard drop
   (Space), a line clearing with the flash, score going up.
4. **Multiplayer:** open a 2nd tab `http://localhost:5173/arena/bob`. Show both players appear in alice's
   lobby (real-time). Start. Show **both boards get the same pieces**.
5. **Attack:** clear 2+ lines on one board → show gray penalty lines appear on the other.
6. **Spectrum:** point at the opponent mini-board updating live.
7. **Winner:** let one player top out → the other sees "You win!".
8. **Host migration:** close the host tab → show the other tab becomes host.
9. **Bonus:** restart with "Invisible pieces" and "Increased gravity" toggled on.
10. **Constraints:** run `npm run lint` (no `this`), `npm run coverage` (show ≥70/50), and open
    `Board.tsx` to show it's `<div>`s in a CSS grid (no canvas/table). Open `Game.ts`/`Player.ts` for the
    classes, and `engine/lines.ts` for the pure functions.

> If WiFi/port issues: everything works fully **offline/localhost** — you don't need the internet or the
> Render deploy for the eval.

---

## 14. Glossary

- **Tetrimino / tetromino** — a Tetris piece (4 blocks). There are 7: I, O, T, S, Z, J, L.
- **SPA (Single Page Application)** — the browser loads one HTML page + one JS bundle, and JavaScript
  swaps the screens; it never reloads a new HTML file.
- **Client / server** — client = the browser app; server = the Node program they all connect to.
- **socket.io / WebSocket** — a persistent two-way connection so the server can push messages instantly
  (not just answer requests).
- **Pure function** — same input → same output, no side effects, doesn't change its inputs.
- **Immutable** — never modified in place; you make a new copy with the change.
- **Reducer** — a pure function that computes the next state from the current state + an action.
- **Action** — a small object describing "something happened" (e.g., `moveLeft`).
- **Middleware (Redux)** — code that runs around reducers; where we put side effects (networking).
- **Hook (React)** — a function like `useEffect`/`useState` that adds behavior to a component.
- **Component** — a function that returns a piece of UI.
- **Seed** — a starting number for a random generator; same seed → same "random" sequence.
- **7-bag** — a randomizer that deals all 7 pieces (shuffled) before repeating any.
- **Spectrum** — the 10 column-heights outline of a player's board shown to opponents.
- **Lock / lock delay** — when a landed piece becomes part of the pile; the short grace before that.
- **Top out** — a new piece can't fit → you lose.
- **Host** — the player who controls start/restart (the first to join).
- **Coverage** — how much of the code the tests exercise (4 metrics).
- **ESLint** — a tool that checks code against rules (we use it to forbid `this`).
- **Vite** — the build tool that creates `bundle.js` and runs the dev server.
- **Redux Toolkit (RTK)** — the modern, less-boilerplate way to use Redux.

---

## 15. Quick file map

```
index.html                      the SPA shell (loads the bundle)
render.yaml                     deploy config (bonus)
vitest.config.ts                test + coverage gate (70/70/70/50)
eslint.config.js                lint rules incl. the "no this" rule
.env.example / .gitignore       config + secrets handling

src/shared/
  constants.ts                  sizes, speeds, timings
  protocol.ts                   the socket message formats (shared contract)
  errors.ts                     GameError (the one allowed `this`)
  engine/
    types.ts                    Cell / Board / Piece definitions
    tetriminoes.ts              the 7 shapes, colors, spawns
    board.ts                    collide / merge / spectrum / top-out
    lines.ts                    clearLines / addPenaltyLines / getFullRows
    moves.ts                    move / rotate / drops / lock

src/server/
  index.ts                      boots HTTP + socket.io
  http/staticServer.ts          serves the SPA + deep-link fallback
  net/ioServer.ts, handlers.ts  the socket switchboard
  game/
    GameManager.ts              all rooms + socket→player lookup
    Game.ts                     room: players, host, sequence, penalties, winner
    Player.ts, Piece.ts         the required classes
    SevenBag.ts, rng.ts         the shared shuffled piece sequence
    ScoreStore.ts               persistent high scores (bonus)

src/client/
  main.tsx, App.tsx             boot + routes
  store/                        gameSlice, roomSlice, socketMiddleware
  hooks/                        gameLoop, keyboard, lockDelay, animations, socketConnect
  selectors/displayBoard.ts     builds the grid that's drawn
  components/                   Board, Cell, Lobby, GameView, OpponentSpectrum, GameOver, ...
  styles/index.css              styling + flash/pop animations

docs/                           deeper technical docs (architecture, engine, server, protocol, ...)
```

---

### Final confidence checklist before you walk in

- [ ] I can run it: `npm install` → `npm run dev` → open two tabs.
- [ ] I can explain **thin server / fat client** in one sentence.
- [ ] I can explain **same pieces for everyone** (seeded 7-bag + pull by index).
- [ ] I can explain **indestructible penalty lines** (`'X'` + the clear rule).
- [ ] I can show **no `this`** (lint) and a **pure function** (engine).
- [ ] I can point to the **server classes** (`Game`/`Player`/`Piece`).
- [ ] I can show **coverage ≥ 70/50** (`npm run coverage`).
- [ ] I can demo **multiplayer**: same pieces, attacks, spectrum, winner, host migration.
- [ ] I can name the **bonuses** (scoring, persistence, invisible, fast gravity).

You built a complete, well-tested, real multiplayer game. Walk in confident. 🎮
