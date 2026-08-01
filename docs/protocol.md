# Network Protocol (`src/shared/protocol.ts`)

All communication is over **Socket.IO**. The event names and payload shapes are declared once as
TypeScript interfaces (`ClientToServerEvents`, `ServerToClientEvents`) and imported by both halves, so
the wire protocol is **compiler-checked end to end** and cannot drift.

Conventions:

- Events that need a direct reply use Socket.IO **acknowledgement callbacks** (the last argument).
- Pure notifications use `emit` / `broadcast`. Rooms map 1:1 to Socket.IO rooms, so "to all but the
  sender" is `socket.to(room).emit(...)`, and "to everyone" is `io.to(room).emit(...)`.

## Client → Server

| Event | Payload | Ack | Fires when |
|---|---|---|---|
| `client:join` | `{ room, name }` | `JoinAck` | On mount after the URL is parsed. Creates the room if absent; first joiner becomes host. |
| `client:start` | `{ mode?: Partial<GameMode> }` | `{ ok, error? }` | Host clicks **Start**. Sets mode, transitions `WAITING → PLAYING`. |
| `client:restart` | `{}` | `{ ok, error? }` | Host clicks **Restart** from a finished game. |
| `client:getPieces` | `{ fromIndex, count }` | `{ pieces: PieceType[] }` | Client tops up its upcoming-piece buffer from the shared sequence. |
| `client:lineClear` | `{ lines }` | — | Client locally cleared `lines` lines → server fans out `lines − 1` penalty to opponents. |
| `client:spectrum` | `{ spectrum, score }` | — | Board changed (a piece locked). Carries the latest score too (bonus). |
| `client:gameOver` | — | — | The player topped out. |
| `client:leave` | — | — | Optional graceful leave (a `disconnect` is handled the same way). |

```ts
type JoinAck =
  | { ok: true;  you: PlayerView; players: PlayerView[]; state: GameStateName; mode: GameMode }
  | { ok: false; reason: 'GAME_IN_PROGRESS' | 'NAME_TAKEN' | 'ROOM_FULL' | 'INVALID' };
```

## Server → Client

| Event | Payload | Recipients | Fires when |
|---|---|---|---|
| `server:lobby` | `{ players: PlayerView[], hostId, state }` | whole room | Any membership/host/state change. |
| `server:gameStarted` | `{ seed, mode, firstPieces: PieceType[] }` | whole room | After start/restart. Carries the seed, mode, and the first batch of pieces. |
| `server:penalty` | `{ count, from }` | opponents of the clearer | After a `client:lineClear`. `count = lines − 1`. |
| `server:spectrum` | `{ playerId, name, spectrum }` | opponents of the sender | After a `client:spectrum`. |
| `server:playerDied` | `{ playerId, name }` | whole room | After a `client:gameOver`, before the end-check broadcast. |
| `server:gameEnded` | `{ winnerId, winnerName, scores? }` | whole room | When ≤1 player remains (multi) / 0 (solo). `scores` is the all-time top 5 (bonus). |
| `server:error` | `{ code, message }` | the offending socket | Guardrail. |

```ts
type GameStateName = 'WAITING' | 'PLAYING' | 'FINISHED';
interface GameMode { invisible: boolean; fastGravity: boolean }
interface PlayerView { id: string; name: string; isHost: boolean; isAlive: boolean }
interface ScoreEntry { name: string; score: number }
```

## Piece distribution (pull-by-index)

The server is the source of truth for the piece sequence; the client never randomizes pieces. The
flow:

1. `server:gameStarted` includes `firstPieces` (the first `LOOKAHEAD = 6` pieces) so play can begin
   without a round-trip.
2. As the client consumes pieces and its buffer drops below a threshold, the middleware emits
   `client:getPieces { fromIndex, count }` and appends the returned pieces.
3. Because the server's sequence is deterministic by index, every client that asks for index `k` gets
   the identical piece — even at different times. (See
   [architecture.md](./architecture.md#determinism-how-everyone-gets-the-same-pieces).)

## Example flows

**Join + start (2 players)**

```
A → client:join {room:"r", name:"alice"}        A ← ack {ok, you:{isHost:true}, ...}
                                                A,_ ← server:lobby (1 player)
B → client:join {room:"r", name:"bob"}          B ← ack {ok, you:{isHost:false}, ...}
                                                A,B ← server:lobby (2 players)
A → client:start {mode:{}}                      A ← ack {ok:true}
                                                A,B ← server:gameStarted {seed, mode, firstPieces}
```

**A clears 3 lines**

```
A → client:lineClear {lines:3}                  B ← server:penalty {count:2, from:"alice"}
(A is excluded from its own penalty)
```

**B tops out (A wins)**

```
B → client:gameOver                             A,B ← server:playerDied {playerId:B, name:"bob"}
                                                A,B ← server:gameEnded {winnerName:"alice", scores:[...]}
```

## Why this shape

- **Pull-by-index** expresses the "same pieces, possibly at different times" requirement exactly: a
  shared immutable log + a per-reader offset. The server never has to track each client's pace.
- **Client-computed spectrum** is sent up (the server never holds the board, so it can't derive
  heights itself); the server just stores and relays it.
- **Acks** give ordered, direct replies for join/start/pieces; **broadcasts** handle fan-out.
