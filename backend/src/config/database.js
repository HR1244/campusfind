import mongoose from 'mongoose';
import { User, Item, Claim, Notification } from '../models/index.js';

export async function connectDatabase(uri, options = {}) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, ...options });
  await Promise.all([User, Item, Claim, Notification].map(model => model.init()));
}

export function transaction(work) {
  return mongoose.connection.transaction(work);
}
