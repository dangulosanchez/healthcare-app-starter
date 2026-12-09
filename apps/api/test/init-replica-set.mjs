import { setTimeout } from 'node:timers/promises';
import mongoose from 'mongoose';

const [port, setName] = process.argv.slice(2);
if (!port || !setName) throw new Error('Pass the local MongoDB port and replica-set name.');

const host = 'localhost:' + port;
const client = new mongoose.mongo.MongoClient('mongodb://' + host + '/?directConnection=true', {
  serverSelectionTimeoutMS: 30_000,
});

try {
  const admin = (await client.connect()).db('admin');
  await admin.command({ replSetInitiate: { _id: setName, members: [{ _id: 0, host }] } });
  const deadline = Date.now() + 20_000;
  while (!(await admin.command({ hello: 1 })).isWritablePrimary) {
    if (Date.now() >= deadline) throw new Error('The test replica set did not elect a writable primary.');
    await setTimeout(200);
  }
} finally {
  await client.close();
}
