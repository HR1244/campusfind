import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { mongoBinary } from './mongo-binary.js';

const dbPath = path.resolve('.mongo-data');
await mkdir(dbPath, { recursive: true });
const mongo = await MongoMemoryReplSet.create({
  binary: mongoBinary,
  instanceOpts: [{ port: 27017, dbPath, ip: '127.0.0.1' }],
  replSet: { name: 'campusfind', count: 1, storageEngine: 'wiredTiger' }
});
console.log('Local MongoDB ready:', mongo.getUri('campusfind'));

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await mongo.stop({ doCleanup: false, force: false });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
