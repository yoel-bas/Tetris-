import { describe, it, expect } from 'vitest';
import { move, rotate, softDrop, hardDropPiece, isGrounded, lockPiece } from '../moves';
import { createEmptyBoard } from '../board';
import { spawnPiece } from '../tetriminoes';
import { BOARD_HEIGHT } from '../../constants';
import { H, W, mutableBoard, piece, fillAll } from './helpers';

describe('move', () => {
  const b = createEmptyBoard();

  it('shifts the piece horizontally when the path is clear', () => {
    const p = spawnPiece('O'); // x = 4
    expect(move(b, p, 1).position.x).toBe(5);
    expect(move(b, p, -1).position.x).toBe(3);
  });

  it('returns the original piece when blocked by a wall', () => {
    const p = piece('O', 0, 0, 0);
    expect(move(b, p, -1)).toBe(p);
  });
});

describe('softDrop / isGrounded', () => {
  const b = createEmptyBoard();

  it('softDrop moves the piece down one row', () => {
    expect(softDrop(b, spawnPiece('O')).position.y).toBe(1);
  });

  it('isGrounded is false in the air and true on the floor', () => {
    expect(isGrounded(b, spawnPiece('O'))).toBe(false);
    expect(isGrounded(b, hardDropPiece(b, spawnPiece('O')))).toBe(true);
  });

  it('softDrop returns the original piece once grounded', () => {
    const landed = hardDropPiece(b, spawnPiece('O'));
    expect(softDrop(b, landed)).toBe(landed);
  });
});

describe('hardDropPiece', () => {
  it('drops the O piece to the bottom of an empty board', () => {
    const landed = hardDropPiece(createEmptyBoard(), spawnPiece('O'));
    expect(landed.position.y).toBe(BOARD_HEIGHT - 2); // O is 2 tall
  });

  it('lands on top of the pile', () => {
    const b = mutableBoard();
    b[H - 1][4] = 1;
    b[H - 1][5] = 1;
    const landed = hardDropPiece(b, spawnPiece('O'));
    expect(landed.position.y).toBe(H - 3);
  });
});

describe('rotate', () => {
  const b = createEmptyBoard();

  it('advances rotation clockwise and wraps counter-clockwise', () => {
    const t = spawnPiece('T');
    expect(rotate(b, t, 1).rotation).toBe(1);
    expect(rotate(b, t, -1).rotation).toBe(3);
  });

  it('wall-kicks off the right edge', () => {
    // Vertical I at the right edge; rotating to horizontal needs a leftward kick.
    const i = piece('I', 1, 7, 0); // filled column at board x = 9
    const r = rotate(b, i, 1);
    expect(r.rotation).toBe(2);
    expect(r.position.x).toBe(6); // kicked left by 1 so the bar fits in columns 6..9
  });

  it('returns the original piece when no kick frees the rotation', () => {
    const b2 = mutableBoard();
    fillAll(b2, 1);
    // Carve exactly a T (rotation 0) hole at the top-left so it fits in place but cannot rotate.
    b2[0][1] = 0;
    b2[1][0] = 0;
    b2[1][1] = 0;
    b2[1][2] = 0;
    const t = piece('T', 0, 0, 0);
    expect(rotate(b2, t, 1)).toBe(t);
  });
});

describe('lockPiece', () => {
  it('merges the piece and clears completed lines', () => {
    const b = mutableBoard();
    for (let x = 0; x < W; x += 1) {
      if (x !== 4 && x !== 5) {
        b[H - 1][x] = 1;
        b[H - 2][x] = 1;
      }
    }
    const o = piece('O', 0, 4, H - 2); // fills the two gaps → completes 2 rows
    const { board, cleared } = lockPiece(b, o);
    expect(cleared).toBe(2);
    expect(board).toHaveLength(H);
  });

  it('merges without clearing when no line completes', () => {
    const { board, cleared } = lockPiece(createEmptyBoard(), hardDropPiece(createEmptyBoard(), spawnPiece('T')));
    expect(cleared).toBe(0);
    expect(board.flat().filter((c) => c !== 0)).toHaveLength(4);
  });
});
