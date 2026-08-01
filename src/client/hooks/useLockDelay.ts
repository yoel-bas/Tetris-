import { useEffect } from 'react';
import { LOCK_DELAY_MS } from '../../shared/constants';
import { isGrounded } from '../../shared/engine';
import { gameActions } from '../store/gameSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

/**
 * A short, resettable lock delay. Once the active piece is resting it commits after
 * LOCK_DELAY_MS — decoupled from gravity, so a landed piece locks quickly instead of waiting
 * for the next (slow) gravity tick. Moving/rotating changes the piece reference, which restarts
 * the timer, preserving a brief window for last-moment adjustments.
 */
export const useLockDelay = (): void => {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.game.status);
  const current = useAppSelector((s) => s.game.current);
  const board = useAppSelector((s) => s.game.board);

  useEffect(() => {
    if (status !== 'playing' || !current || !isGrounded(board, current)) return undefined;
    const id = setTimeout(() => dispatch(gameActions.lockNow()), LOCK_DELAY_MS);
    return () => clearTimeout(id);
  }, [status, current, board, dispatch]);
};
