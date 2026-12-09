import mongoose from 'mongoose';
import { readConfig } from './config.js';
import { seedDemo } from './demo-data.js';
import { connectDatabase } from './models.js';
import { passwordInput } from './validation.js';

try {
  const { mongoUri } = readConfig();
  const localDemo = /^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/healthcare_starter_demo(?:\?|$)/.test(mongoUri);
  if (process.env.NODE_ENV === 'production' || !localDemo) {
    throw new Error('The demo seed requires a local healthcare_starter_demo database.');
  }
  const password = passwordInput.parse(process.env.DEMO_PASSWORD);
  await connectDatabase(mongoUri, 'healthcare_starter_demo');
  await seedDemo(password);
  console.log('Synthetic demo organizations, accounts, and patients are ready.');
} catch {
  console.error('Demo setup failed. Check the loopback replica-set URI and a DEMO_PASSWORD of 12–128 characters.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
