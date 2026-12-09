import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { connectDatabase } from './config/database.js';
import authRoutes from './routes/authRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import cycleRoutes from './routes/cycleRoutes.js';
import symptomRoutes from './routes/symptomRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import { startNotificationScheduler } from './services/notificationScheduler.js';
import aiRoutes from './routes/aiRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { getJwtSecret } from './utils/auth.js';

const app = express();
const port = Number(process.env.PORT) || 5001;
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(helmet());
app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.get('/api/health', (_request, response) => {
  response.status(200).json({ success: true, data: { status: 'ok', service: 'BloomHer API' } });
});
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/cycles', cycleRoutes);
app.use('/api/symptoms', symptomRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ai', aiRoutes);

app.use('/api', notFound);
app.use(errorHandler);

export { app };

async function startServer() {
  getJwtSecret();
  await connectDatabase();
  startNotificationScheduler();
  app.listen(port, () => console.info(`BloomHer API listening on port ${port}`));
}

const isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMainModule && process.env.NODE_ENV !== 'test') {
  startServer().catch(() => {
    console.error('API startup failed. Check MongoDB and required environment configuration.');
    process.exitCode = 1;
  });
}
