import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/database.js';
import { getConfig } from '../src/config/settings.js';
import { Claim, User } from '../src/models/index.js';
import { seedDemo } from '../scripts/demo-data.js';
import { mongoBinary } from '../scripts/mongo-binary.js';

const password = 'TestingPass!46';
let mongo;
let directory;
let server;
let address;
let finder;
let claimant;
let another;
let admin;
let found;
let lost;
let firstClaim;

async function request(method, endpoint, { token, body, origin } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (origin) headers.Origin = origin;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch(address + endpoint, { method, headers, body });
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await response.json() : null;
  return { status: response.status, data, response };
}

const register = (name, email, rollNumber, fields = {}) => request('POST', '/api/auth/register', {
  body: { name, email, rollNumber, password, ...fields }
});
const login = (email, tokenPassword = password) => request('POST', '/api/auth/login', { body: { email, password: tokenPassword } });
const token = user => ({ token: user.token });

const fields = {
  title: 'Green research notebook', description: 'A green notebook found near the reading desks.',
  category: 'Books and Stationery', type: 'found', location: 'Central Library', itemDate: '2024-10-09'
};
const proof = {
  message: 'I think I left this at the reading desk.',
  ownershipProof: 'I wrote a practice timetable inside the back cover.',
  identifyingCharacteristics: 'A small green sticker under the clip.'
};
const claim = (user, item) => request('POST', '/api/claims', { ...token(user), body: { ...proof, itemId: item._id } });

