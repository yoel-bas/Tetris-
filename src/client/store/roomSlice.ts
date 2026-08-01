import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { BOARD_WIDTH } from '../../shared/constants';
import type { Spectrum } from '../../shared/engine/types';
import {
  DEFAULT_MODE,
  type GameEndedPayload,
  type GameMode,
  type GameStartedPayload,
  type GameStateName,
  type LobbyPayload,
  type PlayerDiedPayload,
  type PlayerView,
  type ScoreEntry,
  type SpectrumPayload,
} from '../../shared/protocol';

export interface OpponentView {
  id: string;
  name: string;
  spectrum: Spectrum;
  alive: boolean;
}

export interface JoinedPayload {
  you: PlayerView;
  players: PlayerView[];
  state: GameStateName;
  mode: GameMode;
  room: string;
  name: string;
}

export interface RoomState {
  room: string | null;
  playerName: string | null;
  selfId: string | null;
  connected: boolean;
  isHost: boolean;
  players: PlayerView[];
  opponents: OpponentView[];
  state: GameStateName;
  winnerName: string | null;
  error: string | null;
  mode: GameMode;
  scores: ScoreEntry[];
}

const flatSpectrum = (): Spectrum => new Array(BOARD_WIDTH).fill(0);

const buildOpponents = (
  players: PlayerView[],
  selfId: string | null,
  previous: OpponentView[],
): OpponentView[] =>
  players
    .filter((p) => p.id !== selfId)
    .map((p) => {
      const existing = previous.find((o) => o.id === p.id);
      return { id: p.id, name: p.name, alive: p.isAlive, spectrum: existing?.spectrum ?? flatSpectrum() };
    });

const initialState: RoomState = {
  room: null,
  playerName: null,
  selfId: null,
  connected: false,
  isHost: false,
  players: [],
  opponents: [],
  state: 'WAITING',
  winnerName: null,
  error: null,
  mode: { ...DEFAULT_MODE },
  scores: [],
};

const roomSlice = createSlice({
  name: 'room',
  initialState,
  reducers: {
    connected: (state) => {
      state.connected = true;
    },
    disconnected: (state) => {
      state.connected = false;
    },
    joined: (state, action: PayloadAction<JoinedPayload>) => {
      state.room = action.payload.room;
      state.playerName = action.payload.name;
      state.selfId = action.payload.you.id;
      state.isHost = action.payload.you.isHost;
      state.players = action.payload.players;
      state.state = action.payload.state;
      state.mode = action.payload.mode;
      state.error = null;
      state.opponents = buildOpponents(action.payload.players, state.selfId, []);
    },
    lobby: (state, action: PayloadAction<LobbyPayload>) => {
      state.players = action.payload.players;
      state.state = action.payload.state;
      state.isHost = action.payload.hostId === state.selfId;
      state.opponents = buildOpponents(action.payload.players, state.selfId, state.opponents);
    },
    gameStarted: (state, action: PayloadAction<GameStartedPayload>) => {
      state.state = 'PLAYING';
      state.winnerName = null;
      state.mode = action.payload.mode;
      state.scores = [];
      state.opponents = state.opponents.map((o) => ({ ...o, alive: true, spectrum: flatSpectrum() }));
    },
    opponentSpectrum: (state, action: PayloadAction<SpectrumPayload>) => {
      const opponent = state.opponents.find((o) => o.id === action.payload.playerId);
      if (opponent) {
        opponent.spectrum = action.payload.spectrum;
        opponent.name = action.payload.name;
      } else {
        state.opponents.push({
          id: action.payload.playerId,
          name: action.payload.name,
          spectrum: action.payload.spectrum,
          alive: true,
        });
      }
    },
    playerDied: (state, action: PayloadAction<PlayerDiedPayload>) => {
      const opponent = state.opponents.find((o) => o.id === action.payload.playerId);
      if (opponent) opponent.alive = false;
    },
    gameEnded: (state, action: PayloadAction<GameEndedPayload>) => {
      state.state = 'FINISHED';
      state.winnerName = action.payload.winnerName;
      if (action.payload.scores) state.scores = action.payload.scores;
    },
    setError: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

export const roomActions = roomSlice.actions;
export const roomReducer = roomSlice.reducer;
