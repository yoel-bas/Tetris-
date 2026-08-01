// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { combineReducers, configureStore, type Store } from '@reduxjs/toolkit';
import type { ReactNode } from 'react';
import { useKeyboard } from '../useKeyboard';
import { useGameLoop } from '../useGameLoop';
import { useSocketConnect } from '../useSocketConnect';
import { useBoardAnimations } from '../useBoardAnimations';
import { useLockDelay } from '../useLockDelay';
import { gameActions, gameReducer } from '../../store/gameSlice';
import { roomReducer } from '../../store/roomSlice';
import { DEFAULT_MODE } from '../../../shared/protocol';
import { LINE_CLEAR_MS, LOCK_DELAY_MS } from '../../../shared/constants';
import { isGrounded } from '../../../shared/engine';

const makeStore = () => configureStore({ reducer: combineReducers({ game: gameReducer, room: roomReducer }) });
const wrapperFor = (store: Store) =>
  ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;

describe('useKeyboard', () => {
  it('dispatches moves and rotation on arrow keys while playing', () => {
    const store = makeStore();
    store.dispatch(gameActions.startGame({ firstPieces: ['O', 'I'], mode: DEFAULT_MODE }));
    const startX = store.getState().game.current!.position.x;
    renderHook(() => useKeyboard(), { wrapper: wrapperFor(store) });

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })));
    expect(store.getState().game.current!.position.x).toBe(startX - 1);

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' })));
    expect(store.getState().game.current!.rotation).toBe(1);

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })));
    expect(store.getState().game.current!.type).toBe('I'); // hard drop spawned the next piece
  });

  it('ignores keys when not playing', () => {
    const store = makeStore();
    renderHook(() => useKeyboard(), { wrapper: wrapperFor(store) });
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })));
    expect(store.getState().game.current).toBeNull();
  });
});

describe('useGameLoop', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ticks gravity on the interval', () => {
    const store = makeStore();
    store.dispatch(gameActions.startGame({ firstPieces: ['O', 'I'], mode: DEFAULT_MODE }));
    renderHook(() => useGameLoop(), { wrapper: wrapperFor(store) });
    const y0 = store.getState().game.current!.position.y;
    act(() => vi.advanceTimersByTime(store.getState().game.gravityMs + 5));
    expect(store.getState().game.current!.position.y).toBe(y0 + 1);
  });
});

describe('useBoardAnimations', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('collapses a cleared line and clears the placement marker after the timers', () => {
    const store = makeStore();
    store.dispatch(gameActions.startGame({ firstPieces: ['O', 'O', 'O', 'O', 'O', 'O', 'O'], mode: DEFAULT_MODE }));
    const drop = (lefts: number, rights: number): void => {
      for (let i = 0; i < lefts; i += 1) store.dispatch(gameActions.moveLeft());
      for (let i = 0; i < rights; i += 1) store.dispatch(gameActions.moveRight());
      store.dispatch(gameActions.hardDrop());
    };
    drop(4, 0);
    drop(2, 0);
    drop(0, 0);
    drop(0, 2);
    drop(0, 4);
    expect(store.getState().game.clearing).toHaveLength(2); // clearing phase entered

    renderHook(() => useBoardAnimations(), { wrapper: wrapperFor(store) });
    act(() => vi.advanceTimersByTime(LINE_CLEAR_MS + 5));

    expect(store.getState().game.clearing).toEqual([]);
    expect(store.getState().game.linesCleared).toBe(2);
    expect(store.getState().game.lastPlaced).toEqual([]);
  });
});

describe('useLockDelay', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('locks a grounded piece after the lock delay', () => {
    const store = makeStore();
    store.dispatch(gameActions.startGame({ firstPieces: ['O', 'O'], mode: DEFAULT_MODE }));
    // Soft-drop the piece down to the floor (without locking it).
    let guard = 0;
    while (!isGrounded(store.getState().game.board, store.getState().game.current!) && guard < 40) {
      store.dispatch(gameActions.softDropStep());
      guard += 1;
    }
    const before = store.getState().game.board;
    renderHook(() => useLockDelay(), { wrapper: wrapperFor(store) });
    act(() => vi.advanceTimersByTime(LOCK_DELAY_MS + 5));
    expect(store.getState().game.board).not.toBe(before); // committed
  });
});

describe('useSocketConnect', () => {
  it('dispatches connect on mount and disconnect on unmount', () => {
    const store = makeStore();
    const spy = vi.spyOn(store, 'dispatch');
    const { unmount } = renderHook(() => useSocketConnect('r', 'alice'), { wrapper: wrapperFor(store) });
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'socket/connect', payload: { room: 'r', name: 'alice' } }),
    );
    unmount();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ type: 'socket/disconnect' }));
  });
});
