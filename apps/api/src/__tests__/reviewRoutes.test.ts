import Fastify from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reviewRoutes } from '../routes/reviews.js';
import { resetTestDb, testDb } from './testDb.js';

vi.mock('../db/schema.js', async () => {
  const { testDb } = await import('./testDb.js');
  return { db: testDb, initializeDatabase: () => {} };
});

function buildApp() {
  const app = Fastify();
  app.register(reviewRoutes, { prefix: '/api' });
  return app;
}

beforeEach(() => {
  resetTestDb();
  testDb.prepare(`
    INSERT INTO demos (id, filename, status, file_path, uploaded_at)
    VALUES (?, ?, ?, ?, ?)
  `).run('demo-1', 'match.dem', 'ready', '/tmp/demo-1.dem', '2024-01-01T00:00:00Z');
});

describe('reviewRoutes', () => {
  it('creates and lists review flags', async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: 'POST',
      url: '/api/demos/demo-1/review-flags',
      payload: {
        tick: 120,
        roundNumber: 3,
        category: 'spacing',
        note: 'Stacked too close to ramp',
      },
    });

    expect(createResponse.statusCode).toBe(200);
    const created = createResponse.json();
    expect(created.data.category).toBe('spacing');

    const listResponse = await app.inject({
      method: 'GET',
      url: '/api/demos/demo-1/review-flags',
    });

    await app.close();

    expect(listResponse.statusCode).toBe(200);
    const listed = listResponse.json();
    expect(listed.data.flags).toHaveLength(1);
  });

  it('updates review flag status', async () => {
    testDb.prepare(`
      INSERT INTO review_flags (id, demo_id, tick, round_number, category, note, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('flag-1', 'demo-1', 240, 4, 'mistake', 'Overpeeked mid', 'flagged');

    const app = buildApp();
    const response = await app.inject({
      method: 'PATCH',
      url: '/api/review-flags/flag-1',
      payload: { status: 'reviewed' },
    });

    await app.close();

    expect(response.statusCode).toBe(200);
    expect(response.json().data.status).toBe('reviewed');
  });
});
