import mongoose from 'mongoose';
import { createApp } from './app.js';
import { getConfig } from './config/settings.js';
import { connectDatabase } from './config/database.js';

try {
  const config = getConfig();
  await connectDatabase(config.mongoUri);
  const app = await createApp(config);
  const server = app.listen(config.port, () => console.log('CampusFind API listening on port ' + config.port));
  server.on('error', error => {
    console.error('Could not bind the API listener:', error.code);
    process.exit(1);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => server.close(async () => {
      await mongoose.disconnect();
    }));
  }
} catch (error) {
  console.error('Could not start CampusFind:', error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
}
