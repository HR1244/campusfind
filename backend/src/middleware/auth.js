import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { HttpError } from '../utils/validation.js';

export const tokenHours = 8;

export function authenticate(config) {
  return async (req, res, next) => {
    const token = /^Bearer ([^ ]+)$/.exec(req.get('Authorization') || '')?.[1];
    if (!token) throw new HttpError(401, 'Please sign in to continue.');

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer: 'campusfind' });
    } catch {
      throw new HttpError(401, 'Your session expired. Please sign in again.');
    }

    req.user = await User.findOne({
      _id: payload.sub,
      sessions: { $elemMatch: { id: payload.jti, expiresAt: { $gt: new Date() } } }
    });
    if (!req.user) throw new HttpError(401, 'Your session expired. Please sign in again.');
    req.sessionId = payload.jti;
    next();
  };
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) throw new HttpError(403, 'You do not have access to this action.');
    next();
  };
}
