import { useEffect } from 'react';
import { LINE_CLEAR_MS, LOCK_FLASH_MS } from '../../shared/constants';
import { gameActions } from '../store/gameSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

/**
 * Drives the two short, timed animation phases:
 *  - while rows are flashing (`clearing`), schedule `finishClear` to collapse them;
 *  - after a piece locks (`lastPlaced`), schedule `clearPlaced` to end the "pop".
 * The timers live here (a Hook), so the reducers stay pure.
 */
export const useBoardAnimations = (): void => {
  const dispatch = useAppDispatch();
  const clearing = useAppSelector((s) => s.game.clearing);
  const lastPlaced = useAppSelector((s) => s.game.lastPlaced);

  useEffect(() => {
    if (clearing.length === 0) return undefined;
    const id = setTimeout(() => dispatch(gameActions.finishClear()), LINE_CLEAR_MS);
    return () => clearTimeout(id);
  }, [clearing, dispatch]);

  useEffect(() => {
    if (lastPlaced.length === 0) return undefined;
    const id = setTimeout(() => dispatch(gameActions.clearPlaced()), LOCK_FLASH_MS);
    return () => clearTimeout(id);
  }, [lastPlaced, dispatch]);
};
