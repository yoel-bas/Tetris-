# The Pure Game Engine (`src/shared/engine`)

The engine is the heart of the game and the heart of the test suite. **Every function here is pure**:
it reads its inputs, never mutates them, performs no I/O, and returns brand-new values. It imports
nothing from React, Redux, or Socket.IO (an ESLint rule guards this). Because it's pure, the same
engine powers the live client simulation and is unit-tested to ~100%.

> The board/spectrum array types are declared mutable so they slot cleanly into Immer/Redux state.
> Purity is not weakened: no engine function mutates a parameter, and a dedicated test runs every
> operation against a deep-frozen board to prove it.

## Types — `types.ts`

```ts
type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

// 0 = empty, 1..7 = a locked block (by COLOR_ID), 'X' = indestructible penalty cell
type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 'X';

type Row = Cell[];
type Board = Row[];                  // row-major: board[y][x], y=0 top, x=0 left
type Rotation = 0 | 1 | 2 | 3;
interface Position { x: number; y: number }
interface Piece { type: PieceType; rotation: Rotation; position: Position } // top-left of bbox
type Spectrum = number[];            // length 10: height of each column's highest block
type ShapeMatrix = (0 | 1)[][];      // one rotation state, an N×N matrix
```

## Tetrimino data — `tetriminoes.ts`

| Export | Description |
|---|---|
| `SHAPES: Record<PieceType, ShapeMatrix[]>` | The 7 pieces, each with its 4 rotation matrices, precomputed as literals. "Rotation" is just an array index — no runtime rotation math. |
| `COLOR_ID: Record<PieceType, 1..7>` | The cell value a piece writes when it locks (used for coloring). |
| `PIECE_TYPES: PieceType[]` | All 7 types, for the bag and tests. |
| `getPieceCells(piece): Position[]` | The absolute board coordinates of a piece's filled cells in its current rotation. |
| `spawnPiece(type): Piece` | A fresh piece at its spawn position (rotation 0, centered at the top: I→x3, O→x4, others→x3). |

## Board operations — `board.ts`

| Function | Behavior |
|---|---|
| `createEmptyBoard(width?, height?): Board` | A fresh grid of `0`s (defaults 10×20). New arrays every call. |
| `collides(board, piece): boolean` | True if any of the piece's cells is out of bounds (walls/floor) or overlaps a non-empty cell. Cells above the field (`y < 0`, the spawn buffer) are allowed. |
| `mergePiece(board, piece): Board` | A new board with the piece written in as its `COLOR_ID`. Never mutates the input. |
| `computeSpectrum(board): Spectrum` | For each column, `height − rowOfHighestBlock` (penalty cells count as filled); `0` for empty columns. |
| `isTopOut(board, spawned): boolean` | `collides(board, spawned)` — a fresh piece that already collides means a top-out. |

## Line clearing & penalties — `lines.ts`

| Function | Behavior |
|---|---|
| `clearLines(board): { board, cleared }` | Removes every completed row that is **not** indestructible, prepends that many empty rows at the top (height preserved), and returns the count cleared. |
| `addPenaltyLines(board, count): Board` | Appends `count` solid `'X'` rows at the bottom and pushes the stack up by `count` (rows shoved off the top are dropped). Returns the input unchanged for `count ≤ 0`. |
| `isStackOverflowing(board): boolean` | True if the top row holds any block (the stack has reached the ceiling). |
| `getFullRows(board): number[]` | Indices of the completed, clearable rows — used by the client to flash a line before it collapses. |

### Mechanic: indestructible penalty lines

`clearLines` clears a row only when it satisfies **both**:

```ts
row.every(c => c !== 0)     // completely solid
&& row.every(c => c !== 'X') // and contains no indestructible cell
```

A penalty row is solid-but-`'X'`, so it is never cleared even when "full." That single pair of
predicates is the whole indestructible mechanic. `addPenaltyLines` builds the bottom rows as
`Array(10).fill('X')`.

## Movement, rotation, drops — `moves.ts`

| Function | Behavior |
|---|---|
| `isGrounded(board, piece): boolean` | True if the piece can't move down one row (resting on floor/pile). |
| `move(board, piece, dir): Piece` | Move left (`-1`) or right (`1`); returns the original piece if blocked. |
| `softDrop(board, piece): Piece` | Move down one row if possible; otherwise unchanged. |
| `hardDropPiece(board, piece): Piece` | The piece dropped to its lowest legal row (does **not** lock it). |
| `rotate(board, piece, dir=1): Piece` | Rotate CW (`1`) / CCW (`-1`); if it collides, try small wall kicks (nudge x by ±1, ±2); returns the original if no nudge fits. |
| `lockPiece(board, piece): { board, cleared }` | `clearLines(mergePiece(board, piece))` — merge then clear. |

### Mechanic: lock delay ("immobile only on the next frame")

When a piece lands it doesn't lock immediately — it gets a short grace window (`LOCK_DELAY_MS`,
~150 ms) so you can still slide or rotate it at the last moment. This is decoupled from gravity (so a
landed piece commits quickly instead of waiting for the next, slow gravity tick) and driven by a small
client Hook, `useLockDelay`:

- `tick` (gravity) only drops a piece while it's airborne (`isGrounded` is false); a grounded piece is
  left untouched.
- `useLockDelay` watches the active piece; once it's grounded it starts a `LOCK_DELAY_MS` timer that
  dispatches `lockNow`. Moving/rotating changes the piece's reference, which restarts the timer
  (a resettable lock delay).
- `lockNow` commits the piece only if it's *still* grounded (a move may have lifted it back into the
  air). Hard drop bypasses the delay and locks immediately.

The engine stays pure — it only provides the `isGrounded` predicate and the `lockPiece`/`mergePiece`
transforms; the timing lives in the Hook and the slice.

## Purity guarantees

- The engine imports no framework/transport code (ESLint `no-restricted-imports`).
- All transforms build new arrays (`map`/`filter`/`slice`/spread).
- `__tests__/immutability.test.ts` deep-freezes a board and runs **every** operation, asserting
  nothing throws and that transforms return new references.

See [testing.md](./testing.md) for the full list of engine test cases.
