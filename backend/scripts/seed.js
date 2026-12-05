import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { getConfig } from '../src/config/settings.js';
import { seedDemo } from './demo-data.js';

try {
  if (process.env.NODE_ENV === 'production') throw new Error('Use demo seed data only in a development or isolated demo database.');
  const config = getConfig();
  await connectDatabase(config.mongoUri);
  const counts = await seedDemo(config.emailDomains[0]);
  console.log('Demo records are available:', counts);
} catch (error) {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
