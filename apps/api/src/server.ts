import mongoose from 'mongoose';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { connectDatabase } from './models.js';

try {
  const config = readConfig();
  await connectDatabase(config.mongoUri);
  const server = createApp(config).listen(config.port, config.host, () => {
    console.log('Healthcare starter API is listening on port', config.port);
  });
  server.once('error', async () => {
    console.error('Unable to start the API listener.');
    await mongoose.disconnect();
    process.exitCode = 1;
  });
  function shutdown() {
    server.close(() => { void mongoose.disconnect(); });
    server.closeAllConnections();
  }
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
} catch {
  console.error('API startup failed. Check the documented origin, database URI, and replica-set setup.');
  await mongoose.disconnect();
  process.exitCode = 1;
}
