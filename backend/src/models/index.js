import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const { ObjectId } = Schema.Types;
const reference = (ref, required = true) => ({ type: ObjectId, ref, required });

export const categories = ['Electronics', 'Books and Stationery', 'ID Cards', 'Keys', 'Wallets', 'Bags', 'Clothing', 'Accessories', 'Others'];
export const itemTypes = ['lost', 'found'];
export const itemStatuses = ['open', 'recovered'];
export const claimStatuses = ['pending', 'accepted', 'rejected', 'completed'];

const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  rollNumber: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  sessions: { type: [{ _id: false, id: String, expiresAt: Date }], select: false },
  revision: { type: Number, default: 0, select: false }
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

const itemSchema = new Schema({
  userId: { ...reference('User'), index: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  category: { type: String, enum: categories, required: true },
  type: { type: String, enum: itemTypes, required: true },
  imageUrl: { type: String, default: '' },
  imageKey: { type: String, default: '', select: false },
  location: { type: String, required: true },
  itemDate: { type: Date, required: true },
  status: { type: String, enum: itemStatuses, default: 'open' },
  acceptedClaimId: reference('Claim', false),
  revision: { type: Number, default: 0, select: false }
}, { timestamps: true, versionKey: false });
itemSchema.index({ type: 1, status: 1, createdAt: -1 });
itemSchema.index({ createdAt: -1, _id: -1 });

const claimSchema = new Schema({
  itemId: reference('Item'),
  claimantId: { ...reference('User'), index: true },
  message: { type: String, required: true },
  ownershipProof: { type: String, required: true },
  identifyingCharacteristics: { type: String, required: true },
  handoffNote: { type: String, default: '' },
  status: { type: String, enum: claimStatuses, default: 'pending', index: true }
}, { timestamps: true, versionKey: false });
claimSchema.index({ itemId: 1, claimantId: 1 }, { unique: true });

const notificationSchema = new Schema({
  userId: reference('User'),
  message: { type: String, required: true },
  isRead: { type: Boolean, default: false }
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const User = model('User', userSchema);
export const Item = model('Item', itemSchema);
export const Claim = model('Claim', claimSchema);
export const Notification = model('Notification', notificationSchema);
