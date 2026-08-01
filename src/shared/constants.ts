// Field dimensions are fixed by the subject: 10 columns wide, 20 rows tall.
export const BOARD_WIDTH = 10;
export const BOARD_HEIGHT = 20;

// Safety cap on how far a client may request into the shared piece sequence,
// guarding the server against a memory-exhaustion request.
export const MAX_PIECE_INDEX = 100_000;

// How many upcoming pieces the client keeps buffered from the server's sequence.
export const LOOKAHEAD = 6;

// Gravity intervals (ms between automatic one-row drops).
export const DEFAULT_GRAVITY_MS = 800;
// "Increased gravity" bonus mode — fast and hard.
export const FAST_GRAVITY_MS = 150;

// Minimum lines to clear before any penalty is sent (clearing 1 line sends 0).
export const PENALTY_THRESHOLD = 1;

// Animation timings (ms).
// How long completed lines flash before they collapse (the "line-clear delay").
// Keep in sync with the `.cell-clearing` animation duration in styles/index.css.
export const LINE_CLEAR_MS = 380;
// How long a freshly-locked piece shows its "pop" highlight.
export const LOCK_FLASH_MS = 130;
// Grace period after a piece lands before it locks (short + resettable by moving).
export const LOCK_DELAY_MS = 150;

// On-screen touch buttons: initial hold delay, then auto-repeat interval (ms).
export const TOUCH_REPEAT_DELAY_MS = 170;
export const TOUCH_REPEAT_INTERVAL_MS = 60;
