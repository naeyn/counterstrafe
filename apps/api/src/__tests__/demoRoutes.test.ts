import Fastify from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { demoRoutes } from '../routes/demos.js';
import { createParsedDemoFixture } from './fixtures.js';
import { resetTestDb, testDb } from './testDb.js';

vi.mock('../db/schema.js', async () => {
  const { testDb } = await import('./testDb.js');
  return { db: testDb, initializeDatabase: () => {} };
});

vi.mock('../services/storage.js', async () => {
  const { createParsedDemoFixture } = await import('./fixtures.js');
  return {
    saveDemoFile: vi.fn(),
    saveParsedDemo: vi.fn(),
    loadParsedDemo: vi.fn().mockResolvedValue(createParsedDemoFixture()),
    deleteDemoFiles: vi.fn(),
  };
});

function buildApp() {
  const app = Fastify();
  app.register(demoRoutes, { prefix: '/api' });
  return app;
}

beforeEach(() => {
  resetTestDb();
});

describe('demoRoutes', () => {
  it('lists demos', async () => {
    testDb.prepare(`
      INSERT INTO demos (id, filename, status, file_path, uploaded_at)
      VALUES (?, ?, ?, ?, ?)
    `).run('demo-1', 'match.dem', 'uploaded', '/tmp/demo-1.dem', '2024-01-01T00:00:00Z');

    const app = buildApp();
    const response = await app.inject({ method: 'GET', url: '/api/demos' });
    await app.close();

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.data.demos).toHaveLength(1);
  });

  it('returns 404 for missing demo', async () => {
    const app = buildApp();
    const response = await app.inject({ method: 'GET', url: '/api/demos/missing' });
    await app.close();

    expect(response.statusCode).toBe(404);
  });

  it('returns parsed demo data when ready', async () => {
    const parsed = createParsedDemoFixture();
    testDb.prepare(`
      INSERT INTO demos (id, filename, status, file_path, parsed_path, uploaded_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('demo-2', 'match.dem', 'ready', '/tmp/demo-2.dem', '/tmp/demo-2.json', '2024-01-01T00:00:00Z');

    const app = buildApp();
    const response = await app.inject({ method: 'GET', url: '/api/demos/demo-2/parsed' });
    await app.close();

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.parsed.metadata.mapName).toBe(parsed.metadata.mapName);
  });
});
