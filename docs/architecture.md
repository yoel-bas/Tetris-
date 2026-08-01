# Architecture

## Guiding principle: thin authoritative server, fat client

The subject mandates that the **board and piece logic be pure functions on the client**. That single
rule decides the whole architecture: the server cannot be the physics engine, because the physics
(gravity, collision, rotation, line-clearing) must live client-side. So the server is a **coordinator
and relay**, and each client runs its own simulation using a shared pure engine.

The server is the single source of truth for exactly three things:

1. **Room membership & lifecycle** — who is in a room, who is host, and whether the room is
   `WAITING`, `PLAYING`, or `FINISHED`.
2. **The shared piece sequence** — a seeded **7-bag** stream. Clients consume it *by index*, so two
   players can be at different points in the same identical sequence.
3. **Cross-player effects** — penalty-line fan-out, spectrum relay, alive/dead tracking, and winner
   detection.

Everything else — the actual board contents, where the active piece is, when it locks — is the
client's concern. The board never lives on the server.

## Component overview

```mermaid
flowchart LR
  subgraph Client["Client (browser SPA, this-free)"]
    UI["React components<br/>(CSS-grid board)"]
    Store["Redux Toolkit store<br/>gameSlice + roomSlice"]
    MW["socketMiddleware<br/>(the only socket)"]
    Eng1["shared/engine<br/>(pure functions)"]
    UI --> Store
    Store --> UI
    Store <--> MW
    Store --> Eng1
  end

  subgraph Server["Node server (OOP)"]
    IO["Socket.IO + handlers"]
    GM["GameManager"]
    Game["Game / Player / Piece<br/>SevenBag / ScoreStore"]
    HTTP["Express static + SPA fallback"]
    IO --> GM --> Game
    Eng2["shared/engine<br/>(piece tables)"]
    Game --> Eng2
  end

  MW <-->|"socket.io events"| IO
  Browser["Browser"] -->|"HTTP GET /, /assets, /room/name"| HTTP
  HTTP -->|"index.html + bundle.js"| Browser
```

The `shared/` directory (engine + protocol types) is imported by **both** halves. That is what lets
the client and server agree, byte-for-byte, on each piece's shape and spawn coordinates, and keeps the
wire protocol type-checked end to end.

## Repository layout

```
src/
├── shared/                 # imported by BOTH client and server
│   ├── protocol.ts         # the typed Socket.IO contract (events + payloads)
│   ├── constants.ts        # BOARD_WIDTH/HEIGHT, gravity presets, LOOKAHEAD, ...
│   ├── errors.ts           # GameError (the one allowed use of `this` in shared/client)
│   └── engine/             # the PURE game engine
│       ├── types.ts        # Cell, Board, Piece, Position, Spectrum, ...
│       ├── tetriminoes.ts  # the 7 shapes × 4 rotations, colors, spawn
│       ├── board.ts        # createEmptyBoard, collides, mergePiece, computeSpectrum, isTopOut
│       ├── lines.ts        # clearLines (skips 'X'), addPenaltyLines, isStackOverflowing
│       ├── moves.ts        # move, rotate (+kick), softDrop, hardDropPiece, isGrounded, lockPiece
│       └── index.ts        # barrel
│
├── server/                 # OBJECT-ORIENTED; transport-agnostic core + thin socket layer
│   ├── index.ts            # entry: env, HTTP + socket.io on one port
│   ├── http/staticServer.ts# express.static(dist) + SPA deep-link fallback
│   ├── net/ioServer.ts     # creates the typed socket.io server
│   ├── net/handlers.ts     # maps every socket event to the game classes (no game logic here)
│   └── game/
│       ├── GameManager.ts  # room registry + socket→player index
│       ├── Game.ts         # lifecycle, shared sequence, host migration, penalties, winner
│       ├── Player.ts       # identity, piece cursor, alive flag, score, spectrum
│       ├── Piece.ts        # canonical type → shape/color/spawn
│       ├── SevenBag.ts     # seeded 7-bag generator
│       ├── rng.ts          # mulberry32 PRNG + Fisher–Yates shuffle
│       └── ScoreStore.ts   # bonus: persistent high scores
│
└── client/                 # React + Redux Toolkit SPA (this-free, functional)
    ├── main.tsx            # createRoot + <Provider> + <App/>
    ├── App.tsx             # BrowserRouter route table
    ├── errors.ts           # (reserved) client Error subclass slot
    ├── store/              # store.ts, gameSlice.ts, roomSlice.ts, socketMiddleware.ts, hooks.ts
    ├── hooks/              # useGameLoop, useKeyboard, useSocketConnect
    ├── selectors/          # displayBoard (overlays active piece + ghost)
    ├── components/         # Board, Cell, Lobby, GameView, OpponentSpectrum, GameOver, ...
    └── styles/             # CSS (grid/flex only)
```

## Lifecycle of a round (end-to-end)

```mermaid
sequenceDiagram
  participant A as Client A (host)
  participant S as Server
  participant B as Client B

  A->>S: client:join {room, name}
  S-->>A: ack {isHost:true, players, state}
  S-->>A: server:lobby
  B->>S: client:join {room, name}
  S-->>B: ack {isHost:false, ...}
  S-->>A: server:lobby (2 players)
  S-->>B: server:lobby (2 players)

  A->>S: client:start {mode}
  S-->>A: server:gameStarted {seed, mode, firstPieces}
  S-->>B: server:gameStarted {seed, mode, firstPieces}

  loop play
    A->>A: tick / move / rotate / drop (pure engine)
    A->>S: client:spectrum {spectrum, score}
    S-->>B: server:spectrum
    A->>S: client:lineClear {lines:n}
    S-->>B: server:penalty {count:n-1}
    A->>S: client:getPieces {fromIndex, count}
    S-->>A: ack {pieces}
  end

  B->>S: client:gameOver
  S-->>A: server:playerDied / server:gameEnded {winner:A}
  S-->>B: server:gameEnded {winner:A}
```

## Determinism: how everyone gets the same pieces

Each `Game` holds **one append-only `sequence` array** for the current round, produced by a single
seeded `SevenBag`. Every `Player` has its own `pieceIndex` cursor.

When any client asks for `pieceAt(k)`, the server lazily extends the array until it has index `k`,
then returns `sequence[k]`. The bag only advances when the array grows — so **index `k` always maps to
the same piece**, no matter who asks or when. A fast player at index 50 and a slow player at index 10
read identical, already-fixed entries.

A seeded PRNG (`mulberry32`) is used instead of `Math.random()` so the property is reproducible and
unit-testable, and so a **restart** is clean: a new seed + a fresh empty array + every cursor reset to
0, all in one synchronous step.

## Why this shape (mapping to the constraints)

| Subject rule | Consequence in this design |
|---|---|
| Board/piece logic must be pure functions | Lives in `src/shared/engine`; client runs it; reducers call it. |
| Client must not use `this` | Function components + Hooks + a Redux store; ESLint bans `ThisExpression`. |
| Server must be OOP (Player/Piece/Game) | `src/server/game/*` classes; socket layer just calls them. |
| Same pieces for everyone | Server owns a seeded 7-bag; clients pull by index. |
| No Canvas/SVG/`<table>` | Board is a CSS-grid of `<div>`s. |
| Multiple concurrent games | `GameManager` keyed by room name. |

See [engine.md](./engine.md), [server.md](./server.md), and [client.md](./client.md) for the details.
