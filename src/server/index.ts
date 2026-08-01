import { createServer } from 'node:http';
import path from 'node:path';
import { GameManager } from './game/GameManager';
import { ScoreStore } from './game/ScoreStore';
import { createStaticApp } from './http/staticServer';
import { createIoServer } from './net/ioServer';

// Load environment from a local .env if present (Node 20.12+/22). Never committed.
try {
  process.loadEnvFile?.();
} catch {
  // No .env file — fall back to defaults / real environment variables.
}

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';
const clientOrigin = process.env.CLIENT_ORIGIN;

const app = createStaticApp();
const httpServer = createServer(app);
const manager = new GameManager();
// Bonus: persist best scores to a gitignored JSON file so they survive restarts.
const scoreStore = new ScoreStore(path.resolve(process.cwd(), 'data', 'scores.json'));

// Same-origin in production (the Node server serves the SPA). In development the Vite dev
// server proxies /socket.io, so CORS is only a safety net for direct connections.
createIoServer(httpServer, manager, isProduction ? undefined : clientOrigin, scoreStore);

httpServer.listen(PORT, HOST, () => {
  console.log(`Red Tetris server listening on http://${HOST}:${PORT}`);
});
