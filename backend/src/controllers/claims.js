import { transaction } from '../config/database.js';
import { Claim, Item } from '../models/index.js';
import { lockItem, lockStudent, notify, recover, rejectPending, sameId } from '../services/records.js';
import { choice, cleanText, HttpError, objectId } from '../utils/validation.js';

const itemSummary = 'title type status location imageUrl';
const claimView = query => query.populate('itemId', itemSummary).populate('claimantId', 'name');

export const claimsController = {
  async create(req, res) {
    const { itemId, message, ownershipProof, identifyingCharacteristics } = req.body || {};
    objectId(itemId);
    const fields = {
      message: cleanText(message, 'Message', 5, 500),
      ownershipProof: cleanText(ownershipProof, 'Ownership proof', 10, 1000),
      identifyingCharacteristics: cleanText(identifyingCharacteristics, 'Identifying characteristics', 3, 500)
    };
    const claim = await transaction(async session => {
      await lockStudent(req.user._id, session);
      const item = await lockItem(itemId, session);
      if (item.type !== 'found' || item.status !== 'open' || item.acceptedClaimId) {
        throw new HttpError(409, 'This item is no longer accepting claims.');
      }
      if (sameId(item.userId, req.user._id)) throw new HttpError(403, 'You cannot claim your own report.');
      if (await Claim.exists({ itemId, claimantId: req.user._id }).session(session)) {
        throw new HttpError(409, 'You already submitted a claim for this item.');
      }
      const [created] = await Claim.create([{ ...fields, itemId, claimantId: req.user._id }], { session });
      await notify(item.userId, 'You received a new claim for “' + item.title + '”.', session);
      return created;
    });
    res.status(201).json({ claim });
  },
  async mine(req, res) {
    const claims = await claimView(Claim.find({ claimantId: req.user._id }).sort({ createdAt: -1 })).lean();
    res.json({ claims });
  },
  async received(req, res) {
    const items = await Item.find({ userId: req.user._id }).select('_id').lean();
    const claims = await claimView(Claim.find({ itemId: { $in: items.map(item => item._id) } }).sort({ createdAt: -1 })).lean();
    res.json({ claims });
  },
  async updateStatus(req, res) {
    const id = objectId(req.params.id);
    const { status, handoffNote } = req.body || {};
    choice(status, 'claim status', ['accepted', 'rejected', 'completed']);
    const note = status === 'accepted' ? cleanText(handoffNote, 'Handoff note', 0, 500) : '';

    await transaction(async session => {
      const claim = await Claim.findById(id).session(session);
      if (!claim) throw new HttpError(404, 'Claim not found.');
      const item = await lockItem(claim.itemId, session);
      if (!sameId(item.userId, req.user._id)) throw new HttpError(403, 'Only the finder can manage this claim.');
      if (item.status === 'recovered') throw new HttpError(409, 'This item has already been recovered.');

      if (status === 'completed') {
        if (claim.status !== 'accepted' || !sameId(item.acceptedClaimId, claim._id)) {
          throw new HttpError(409, 'Accept this claim before completing it.');
        }
        await recover(item, session);
        return;
      }

      if (claim.status !== 'pending' || item.acceptedClaimId) throw new HttpError(409, 'This claim can no longer be changed.');
      claim.status = status;
      claim.handoffNote = note;
      await claim.save({ session });
      if (status === 'accepted') {
        item.acceptedClaimId = claim._id;
        await item.save({ session });
        await rejectPending(item, session, 'Your claim for “' + item.title + '” was declined after another claim was accepted.');
      }
      await notify(claim.claimantId, 'Your claim for “' + item.title + '” was ' + status + '.', session);
    });
    res.json({ claim: await claimView(Claim.findById(id)).lean() });
  }
};
