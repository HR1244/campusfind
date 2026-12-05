import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errors } from './middleware/errors.js';
import { apiRoutes } from './routes/api.js';
import { createImageStorage } from './services/images.js';
import { HttpError } from './utils/validation.js';

export async function createApp(config) {
  const app = express();
  const images = await createImageStorage(config);
  app.set('trust proxy', config.proxyHops || false);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.clientOrigins.includes(origin)) return callback(null, true);
      callback(new HttpError(403, 'This origin is not allowed to use the API.'));
    }
  }));
  app.use(express.json({ limit: '32kb' }));
  app.use('/uploads', express.static(config.uploads, { dotfiles: 'deny', maxAge: '1h' }));
  app.use('/demo-images', express.static(config.demoImages, { dotfiles: 'deny', maxAge: '1d' }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, apiRoutes(config, images));
  app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));
  app.use(errors);
  return app;
}
