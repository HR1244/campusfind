import mongoose from 'mongoose';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function cleanText(value, label, min, max) {
  const cleaned = typeof value === 'string'
    ? value.trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    : '';
  if (cleaned.length < min || cleaned.length > max) {
    throw new HttpError(400, min === 0 ? label + ' can have at most ' + max + ' characters.' : label + ' must have ' + min + ' to ' + max + ' characters.');
  }
  return cleaned;
}

export function choice(value, label, allowed) {
  if (!allowed.includes(value)) throw new HttpError(400, 'Invalid ' + label + '.');
  return value;
}

export function objectId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid record ID.');
  return value;
}

export function dateOnly(value, label = 'Item date') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, label + ' must be a valid date.');
  }
  const date = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, label + ' must be a valid date.');
  }
  return date;
}

export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function publicUser(user) {
  const { _id, name, email, rollNumber, role, createdAt } = user;
  return { _id, name, email, rollNumber, role, createdAt };
}
