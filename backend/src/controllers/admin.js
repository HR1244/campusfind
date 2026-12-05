import { transaction } from '../config/database.js';
import { Claim, Item, Notification, User } from '../models/index.js';
import { deleteItemRecord, itemCounts, lockItem, publicItemFields } from '../services/records.js';
import { HttpError, objectId } from '../utils/validation.js';

export function adminController(images) {
  return {
    async stats(req, res) {
      const [users, counts, pendingClaims, claimGroups, categoryGroups] = await Promise.all([
        User.countDocuments(),
        itemCounts(),
        Claim.countDocuments({ status: 'pending' }),
        Claim.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        Item.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }])
      ]);
      res.json({ users, ...counts, pendingClaims, claimGroups, categoryGroups });
    },
    async users(req, res) {
      const users = await User.find().select('name email rollNumber role createdAt').sort({ createdAt: -1 }).lean();
      res.json({ users });
    },
    async items(req, res) {
      const items = await Item.find().select(publicItemFields).populate('userId', 'name').sort({ createdAt: -1 }).lean();
      res.json({ items });
    },
    async claims(req, res) {
      const claims = await Claim.find().populate('itemId', 'title type status').populate('claimantId', 'name').sort({ createdAt: -1 }).lean();
      res.json({ claims });
    },
    async removeItem(req, res) {
      const id = objectId(req.params.id);
      const key = await transaction(async session => deleteItemRecord(await lockItem(id, session), session));
      await images.remove(key);
      res.sendStatus(204);
    },
    async removeUser(req, res) {
      const id = objectId(req.params.id);
      const keys = await transaction(async session => {
        const user = await User.findByIdAndDelete({ _id: id }, { session });
        if (!user) throw new HttpError(404, 'User not found.');
        if (user.role === 'admin') throw new HttpError(403, 'Administrator accounts cannot be removed here.');

        const owned = await Item.find({ userId: id }).select('+imageKey').session(session);
        const ownIds = owned.map(item => item._id);
        const accepted = await Claim.find({ claimantId: id, status: { $in: ['accepted', 'completed'] } }).select('_id itemId').session(session);
        for (const claim of accepted) {
          await Item.updateOne({ _id: claim.itemId, acceptedClaimId: claim._id }, { $unset: { acceptedClaimId: 1 }, $inc: { revision: 1 } }, { session });
        }

        await Claim.deleteMany({ $or: [{ claimantId: id }, { itemId: { $in: ownIds } }] }, { session });
        await Item.deleteMany({ userId: id }, { session });
        await Notification.deleteMany({ userId: id }, { session });
        return owned.map(item => item.imageKey);
      });
      await Promise.all(keys.map(images.remove));
      res.sendStatus(204);
    }
  };
}
