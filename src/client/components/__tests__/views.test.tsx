// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { combineReducers, configureStore, type Store } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Lobby } from '../Lobby';
import { OpponentsPanel } from '../OpponentsPanel';
import { NextPreview } from '../NextPreview';
import { GameView } from '../GameView';
import { GameRoute } from '../GameRoute';
import { gameActions, gameReducer } from '../../store/gameSlice';
import { roomActions, roomReducer } from '../../store/roomSlice';
import { DEFAULT_MODE, type GameStateName } from '../../../shared/protocol';

const makeStore = () => configureStore({ reducer: combineReducers({ game: gameReducer, room: roomReducer }) });
const joinAsHost = (store: Store, state: GameStateName = 'WAITING') =>
  store.dispatch(
    roomActions.joined({
      you: { id: 'a', name: 'alice', isHost: true, isAlive: true },
      players: [{ id: 'a', name: 'alice', isHost: true, isAlive: true }],
      state,
      mode: DEFAULT_MODE,
      room: 'r',
      name: 'alice',
    }),
  );

describe('Lobby', () => {
  it('shows the players and a host start control', () => {
    const store = makeStore();
    joinAsHost(store);
    render(
      <Provider store={store}>
        <Lobby />
      </Provider>,
    );
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.getByText('Start game')).toBeInTheDocument();
  });
});

describe('OpponentsPanel', () => {
  it('shows a solo message when there are no opponents', () => {
    render(
      <Provider store={makeStore()}>
        <OpponentsPanel />
      </Provider>,
    );
    expect(screen.getByText(/solo/i)).toBeInTheDocument();
  });

  it('renders opponent spectra', () => {
    const store = makeStore();
    store.dispatch(roomActions.opponentSpectrum({ playerId: 'b', name: 'bob', spectrum: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0] }));
    render(
      <Provider store={store}>
        <OpponentsPanel />
      </Provider>,
    );
    expect(screen.getByText('bob')).toBeInTheDocument();
  });
});

describe('NextPreview', () => {
  it('renders a grid for a piece and a placeholder for none', () => {
    const { container, rerender } = render(<NextPreview type="T" />);
    expect(container.querySelectorAll('.cell').length).toBeGreaterThan(0);
    rerender(<NextPreview type={null} />);
    expect(screen.getByText('Next')).toBeInTheDocument();
  });
});

describe('GameView', () => {
  it('renders the 200-cell board and stats while playing', () => {
    const store = makeStore();
    store.dispatch(gameActions.startGame({ firstPieces: ['O', 'I', 'T'], mode: DEFAULT_MODE }));
    const { container } = render(
      <Provider store={store}>
        <GameView />
      </Provider>,
    );
    expect(container.querySelectorAll('.board .cell')).toHaveLength(200);
    expect(screen.getByText('Score')).toBeInTheDocument();
  });
});

describe('GameRoute', () => {
  const renderRoute = (store: Store) =>
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/r/alice']}>
          <Routes>
            <Route path="/:room/:playerName" element={<GameRoute />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

  it('shows a connecting state before the socket connects', () => {
    renderRoute(makeStore());
    expect(screen.getByText(/connecting/i)).toBeInTheDocument();
  });

  it('shows an error when the join is rejected', () => {
    const store = makeStore();
    store.dispatch(roomActions.setError('GAME_IN_PROGRESS'));
    renderRoute(store);
    expect(screen.getByText(/cannot join/i)).toBeInTheDocument();
  });

  it('renders the lobby once connected and waiting', () => {
    const store = makeStore();
    joinAsHost(store, 'WAITING');
    store.dispatch(roomActions.connected());
    renderRoute(store);
    expect(screen.getByText('Start game')).toBeInTheDocument();
  });
});
