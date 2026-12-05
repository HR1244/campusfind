import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { Claim, Item, Notification, User } from '../src/models/index.js';

export const demoPassword = 'CampusDemo!24';
const id = (collection, value) => new mongoose.Types.ObjectId(collection + value.toString(16).padStart(23, '0'));
const reports = [
  ['Black wireless headphones', 'lost', 'Electronics', 'Central Library', 'Matte black over-ear headphones, last seen near the second-floor reading desks.', 'headphones'],
  ['Keys with black fob', 'found', 'Keys', 'Science Block Courtyard', 'Two brass keys and a dark fob were found on the stone bench by the main entrance.', 'keys'],
  ['Navy blue backpack', 'lost', 'Bags', 'Student Activity Center', 'Blue canvas backpack left near the courtyard bench after the club meeting.', 'backpack'],
  ['Green steel water bottle', 'found', 'Accessories', 'Sports Complex', 'Insulated bottle with a silver loop cap found near the basketball court.', 'bottle'],
  ['Black sunglasses', 'found', 'Accessories', 'Auditorium', 'Dark sunglasses found near the middle aisle after the evening event.', 'sunglasses'],
  ['Brown leather wallet', 'lost', 'Wallets', 'Main Cafeteria', 'A brown bifold wallet misplaced near the window-side tables.', 'wallet'],
  ['Calculus notebook', 'lost', 'Books and Stationery', 'Engineering Block', 'Blue ruled notebook with calculus notes inside. Last used in room E204.'],
  ['Campus ID card', 'found', 'ID Cards', 'Main Gate', 'A student ID card was handed in at the front entrance. Details are withheld for verification.'],
  ['Gray zip-up hoodie', 'lost', 'Clothing', 'Sports Complex', 'Lightweight gray hoodie with a hood and two pockets, left on the lower bleachers.'],
  ['White USB-C charger', 'found', 'Electronics', 'Computer Lab 2', 'White power adapter and charging cable found beside a lab workstation.'],
  ['Blue umbrella', 'found', 'Others', 'Central Library', 'A compact folding umbrella was found in the rack near the front desk.'],
  ['Black card holder', 'lost', 'Wallets', 'Main Cafeteria', 'Slim black card holder missing after lunch near the food counter.'],
  ['Drawing pencil pouch', 'found', 'Books and Stationery', 'Design Studio', 'Canvas pouch with pencils and an eraser, found at the back of the studio.'],
  ['USB flash drive', 'lost', 'Electronics', 'Computer Lab 1', 'Small silver flash drive misplaced near the printer after the practical session.'],
  ['Maroon scarf', 'found', 'Clothing', 'Auditorium', 'Maroon woven scarf left on a seat after the seminar.'],
  ['Bike lock key', 'lost', 'Keys', 'North Parking', 'One narrow key with a green cover missing from the bicycle parking area.'],
  ['Canvas tote bag', 'found', 'Bags', 'Central Library', 'Cream tote bag on a chair near the journal section.'],
  ['Mechanical drawing book', 'lost', 'Books and Stationery', 'Engineering Block', 'Large black sketchbook used for engineering drawing labs.'],
  ['Metal wristwatch', 'found', 'Accessories', 'Student Activity Center', 'Silver analog wristwatch found beside the registration desk.'],
  ['Lab coat', 'lost', 'Clothing', 'Chemistry Lab', 'White knee-length lab coat misplaced after the afternoon practical.'],
  ['Graphing calculator', 'found', 'Electronics', 'Exam Hall', 'A dark graphing calculator was handed in at the end of an exam.'],
  ['Red lunch box', 'lost', 'Others', 'Main Cafeteria', 'Red rectangular lunch container with a clip lid, last seen near the sink.']
];

async function insertMissing(Model, rows, session) {
  await Model.bulkWrite(rows.map(row => ({
    updateOne: {
      filter: { _id: row._id },
      update: { $setOnInsert: row },
      upsert: true,
      timestamps: false
    }
  })), { session });
}

export async function seedDemo(domain) {
  const passwordHash = await bcrypt.hash(demoPassword, 12);
  const now = new Date();
  const names = ['Campus Administrator', 'Aanya Sharma', 'Rohan Patel', 'Meera Iyer', 'Arjun Rao', 'Diya Nair'];
  const users = names.map((name, index) => ({
    _id: id('1', index + 1),
    name,
    email: (index ? 'student' + index : 'admin') + '@' + domain,
    rollNumber: index ? 'DEMO-' + (100 + index) : 'DEMO-ADMIN',
    role: index ? 'student' : 'admin',
    passwordHash,
    sessions: [],
    createdAt: now
  }));

  const items = reports.map(([title, type, category, location, description, image], index) => {
    const createdAt = new Date(now.getTime() - (index + 1) * 86400000);
    const itemDate = new Date(createdAt.toISOString().slice(0, 10) + 'T00:00:00.000Z');
    return {
      _id: id('2', index + 1),
      userId: users[1 + index % 5]._id,
      title, type, category, location, description,
      imageUrl: image ? '/demo-images/' + image + '.jpg' : '',
      itemDate, createdAt,
      updatedAt: createdAt,
      status: [16, 17, 18, 19, 20, 21].includes(index) ? 'recovered' : 'open'
    };
  });

  const claims = [
    [1, 1, 'pending'],
    [3, 2, 'accepted'],
    [4, 4, 'rejected'],
    [16, 5, 'completed']
  ].map(([itemIndex, studentIndex, status], index) => ({
    _id: id('3', index + 1),
    itemId: items[itemIndex]._id,
    claimantId: users[studentIndex]._id,
    message: 'I believe this is mine. I can meet on campus to collect it.',
    ownershipProof: 'I can describe where I left the item and a mark on the underside.',
    identifyingCharacteristics: 'A small scuff on the underside.',
    handoffNote: ['accepted', 'completed'].includes(status) ? 'Meet at the campus help desk after class.' : '',
    status,
    createdAt: now,
    updatedAt: now
  }));
  items[3].acceptedClaimId = claims[1]._id;
  items[16].acceptedClaimId = claims[3]._id;

  const notifications = [
    [2, 'You received a new claim for “Keys with black fob”.', false],
    [2, 'Your claim for “Green steel water bottle” was accepted.', false],
    [4, 'Your claim for “Black sunglasses” was rejected.', true],
    [5, 'Your claim for “Canvas tote bag” is complete. The item was marked recovered.', false]
  ].map(([index, message, isRead], i) => ({
    _id: id('4', i + 1), userId: users[index]._id, message, isRead, createdAt: now
  }));

  await mongoose.connection.transaction(async session => {
    await insertMissing(User, users, session);
    await insertMissing(Item, items, session);
    await insertMissing(Claim, claims, session);
    await insertMissing(Notification, notifications, session);
  });
  return { users: users.length, items: items.length, claims: claims.length, notifications: notifications.length };
}
