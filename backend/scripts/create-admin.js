import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { getConfig } from '../src/config/settings.js';
import { User } from '../src/models/index.js';

try {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error('Set ADMIN_EMAIL and a random ADMIN_PASSWORD with at least 12 characters and at most 72 UTF-8 bytes.');
  }
  await connectDatabase(getConfig().mongoUri);
  await User.create({
    name: process.env.ADMIN_NAME?.trim() || 'Campus Administrator',
    email,
    rollNumber: process.env.ADMIN_ROLL_NUMBER?.trim().toUpperCase() || 'ADMIN-001',
    passwordHash: await bcrypt.hash(password, 12),
    role: 'admin'
  });
  console.log('Administrator created.');
} catch (error) {
  console.error(error.code === 11000 ? 'The email or roll number already exists.' : error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
