import { useEffect } from 'react';
import { gameActions } from '../store/gameSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

/** Maps the subject's controls to game actions while the player is playing. */
export const useKeyboard = (): void => {
  const dispatch = useAppDispatch();
  const active = useAppSelector((s) => s.game.status === 'playing');

  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      switch (event.key) {
        case 'ArrowLeft':
          dispatch(gameActions.moveLeft());
          break;
        case 'ArrowRight':
          dispatch(gameActions.moveRight());
          break;
        case 'ArrowUp':
          dispatch(gameActions.rotateCW());
          break;
        case 'ArrowDown':
          dispatch(gameActions.softDropStep());
          break;
        case ' ':
        case 'Spacebar':
          dispatch(gameActions.hardDrop());
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, dispatch]);
};
