import { useEffect } from 'react';
import { gameActions } from '../store/gameSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

/** Drives gravity: dispatches a `tick` every `gravityMs` while the player is playing. */
export const useGameLoop = (): void => {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.game.status);
  const gravityMs = useAppSelector((s) => s.game.gravityMs);

  useEffect(() => {
    if (status !== 'playing') return undefined;
    const id = setInterval(() => dispatch(gameActions.tick()), gravityMs);
    return () => clearInterval(id);
  }, [status, gravityMs, dispatch]);
};
