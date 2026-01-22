import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { initializeDatabase } from './db/schema.js';
import { demoRoutes } from './routes/demos.js';
import { reviewRoutes } from './routes/reviews.js';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3001;
const HOST = process.env.HOST || '0.0.0.0';

async function main() {
  // Initialize database
  initializeDatabase();

  // Create Fastify instance
  const app = Fastify({
    logger: true,
  });

  // Register plugins
  const corsOrigin =
    process.env.CORS_ORIGIN?.split(',').map((origin) => origin.trim()).filter(Boolean) ??
    ['http://localhost:5173', 'http://localhost:3000'];

  await app.register(cors, {
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  });

  await app.register(multipart, {
    limits: {
      fileSize: 500 * 1024 * 1024, // 500MB max
    },
  });

  // Register routes
  await app.register(demoRoutes, { prefix: '/api' });
  await app.register(reviewRoutes, { prefix: '/api' });

  // Health check
  app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // Start server
  try {
    await app.listen({ port: PORT, host: HOST });
    console.log(`Server running at http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
