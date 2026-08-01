// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { combineReducers, configureStore, type Store } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { TouchControls } from '../TouchControls';
import { gameReducer } from '../../store/gameSlice';
import { roomReducer } from '../../store/roomSlice';
import { TOUCH_REPEAT_DELAY_MS, TOUCH_REPEAT_INTERVAL_MS } from '../../../shared/constants';

const makeStore = () => configureStore({ reducer: combineReducers({ game: gameReducer, room: roomReducer }) });

const renderControls = (store: Store) => {
  const spy = vi.spyOn(store, 'dispatch');
  render(
    <Provider store={store}>
      <TouchControls />
    </Provider>,
  );
  return spy;
};

const press = (label: string) => fireEvent.pointerDown(screen.getByLabelText(label));
const release = (label: string) => fireEvent.pointerUp(screen.getByLabelText(label));
const countOf = (spy: ReturnType<typeof vi.spyOn>, type: string) =>
  spy.mock.calls.filter((call: unknown[]) => (call[0] as { type: string }).type === type).length;

describe('TouchControls', () => {
  it('dispatches the matching game action on each button press', () => {
    const spy = renderControls(makeStore());
    press('Move left');
    press('Move right');
    press('Rotate');
    press('Soft drop');
    press('Hard drop');
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ type: 'game/moveLeft' }));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ type: 'game/moveRight' }));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ type: 'game/rotateCW' }));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ type: 'game/softDropStep' }));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ type: 'game/hardDrop' }));
  });

  describe('auto-repeat', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('repeats a held move button, then stops on release', () => {
      const spy = renderControls(makeStore());

      press('Move left');
      expect(countOf(spy, 'game/moveLeft')).toBe(1); // immediate fire

      vi.advanceTimersByTime(TOUCH_REPEAT_DELAY_MS + TOUCH_REPEAT_INTERVAL_MS * 3 + 5);
      const whileHeld = countOf(spy, 'game/moveLeft');
      expect(whileHeld).toBeGreaterThan(1); // auto-repeated

      release('Move left');
      const atRelease = countOf(spy, 'game/moveLeft');
      vi.advanceTimersByTime(TOUCH_REPEAT_INTERVAL_MS * 5);
      expect(countOf(spy, 'game/moveLeft')).toBe(atRelease); // no more after release
    });

    it('does not repeat single-fire buttons (rotate, hard drop)', () => {
      const spy = renderControls(makeStore());
      press('Rotate');
      press('Hard drop');
      vi.advanceTimersByTime(TOUCH_REPEAT_DELAY_MS + TOUCH_REPEAT_INTERVAL_MS * 5);
      expect(countOf(spy, 'game/rotateCW')).toBe(1);
      expect(countOf(spy, 'game/hardDrop')).toBe(1);
    });
  });
});
