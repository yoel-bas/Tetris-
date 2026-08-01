import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { gameReducer } from './gameSlice';
import { roomReducer } from './roomSlice';
import { socketMiddleware } from './socketMiddleware';

// RootState is derived from the combined reducers (not the configured store), which keeps
// it independent of the middleware and avoids a circular type reference.
const rootReducer = combineReducers({
  game: gameReducer,
  room: roomReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export const store = configureStore({
  reducer: rootReducer,
  // State is all plain data; the socket lives in middleware closure, not the store.
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ serializableCheck: false }).concat(socketMiddleware),
});

export type AppDispatch = typeof store.dispatch;
