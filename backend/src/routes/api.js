import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authController } from '../controllers/auth.js';
import { itemController } from '../controllers/items.js';
import { claimsController } from '../controllers/claims.js';
import { notificationsController } from '../controllers/notifications.js';
import { adminController } from '../controllers/admin.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { uploadImage } from '../services/images.js';

export function apiRoutes(config, images) {
  const api = Router();
  const signedIn = authenticate(config);
  const student = [signedIn, requireRole('student')];
  const auth = authController(config);
  const items = itemController(images);
  const claims = claimsController;
  const notifications = notificationsController;
  const admin = adminController(images);
  const authLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 35,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' }
  });

  api.get('/health', (req, res) => res.json({ ok: true }));
  api.post('/auth/register', authLimit, auth.register);
  api.post('/auth/login', authLimit, auth.login);
  api.get('/auth/me', signedIn, auth.me);
  api.post('/auth/logout', signedIn, auth.logout);

  api.get('/items', items.list);
  api.get('/items/stats', items.stats);
  api.get('/items/mine', ...student, items.mine);
  api.get('/items/:id', items.details);
  api.post('/items', ...student, uploadImage, items.create);
  api.put('/items/:id', ...student, uploadImage, items.update);
  api.patch('/items/:id/recover', ...student, items.markRecovered);
  api.delete('/items/:id', ...student, items.remove);

  api.post('/claims', ...student, claims.create);
  api.get('/claims/my-claims', ...student, claims.mine);
  api.get('/claims/received', ...student, claims.received);
  api.patch('/claims/:id/status', ...student, claims.updateStatus);

  api.get('/notifications', signedIn, notifications.list);
  api.patch('/notifications/:id/read', signedIn, notifications.markRead);

  api.use('/admin', signedIn, requireRole('admin'));
  api.get('/admin/stats', admin.stats);
  api.get('/admin/users', admin.users);
  api.delete('/admin/users/:id', admin.removeUser);
  api.get('/admin/items', admin.items);
  api.delete('/admin/items/:id', admin.removeItem);
  api.get('/admin/claims', admin.claims);

  return api;
}
