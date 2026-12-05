import { Claim, Item, Notification, User } from '../models/index.js';
import { HttpError } from '../utils/validation.js';

export const publicItemFields = 'userId title description category type imageUrl location itemDate status createdAt updatedAt';

export function sameId(first, second) {
  return Boolean(first && second && String(first) === String(second));
}

export async function lockStudent(id, session) {
  const result = await User.updateOne({ _id: id, role: 'student' }, { $inc: { revision: 1 } }, { session });
  if (!result.matchedCount) throw new HttpError(403, 'This student account is unavailable.');
}

export async function lockItem(id, session) {
  // A write to the parent item serializes claim changes, edits, recovery, and deletion.
  const item = await Item.findOneAndUpdate({ _id: id }, { $inc: { revision: 1 } }, { session, returnDocument: 'after' }).select('+imageKey');
  if (!item) throw new HttpError(404, 'Item not found.');
  return item;
}

export async function notify(userId, message, session) {
  await Notification.create([{ userId, message }], { session });
}

export async function rejectPending(item, session, message) {
  const pending = await Claim.find({ itemId: item._id, status: 'pending' }).select('claimantId').session(session);
  if (!pending.length) return;
  await Claim.updateMany({ itemId: item._id, status: 'pending' }, { status: 'rejected' }, { session });
  await Notification.insertMany(pending.map(claim => ({ userId: claim.claimantId, message })), { session });
}

export async function recover(item, session) {
  if (item.status === 'recovered') throw new HttpError(409, 'This item is already recovered.');

  if (item.acceptedClaimId) {
    const claim = await Claim.findOneAndUpdate(
      { _id: item.acceptedClaimId, status: 'accepted' },
      { status: 'completed' },
      { session }
    );
    if (!claim) throw new HttpError(409, 'The accepted claim is no longer available.');
    await notify(claim.claimantId, 'Your claim for “' + item.title + '” is complete. The item was marked recovered.', session);
  }

  await rejectPending(item, session, 'Your claim for “' + item.title + '” was closed because the item was recovered.');
  item.status = 'recovered';
  await item.save({ session });
  await notify(item.userId, 'You marked “' + item.title + '” as recovered.', session);
}

export async function deleteItemRecord(item, session) {
  await Claim.deleteMany({ itemId: item._id }, { session });
  await Item.deleteOne({ _id: item._id }, { session });
  return item.imageKey;
}

export async function itemCounts() {
  const [lost, found, recovered] = await Promise.all([
    Item.countDocuments({ type: 'lost' }),
    Item.countDocuments({ type: 'found' }),
    Item.countDocuments({ status: 'recovered' })
  ]);
  return { lost, found, recovered };
}
