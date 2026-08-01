import { useBoardAnimations } from '../hooks/useBoardAnimations';
import { useGameLoop } from '../hooks/useGameLoop';
import { useKeyboard } from '../hooks/useKeyboard';
import { useLockDelay } from '../hooks/useLockDelay';
import { selectDisplayBoard } from '../selectors/displayBoard';
import { useAppSelector } from '../store/hooks';
import { Board } from './Board';
import { NextPreview } from './NextPreview';
import { OpponentsPanel } from './OpponentsPanel';
import { TouchControls } from './TouchControls';

export const GameView = () => {
  useGameLoop();
  useKeyboard();
  useLockDelay();
  useBoardAnimations();

  const cells = useAppSelector(selectDisplayBoard);
  const status = useAppSelector((s) => s.game.status);
  const score = useAppSelector((s) => s.game.score);
  const lines = useAppSelector((s) => s.game.linesCleared);
  const nextType = useAppSelector((s) => s.game.queue[0] ?? null);
  const playerName = useAppSelector((s) => s.room.playerName);

  return (
    <div className="game">
      <section className="game-main">
        <div className="board-wrap">
          <Board cells={cells} />
          {status === 'over' && (
            <div className="overlay">
              <span>You lost</span>
              <small>Watching the rest of the round…</small>
            </div>
          )}
        </div>
        <p className="muted you">{playerName}</p>
      </section>
      <aside className="sidebar">
        <div className="stats">
          <div>
            <span className="label">Score</span>
            <strong>{score}</strong>
          </div>
          <div>
            <span className="label">Lines</span>
            <strong>{lines}</strong>
          </div>
        </div>
        <NextPreview type={nextType} />
        <OpponentsPanel />
        <div className="controls-help">
          <span className="label">Controls</span>
          <p className="muted">← → move · ↑ rotate · ↓ soft drop · space hard drop</p>
        </div>
      </aside>
      <TouchControls />
    </div>
  );
};
