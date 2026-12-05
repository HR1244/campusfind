import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { User } from '../models/index.js';
import { tokenHours } from '../middleware/auth.js';
import { cleanText, HttpError, publicUser } from '../utils/validation.js';

const comparisonHash = bcrypt.hash('campusfind-comparison-only', 12);

async function startSession(user, secret) {
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + tokenHours * 3600000);
  await User.updateOne({ _id: user._id }, {
    $push: { sessions: { $each: [{ id, expiresAt }], $slice: -10 } }
  });

  const token = jwt.sign({}, secret, {
    algorithm: 'HS256',
    subject: String(user._id),
    jwtid: id,
    issuer: 'campusfind',
    expiresIn: tokenHours + 'h'
  });
  return { token, user: publicUser(user) };
}

export function authController(config) {
  return {
    async register(req, res) {
      const { name, email, rollNumber, password } = req.body || {};
      const normalizedEmail = cleanText(email, 'Email', 5, 150).toLowerCase();
      const domain = normalizedEmail.split('@')[1];
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || !config.emailDomains.includes(domain)) {
        throw new HttpError(400, 'Use a college email at ' + config.emailDomains.join(' or ') + '.');
      }

      const normalizedRoll = cleanText(rollNumber, 'Roll number', 3, 30).toUpperCase();
      if (!/^[A-Z0-9-]+$/.test(normalizedRoll)) throw new HttpError(400, 'Use only letters, numbers, or hyphens in the roll number.');
      if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
        throw new HttpError(400, 'Use a password with at least 8 characters and at most 72 UTF-8 bytes.');
      }

      const normalizedName = cleanText(name, 'Name', 2, 70);
      const passwordHash = await bcrypt.hash(password, 12);
      try {
        const user = await User.create({ name: normalizedName, email: normalizedEmail, rollNumber: normalizedRoll, passwordHash });
        res.status(201).json(await startSession(user, config.jwtSecret));
      } catch (error) {
        if (error.code === 11000) throw new HttpError(409, 'The email or roll number is already registered.');
        throw error;
      }
    },
    async login(req, res) {
      const { email, password } = req.body || {};
      const normalizedEmail = cleanText(email, 'Email', 5, 150).toLowerCase();
      if (typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
        throw new HttpError(400, 'Enter a valid password.');
      }
      const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
      const matches = await bcrypt.compare(password, user?.passwordHash || await comparisonHash);
      if (!user || !matches) throw new HttpError(401, 'Email or password is incorrect.');
      res.json(await startSession(user, config.jwtSecret));
    },
    me(req, res) {
      res.json({ user: publicUser(req.user) });
    },
    async logout(req, res) {
      await User.updateOne({ _id: req.user._id }, { $pull: { sessions: { id: req.sessionId } } });
      res.sendStatus(204);
    }
  };
}
