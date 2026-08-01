// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Board } from '../Board';
import { Cell } from '../Cell';
import { OpponentSpectrum } from '../OpponentSpectrum';
import { PlayersList } from '../PlayersList';
import { HostControls } from '../HostControls';
import { GameOver } from '../GameOver';
import { JoinForm } from '../JoinForm';
import { BrandLogo } from '../BrandLogo';
import { gameReducer } from '../../store/gameSlice';
import { roomReducer, roomActions } from '../../store/roomSlice';
import { DEFAULT_MODE } from '../../../shared/protocol';
import { createEmptyBoard } from '../../../shared/engine';
import type { DisplayCell, DisplayValue } from '../../selectors/displayBoard';

const makeStore = () =>
  configureStore({ reducer: combineReducers({ game: gameReducer, room: roomReducer }) });

describe('Cell', () => {
  it('maps cell values (and fx) to classes', () => {
    const { container, rerender } = render(<Cell value={0} />);
    expect(container.firstChild).toHaveClass('cell-empty');
    rerender(<Cell value={'X' as DisplayValue} />);
    expect(container.firstChild).toHaveClass('cell-penalty');
    rerender(<Cell value={1} />);
    expect(container.firstChild).toHaveClass('cell-1');
    rerender(<Cell value={1} fx="placed" />);
    expect(container.firstChild).toHaveClass('cell-placed');
  });
});

describe('Board', () => {
  const grid = (): DisplayCell[][] =>
    createEmptyBoard().map((row) => row.map((value) => ({ value, fx: '' as const })));

  it('renders one div per cell (200) with the penalty class for X cells', () => {
    const board = grid();
    board[19][0] = { value: 'X', fx: '' };
    const { container } = render(<Board cells={board} />);
    expect(container.querySelectorAll('.cell')).toHaveLength(200);
    expect(container.querySelectorAll('.cell-penalty')).toHaveLength(1);
  });

  it('applies the clearing animation class to flashing cells', () => {
    const board = grid();
    board[19] = board[19].map((c) => ({ ...c, fx: 'clearing' as const }));
    const { container } = render(<Board cells={board} />);
    expect(container.querySelectorAll('.cell-clearing')).toHaveLength(10);
  });
});

describe('OpponentSpectrum', () => {
  it('fills cells according to the column heights', () => {
    const spectrum = [2, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // column 0 has height 2
    const { container } = render(<OpponentSpectrum name="bob" spectrum={spectrum} alive />);
    expect(container.querySelectorAll('.mini-filled')).toHaveLength(2);
    expect(screen.getByText('bob')).toBeInTheDocument();
  });

  it('marks a dead opponent', () => {
    const { container } = render(<OpponentSpectrum name="bob" spectrum={[]} alive={false} />);
    expect(container.querySelector('.opponent-dead')).toBeTruthy();
  });
});

describe('PlayersList', () => {
  it('lists players and flags the host', () => {
    render(
      <PlayersList
        players={[
          { id: 'a', name: 'alice', isHost: true, isAlive: true },
          { id: 'b', name: 'bob', isHost: false, isAlive: true },
        ]}
      />,
    );
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.getByText('bob')).toBeInTheDocument();
    expect(screen.getByText('host')).toBeInTheDocument();
  });
});

describe('HostControls', () => {
  it('dispatches emitStart when Start is clicked', () => {
    const store = makeStore();
    const spy = vi.spyOn(store, 'dispatch');
    render(
      <Provider store={store}>
        <HostControls variant="start" />
      </Provider>,
    );
    fireEvent.click(screen.getByText('Start game'));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ type: 'socket/emitStart' }));
  });
});

describe('GameOver', () => {
  const renderGameOver = (store: ReturnType<typeof makeStore>) =>
    render(
      <Provider store={store}>
        <MemoryRouter>
          <GameOver />
        </MemoryRouter>
      </Provider>,
    );

  it('announces the winner and shows Restart + Home for the host', () => {
    const store = makeStore();
    store.dispatch(
      roomActions.joined({
        you: { id: 'a', name: 'alice', isHost: true, isAlive: true },
        players: [{ id: 'a', name: 'alice', isHost: true, isAlive: true }],
        state: 'FINISHED',
        mode: DEFAULT_MODE,
        room: 'r',
        name: 'alice',
      }),
    );
    store.dispatch(roomActions.gameEnded({ winnerId: 'a', winnerName: 'alice' }));
    renderGameOver(store);
    expect(screen.getByText(/win/i)).toBeInTheDocument();
    expect(screen.getByText('Restart')).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('shows Home only (no Restart) for a non-host player', () => {
    const store = makeStore();
    store.dispatch(
      roomActions.joined({
        you: { id: 'b', name: 'bob', isHost: false, isAlive: true },
        players: [
          { id: 'a', name: 'alice', isHost: true, isAlive: true },
          { id: 'b', name: 'bob', isHost: false, isAlive: true },
        ],
        state: 'FINISHED',
        mode: DEFAULT_MODE,
        room: 'r',
        name: 'bob',
      }),
    );
    store.dispatch(roomActions.gameEnded({ winnerId: 'a', winnerName: 'alice' }));
    renderGameOver(store);
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.queryByText('Restart')).toBeNull();
  });

  it('renders the scores list when the game-ended payload carries scores', () => {
    const store = makeStore();
    store.dispatch(
      roomActions.gameEnded({
        winnerId: 'a',
        winnerName: 'alice',
        scores: [
          { name: 'alice', score: 300 },
          { name: 'bob', score: 100 },
        ],
      }),
    );
    renderGameOver(store);
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.getByText('300')).toBeInTheDocument();
    expect(screen.getByText('bob')).toBeInTheDocument();
  });
});

describe('JoinForm', () => {
  it('navigates to /:room/:playerName on submit', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<JoinForm />} />
          <Route path="/:room/:playerName" element={<div>GAME PAGE</div>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByPlaceholderText('room name'), { target: { value: 'arena' } });
    fireEvent.change(screen.getByPlaceholderText('your name'), { target: { value: 'zoe' } });
    fireEvent.click(screen.getByText('Join'));
    expect(screen.getByText('GAME PAGE')).toBeInTheDocument();
  });
});

describe('BrandLogo', () => {
  it('is a link that points home', () => {
    render(
      <MemoryRouter>
        <BrandLogo />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /home/i })).toHaveAttribute('href', '/');
  });
});
