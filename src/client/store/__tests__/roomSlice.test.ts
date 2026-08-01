import { describe, it, expect } from 'vitest';
import { roomActions, roomReducer, type RoomState } from '../roomSlice';
import { DEFAULT_MODE, type PlayerView } from '../../../shared/protocol';

const init = (): RoomState => roomReducer(undefined, { type: '@@init' });
const view = (id: string, name: string, isHost = false, isAlive = true): PlayerView => ({
  id,
  name,
  isHost,
  isAlive,
});

describe('roomSlice', () => {
  it('joined sets identity, host flag, and opponents', () => {
    const state = roomReducer(
      init(),
      roomActions.joined({
        you: view('a', 'alice', true),
        players: [view('a', 'alice', true), view('b', 'bob')],
        state: 'WAITING',
        mode: DEFAULT_MODE,
        room: 'r',
        name: 'alice',
      }),
    );
    expect(state.selfId).toBe('a');
    expect(state.isHost).toBe(true);
    expect(state.opponents).toHaveLength(1);
    expect(state.opponents[0].name).toBe('bob');
  });

  it('lobby recomputes the host flag from hostId', () => {
    let state = roomReducer(
      init(),
      roomActions.joined({
        you: view('b', 'bob'),
        players: [view('a', 'alice', true), view('b', 'bob')],
        state: 'WAITING',
        mode: DEFAULT_MODE,
        room: 'r',
        name: 'bob',
      }),
    );
    expect(state.isHost).toBe(false);
    // alice leaves, bob promoted
    state = roomReducer(state, roomActions.lobby({ players: [view('b', 'bob', true)], hostId: 'b', state: 'WAITING' }));
    expect(state.isHost).toBe(true);
    expect(state.opponents).toHaveLength(0);
  });

  it('opponentSpectrum updates an opponent outline', () => {
    let state = roomReducer(
      init(),
      roomActions.joined({
        you: view('a', 'alice', true),
        players: [view('a', 'alice', true), view('b', 'bob')],
        state: 'WAITING',
        mode: DEFAULT_MODE,
        room: 'r',
        name: 'alice',
      }),
    );
    state = roomReducer(state, roomActions.opponentSpectrum({ playerId: 'b', name: 'bob', spectrum: [1, 2, 3] }));
    expect(state.opponents[0].spectrum).toEqual([1, 2, 3]);
  });

  it('playerDied marks an opponent dead', () => {
    let state = roomReducer(
      init(),
      roomActions.joined({
        you: view('a', 'alice', true),
        players: [view('a', 'alice', true), view('b', 'bob')],
        state: 'WAITING',
        mode: DEFAULT_MODE,
        room: 'r',
        name: 'alice',
      }),
    );
    state = roomReducer(state, roomActions.playerDied({ playerId: 'b', name: 'bob' }));
    expect(state.opponents[0].alive).toBe(false);
  });

  it('gameStarted and gameEnded drive the room state', () => {
    let state = roomReducer(init(), roomActions.gameStarted({ seed: 1, mode: DEFAULT_MODE, firstPieces: [] }));
    expect(state.state).toBe('PLAYING');
    state = roomReducer(state, roomActions.gameEnded({ winnerId: 'a', winnerName: 'alice' }));
    expect(state.state).toBe('FINISHED');
    expect(state.winnerName).toBe('alice');
  });

  it('connected / disconnected / error flags', () => {
    let state = roomReducer(init(), roomActions.connected());
    expect(state.connected).toBe(true);
    state = roomReducer(state, roomActions.disconnected());
    expect(state.connected).toBe(false);
    state = roomReducer(state, roomActions.setError('GAME_IN_PROGRESS'));
    expect(state.error).toBe('GAME_IN_PROGRESS');
    expect(roomReducer(state, roomActions.clearError()).error).toBeNull();
  });
});
