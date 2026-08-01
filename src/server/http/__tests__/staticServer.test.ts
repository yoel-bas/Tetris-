// @vitest-environment node
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createStaticApp } from '../staticServer';

describe('static server', () => {
  const app = createStaticApp();

  it('serves an HTML document at the root', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
  });

  it('falls back to index.html for SPA deep links', async () => {
    const res = await request(app).get('/myroom/alice');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
  });
});
