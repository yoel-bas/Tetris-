import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { TOUCH_REPEAT_DELAY_MS, TOUCH_REPEAT_INTERVAL_MS } from '../../shared/constants';
import { gameActions } from '../store/gameSlice';
import { useAppDispatch } from '../store/hooks';

interface HoldButtonProps {
  label: string;
  ariaLabel: string;
  onPress: () => void;
  repeat?: boolean;
  className?: string;
}

// A touch/mouse button. With `repeat`, holding it fires `onPress` once, then auto-repeats
// (DAS-style) after a short delay — so you can slide a piece across without spamming taps.
// Uses pointer events (unify touch + mouse) and refs for timers (no `this`).
const HoldButton = ({ label, ariaLabel, onPress, repeat = false, className }: HoldButtonProps) => {
  const delayRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const intervalRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const stop = (): void => {
    if (delayRef.current !== undefined) clearTimeout(delayRef.current);
    if (intervalRef.current !== undefined) clearInterval(intervalRef.current);
    delayRef.current = undefined;
    intervalRef.current = undefined;
  };

  const start = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    event.preventDefault(); // no scroll / text-selection / synthetic click
    onPress();
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8);
    if (!repeat) return;
    delayRef.current = setTimeout(() => {
      intervalRef.current = setInterval(onPress, TOUCH_REPEAT_INTERVAL_MS);
    }, TOUCH_REPEAT_DELAY_MS);
  };

  // Clear any running timer if the button unmounts mid-hold.
  useEffect(() => stop, []);

  return (
    <button
      type="button"
      className={className ? `touch-btn ${className}` : 'touch-btn'}
      aria-label={ariaLabel}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
};

// On-screen controls for touch devices. CSS shows them only on phones/tablets (see index.css);
// they dispatch the exact same actions as the keyboard.
export const TouchControls = () => {
  const dispatch = useAppDispatch();
  return (
    <div className="touch-controls" role="group" aria-label="Touch controls">
      <div className="touch-cluster">
        <HoldButton label="←" ariaLabel="Move left" repeat onPress={() => dispatch(gameActions.moveLeft())} />
        <HoldButton label="↓" ariaLabel="Soft drop" repeat onPress={() => dispatch(gameActions.softDropStep())} />
        <HoldButton label="→" ariaLabel="Move right" repeat onPress={() => dispatch(gameActions.moveRight())} />
      </div>
      <div className="touch-cluster">
        <HoldButton label="⟳" ariaLabel="Rotate" onPress={() => dispatch(gameActions.rotateCW())} />
        <HoldButton
          label="⤓"
          ariaLabel="Hard drop"
          className="touch-btn-drop"
          onPress={() => dispatch(gameActions.hardDrop())}
        />
      </div>
    </div>
  );
};
