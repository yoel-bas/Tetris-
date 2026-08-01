import { createAction } from '@reduxjs/toolkit';
import type { GameMode } from '../../shared/protocol';

// Intent actions the socket middleware translates into outbound socket.io emits.
export const socketConnect = createAction<{ room: string; name: string }>('socket/connect');
export const socketDisconnect = createAction('socket/disconnect');
export const emitStart = createAction<{ mode?: Partial<GameMode> }>('socket/emitStart');
export const emitRestart = createAction('socket/emitRestart');