describe('CampusFind REST API', { concurrency: false }, () => {
  before(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'campusfind-test-'));
    if (!process.env.TEST_MONGODB_URI) {
      mongo = await MongoMemoryReplSet.create({ binary: mongoBinary, replSet: { count: 1, storageEngine: 'wiredTiger' } });
    }
    const mongoUri = process.env.TEST_MONGODB_URI || mongo.getUri();
    const dbName = 'campusfind_test_' + randomBytes(8).toString('hex');
    const config = getConfig({
      JWT_SECRET: randomBytes(48).toString('hex'),
      COLLEGE_EMAIL_DOMAINS: 'campus.edu',
      CLIENT_ORIGINS: 'http://localhost:5173',
      UPLOAD_DIR: directory
    });
    await connectDatabase(mongoUri, { dbName });
    await User.create({ name: 'Test Admin', email: 'operator@campus.edu', rollNumber: 'OPS-001', role: 'admin', passwordHash: await bcrypt.hash(password, 12) });
    const app = await createApp(config);
    await new Promise((resolve, reject) => {
      server = app.listen(0, '127.0.0.1', resolve);
      server.once('error', reject);
    });
    address = 'http://127.0.0.1:' + server.address().port;
  });

  after(async () => {
    try {
      if (server) await new Promise(resolve => server.close(resolve));
      if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
      if (mongo) await mongo.stop();
      if (directory) await rm(directory, { recursive: true, force: true });
    }
  });

  test('registers students, hashes passwords, rejects duplicates, and enforces sign-in and roles', async () => {
    assert.equal((await register('Outside Student', 'test@outside.org', 'BAD-11')).status, 400);
    const first = await register('Finder Student', 'Finder@campus.edu', 'a-100', { role: 'admin' });
    assert.equal(first.status, 201);
    finder = first.data;
    assert.equal(finder.user.role, 'student');
    assert.equal(finder.user.rollNumber, 'A-100');
    assert.equal(finder.user.email, 'finder@campus.edu');
    assert.equal(finder.user.passwordHash, undefined);
    assert.equal(finder.user.sessions, undefined);

    const persisted = await User.findById(finder.user._id).select('+passwordHash');
    assert.notEqual(persisted.passwordHash, password);
    assert.ok(await bcrypt.compare(password, persisted.passwordHash));
    claimant = (await register('Claimant Student', 'claimant@campus.edu', 'A-101')).data;
    another = (await register('Other Student', 'other@campus.edu', 'A-102')).data;

    assert.equal((await register('Duplicate Student', 'duplicate@campus.edu', 'A-100')).status, 409);
    assert.equal((await login('finder@campus.edu', 'incorrect')).status, 401);
    assert.equal((await login('finder@campus.edu')).status, 200);
    assert.equal((await request('GET', '/api/auth/me')).status, 401);
    assert.equal((await request('GET', '/api/auth/me', token(finder))).data.user._id, finder.user._id);
    assert.equal((await request('GET', '/api/admin/users', token(finder))).status, 403);
    admin = (await login('operator@campus.edu')).data;
    assert.equal(admin.user.role, 'admin');
    const foreign = await request('GET', '/api/items', { origin: 'https://other.invalid' });
    assert.equal(foreign.status, 403);
    const allowed = await request('GET', '/api/items', { origin: 'http://localhost:5173' });
    assert.equal(allowed.response.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });

  test('creates lost and found reports, validates uploads, and keeps report editing private', async () => {
    assert.equal((await request('POST', '/api/items', { body: fields })).status, 401);
    assert.equal((await request('POST', '/api/items', { ...token(admin), body: fields })).status, 403);
    assert.equal((await request('POST', '/api/items', { ...token(finder), body: { ...fields, itemDate: '2024-02-31' } })).status, 400);

    const photo = await readFile(new URL('../demo-images/headphones.jpg', import.meta.url));
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    form.set('image', new Blob([photo], { type: 'image/jpeg' }), 'notebook.jpg');
    const created = await request('POST', '/api/items', { ...token(finder), body: form });
    assert.equal(created.status, 201);
    found = created.data.item;
    assert.equal(found.status, 'open');
    assert.match(found.imageUrl, /^\/uploads\/[a-f0-9-]+\.jpg$/);
    const uploaded = await request('GET', found.imageUrl);
    assert.equal(uploaded.response.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(Buffer.from(await uploaded.response.arrayBuffer()), photo);

    form.set('image', new Blob(['not a photo'], { type: 'image/jpeg' }), 'fake.jpg');
    assert.equal((await request('POST', '/api/items', { ...token(finder), body: form })).status, 400);
    form.set('image', new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], { type: 'image/png' }), 'large.png');
    assert.equal((await request('POST', '/api/items', { ...token(finder), body: form })).status, 400);
    form.set('image', new Blob(['image'], { type: 'image/gif' }), 'wrong.gif');
    assert.equal((await request('POST', '/api/items', { ...token(finder), body: form })).status, 400);

    const lostReport = await request('POST', '/api/items', { ...token(claimant), body: { ...fields, title: 'USB Adapter', category: 'Electronics', type: 'lost', itemDate: '2024-10-10' } });
    assert.equal(lostReport.status, 201);
    lost = lostReport.data.item;
    assert.equal((await request('PUT', '/api/items/' + found._id, { ...token(claimant), body: fields })).status, 403);
    assert.equal((await request('DELETE', '/api/items/' + found._id, token(claimant))).status, 403);
    assert.equal((await request('PATCH', '/api/items/' + found._id + '/recover', token(claimant))).status, 403);

    const updated = await request('PUT', '/api/items/' + found._id, { ...token(finder), body: { ...fields, title: 'Green lab notebook' } });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.item.imageUrl, found.imageUrl);
    found = updated.data.item;
    assert.equal((await request('GET', '/api/items/mine', token(finder))).data.items.length, 1);
  });

  test('filters, searches, sorts, paginates, and omits reporter contact information', async () => {
    const query = new URLSearchParams({ q: 'lab', category: 'Books and Stationery', type: 'found', location: 'library', status: 'open', from: '2024-10-09', to: '2024-10-09' });
    const filtered = await request('GET', '/api/items?' + query);
    assert.equal(filtered.status, 200);
    assert.deepEqual(filtered.data.items.map(item => item._id), [found._id]);
    assert.equal((await request('GET', '/api/items?q=' + encodeURIComponent('.*'))).data.total, 0);
    assert.equal((await request('GET', '/api/items?from=2024-10-11&to=2024-10-09')).status, 400);
    const paged = await request('GET', '/api/items?sort=name&limit=1&page=2');
    assert.equal(paged.data.pages, 2);
    assert.deepEqual(paged.data.items.map(item => item._id), [lost._id]);

    const detail = await request('GET', '/api/items/' + found._id);
    assert.equal(detail.data.item.canClaim, true);
    for (const key of ['email', 'rollNumber', 'passwordHash', 'ownershipProof', 'acceptedClaimId', 'imageKey']) assert.equal(detail.data.item[key], undefined);
    assert.deepEqual((await request('GET', '/api/items/stats')).data, { lost: 1, found: 1, recovered: 0 });
    assert.equal((await request('GET', '/api/items/bad-id')).status, 400);
  });

  test('allows one claim per student and only the finder can review it', async () => {
    assert.equal((await claim(claimant, lost)).status, 409);
    assert.equal((await claim(finder, found)).status, 403);
    const concurrent = await Promise.all([claim(claimant, found), claim(claimant, found)]);
    assert.deepEqual(concurrent.map(result => result.status).sort(), [201, 409]);
    firstClaim = concurrent.find(result => result.status === 201).data.claim;
    const other = await claim(another, found);
    assert.equal(other.status, 201);
    assert.equal((await request('GET', '/api/claims/received', token(finder))).data.claims.length, 2);
    assert.equal((await request('GET', '/api/claims/received', token(claimant))).data.claims.length, 0);
    assert.equal((await request('PATCH', '/api/claims/' + firstClaim._id + '/status', { ...token(claimant), body: { status: 'accepted' } })).status, 403);
    assert.equal((await request('PATCH', '/api/claims/' + firstClaim._id + '/status', { ...token(finder), body: { status: 'completed' } })).status, 409);

    const competing = await Promise.all([firstClaim._id, other.data.claim._id].map(id => request('PATCH', '/api/claims/' + id + '/status', {
      ...token(finder), body: { status: 'accepted', handoffNote: 'Meet at the library help desk.' }
    })));
    assert.deepEqual(competing.map(result => result.status).sort(), [200, 409]);
    firstClaim = competing.find(result => result.status === 200).data.claim;
    assert.equal((await Claim.countDocuments({ itemId: found._id, status: 'accepted' })), 1);
    assert.equal((await Claim.countDocuments({ itemId: found._id, status: 'rejected' })), 1);
    assert.equal((await request('GET', '/api/items/' + found._id)).data.item.canClaim, false);

    const alerts = (await request('GET', '/api/notifications', token(finder))).data;
    assert.equal(alerts.unread, 2);
    assert.equal((await request('PATCH', '/api/notifications/' + alerts.notifications[0]._id + '/read', token(claimant))).status, 404);
    assert.equal((await request('PATCH', '/api/notifications/' + alerts.notifications[0]._id + '/read', token(finder))).data.notification.isRead, true);
    const acceptedUser = firstClaim.claimantId._id === claimant.user._id ? claimant : another;
    assert.match((await request('GET', '/api/notifications', token(acceptedUser))).data.notifications[0].message, /accepted/);
  });

  test('completes handoff, closes recovery to new claims, and supports direct recovery', async () => {
    const completed = await request('PATCH', '/api/claims/' + firstClaim._id + '/status', { ...token(finder), body: { status: 'completed' } });
    assert.equal(completed.status, 200);
    assert.equal(completed.data.claim.status, 'completed');
    assert.equal(completed.data.claim.itemId.status, 'recovered');
    assert.equal((await claim(another, found)).status, 409);
    assert.equal((await request('PATCH', '/api/items/' + found._id + '/recover', token(finder))).status, 409);
    assert.equal((await request('PATCH', '/api/items/' + lost._id + '/recover', token(claimant))).data.item.status, 'recovered');
    assert.equal((await request('GET', '/api/items?status=recovered')).data.total, 2);
    assert.equal((await request('GET', '/api/notifications', token(finder))).data.notifications.some(row => row.message.includes('recovered')), true);
  });

  test('supports independent rejection and deletion of an accepted claimant', async () => {
    const extra = (await request('POST', '/api/items', { ...token(finder), body: fields })).data.item;
    const rejectedClaim = (await claim(claimant, extra)).data.claim;
    const rejected = await request('PATCH', '/api/claims/' + rejectedClaim._id + '/status', { ...token(finder), body: { status: 'rejected' } });
    assert.equal(rejected.data.claim.status, 'rejected');
    const acceptedClaim = (await claim(another, extra)).data.claim;
    assert.equal((await request('PATCH', '/api/claims/' + acceptedClaim._id + '/status', { ...token(finder), body: { status: 'accepted' } })).status, 200);
    assert.equal((await request('DELETE', '/api/admin/users/' + another.user._id, token(admin))).status, 204);
    assert.equal((await request('GET', '/api/auth/me', token(another))).status, 401);
    assert.equal((await request('GET', '/api/items/' + extra._id)).data.item.canClaim, true);
    assert.equal((await request('DELETE', '/api/items/' + extra._id, token(finder))).status, 204);
    assert.equal((await Claim.countDocuments({ itemId: extra._id })), 0);
  });

  test('moderates reports, exposes aggregate charts, and revokes signed-out tokens', async () => {
    const stats = (await request('GET', '/api/admin/stats', token(admin))).data;
    assert.equal(stats.users, 3);
    assert.equal(stats.recovered, 2);
    assert.ok(stats.claimGroups.length);
    assert.ok(stats.categoryGroups.length);
    assert.equal((await request('GET', '/api/admin/items', token(admin))).data.items.length, 2);
    const users = (await request('GET', '/api/admin/users', token(admin))).data.users;
    assert.equal(users.find(user => user.role === 'admin').passwordHash, undefined);
    assert.equal((await request('GET', '/api/admin/claims', token(admin))).status, 200);
    assert.equal((await request('DELETE', '/api/admin/users/' + admin.user._id, token(admin))).status, 403);
    assert.equal((await request('DELETE', '/api/admin/items/' + found._id, token(admin))).status, 204);
    assert.equal((await request('GET', '/api/items/' + found._id)).status, 404);
    assert.equal((await request('GET', found.imageUrl)).status, 404);
    assert.equal((await Claim.countDocuments({ itemId: found._id })), 0);
    assert.equal((await request('POST', '/api/auth/logout', token(claimant))).status, 204);
    assert.equal((await request('GET', '/api/auth/me', token(claimant))).status, 401);
  });

  test('seeds complete demo data and can be rerun without duplicates', async () => {
    const counts = await seedDemo('demo.campus.edu');
    assert.deepEqual(counts, { users: 6, items: 22, claims: 4, notifications: 4 });
    await seedDemo('demo.campus.edu');
    const result = await request('GET', '/api/items?limit=48');
    assert.equal(result.data.total, 23);
    const photo = await request('GET', '/demo-images/keys.jpg');
    assert.equal(photo.status, 200);
    assert.equal((await login('admin@demo.campus.edu', 'CampusDemo!24')).data.user.role, 'admin');
  });
});
