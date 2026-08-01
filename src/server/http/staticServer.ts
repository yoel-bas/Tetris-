import express, { type Express } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// Project root is three levels up from src/server/http; the Vite build lands in ./dist.
export const DIST_DIR = path.resolve(here, '../../../dist');

/**
 * Serves the built SPA. Static assets (index.html, bundle, /assets/*) are served directly;
 * any other path falls back to index.html so deep links like /myroom/alice work on refresh.
 */
export const createStaticApp = (distDir: string = DIST_DIR): Express => {
  const app = express();
  app.use(express.static(distDir));

  const indexFile = path.join(distDir, 'index.html');
  // Catch-all for SPA routes; the negative lookahead leaves the socket.io path alone.
  app.get(/^\/(?!socket\.io\/).*/, (_req, res) => {
    if (fs.existsSync(indexFile)) {
      res.sendFile(indexFile);
      return;
    }
    res
      .status(200)
      .type('html')
      .send(
        '<!doctype html><html><head><title>Red Tetris</title></head><body>' +
          '<p>Client bundle not found. Run <code>npm run build</code> first.</p>' +
          '</body></html>',
      );
  });

  return app;
};
