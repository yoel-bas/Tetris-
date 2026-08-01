# Game Rules (as implemented)

## The field

- Each player has their own field, **10 columns wide × 20 rows tall** (`BOARD_WIDTH`,
  `BOARD_HEIGHT` in `src/shared/constants.ts`).
- Internally the board is row-major: `board[y][x]`, with `y = 0` at the top and `x = 0` at the left.

## The pieces

The seven standard tetriminoes, each with the original shapes and four rotation states
(`src/shared/engine/tetriminoes.ts`). Each is rendered in a fixed color (cell value → color):

| Piece | Cell value (`COLOR_ID`) | Color |
|---|---|---|
| I | 1 | cyan |
| O | 2 | yellow |
| T | 3 | purple |
| S | 4 | green |
| Z | 5 | red |
| J | 6 | blue |
| L | 7 | orange |

A board cell is therefore one of: `0` (empty), `1‑7` (a locked block, by color), or `'X'` (an
indestructible penalty block).

## Falling, gravity, and lock delay

- Pieces fall at a **constant speed** — one row every `gravityMs` (default 800 ms; 320 ms in
  increased-gravity mode).
- **Lock delay** — when a piece lands it does **not** lock immediately; it gets a short grace window
  (`LOCK_DELAY_MS`, ~150 ms) during which you can still slide or rotate it (moving restarts the timer).
  Then it commits. This matches the subject's "immobile only on the next frame" while staying snappy.
  (See the lock-delay model in [engine.md](./engine.md) and [client.md](./client.md).)

## Controls

| Key | Action |
|---|---|
| ← / → | Move the piece horizontally |
| ↑ | Rotate (clockwise, with small wall kicks) |
| ↓ | Soft drop (move down one row) |
| Space | Hard drop (drop to the bottom and lock immediately) |

Hard drop bypasses the lock delay.

## Clearing lines and penalties

- A row clears when it is completely filled with blocks **and contains no indestructible cell**.
- When a player clears **n** lines, every **opponent** receives **n − 1** penalty lines at the bottom
  of their field (so a single-line clear sends nothing; a Tetris of 4 sends 3).
- Penalty lines are **indestructible**: they are solid rows that can never be cleared. They push the
  player's existing stack upward; if the stack is pushed into the spawn area, that player tops out.

## The spectrum

Opponents don't see each other's full boards — they see a **spectrum**: for each of the 10 columns,
the height of that column's highest block (`computeSpectrum`). This 10-number outline is sent on every
board change and rendered as a small grayed-out mini-board next to each opponent's name. It updates in
real time.

## Game over and winner

- A player **tops out** when a newly spawned piece immediately collides — i.e., a new piece can no
  longer enter the field.
- **Multiplayer** (2+ players at the start of the round): the game ends when only **one player
  remains alive**, and that player is the **winner**. There is no scoring system in the mandatory game
  — the last one standing wins.
- **Solo** (1 player): the game ends when that player tops out (no winner banner — just "Game over").

## Rooms, hosts, and joining (URL-driven)

- Players join via the URL `http://<host>:<port>/<room>/<player_name>`. The `room` groups players
  into one game; `player_name` is shown to opponents.
- The **first** player to join a room is the **host** and controls when to start/restart. If the host
  leaves, the role migrates to another player automatically.
- Once a game has **started**, no new players can join until the next round.
- **Multiple concurrent games** (rooms) are supported.
- Player names must be unique within a room (a duplicate is rejected) so spectra are unambiguous.

## Bonus features

- **Scoring** — points scale with the number of lines cleared at once (100 / 300 / 500 / 800 for
  1 / 2 / 3 / 4 lines). Shown live during play.
- **Persistent high scores** — the best score per player name is saved to a gitignored
  `data/scores.json` and the all-time top scores are shown on the game-over screen.
- **Game modes** (host picks in the lobby):
  - **Invisible pieces** — the active falling piece is hidden (it still locks normally).
  - **Increased gravity** — pieces fall faster.
