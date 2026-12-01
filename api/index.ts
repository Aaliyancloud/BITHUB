import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { getDb, getUploadsDir } from '../server/db.ts';
import { ownerRouter } from '../server/routes/ownerRoutes.ts';
import { publicRouter } from '../server/routes/publicRoutes.ts';
import { seedDatabase } from '../server/seed.ts';

const db = getDb();
seedDatabase(db);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '4mb' }));

app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({ error: 'Malformed JSON request body.' });
    return;
  }
  next(err);
});

const uploadsDir = getUploadsDir();
try {
  fs.mkdirSync(uploadsDir, { recursive: true });
} catch {
  // ignore on read-only environments
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'BITE HUB Serverless Operating System' });
});

app.use('/api/public', publicRouter);
app.use('/api', publicRouter);
app.use('/api/owner', ownerRouter);

export default app;
