import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { getDb } from './server/db.ts';
import { ownerRouter } from './server/routes/ownerRoutes.ts';
import { publicRouter } from './server/routes/publicRoutes.ts';
import { seedDatabase } from './server/seed.ts';

async function startServer() {
  const db = getDb();
  seedDatabase(db);

  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '4mb' }));

  // Ensure uploads directory exists and serve safely
  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'BITE HUB Operating System' });
  });

  // API Routes
  app.use('/api/public', publicRouter);
  app.use('/api', publicRouter);
  app.use('/api/owner', ownerRouter);

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BITE HUB server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BITE HUB server:', err);
  process.exit(1);
});
