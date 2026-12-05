import { transaction } from '../config/database.js';
import { Claim, Item, categories, itemStatuses, itemTypes } from '../models/index.js';
import { deleteItemRecord, itemCounts, lockItem, lockStudent, publicItemFields, recover, sameId } from '../services/records.js';
import { choice, cleanText, dateOnly, escapeRegex, HttpError, objectId } from '../utils/validation.js';

function validatedReport(body) {
  const itemDate = dateOnly(body.itemDate);
  // Allow the current local calendar date across time zones.
  if (itemDate.getTime() > Date.now() + 14 * 3600000) throw new HttpError(400, 'Choose a date on or before today.');
  return {
    title: cleanText(body.title, 'Item name', 3, 90),
    description: cleanText(body.description, 'Description', 10, 1500),
    type: choice(body.type, 'report type', itemTypes),
    category: choice(body.category, 'category', categories),
    location: cleanText(body.location, 'Campus location', 2, 100),
    itemDate
  };
}

export function itemController(images) {
  return {
    async list(req, res) {
      const { q, type, category, location, status, from, to, sort = 'newest', page = '1', limit = '12' } = req.query;
      const filter = {};
      if (type) filter.type = choice(type, 'report type', itemTypes);
      if (category) filter.category = choice(category, 'category', categories);
      if (status) filter.status = choice(status, 'item status', itemStatuses);
      if (location) filter.location = { $regex: escapeRegex(cleanText(location, 'Location', 1, 100)), $options: 'i' };
      if (q && (typeof q !== 'string' || q.trim())) {
        const pattern = escapeRegex(cleanText(q, 'Keyword', 1, 100));
        filter.$or = ['title', 'description', 'category', 'location'].map(field => ({ [field]: { $regex: pattern, $options: 'i' } }));
      }
      if (from || to) {
        const start = from && dateOnly(from, 'Start date');
        const end = to && dateOnly(to, 'End date');
        if (start && end && start > end) throw new HttpError(400, 'Start date must be on or before end date.');
        filter.itemDate = {};
        if (start) filter.itemDate.$gte = start;
        if (end) filter.itemDate.$lt = new Date(end.getTime() + 86400000);
      }

      if (typeof page !== 'string' || typeof limit !== 'string' || !/^\d{1,5}$/.test(page) || !/^\d{1,2}$/.test(limit) || +page < 1 || +limit < 1 || +limit > 48) {
        throw new HttpError(400, 'Invalid page or page size.');
      }
      choice(sort, 'sort order', ['newest', 'oldest', 'name']);
      const order = { newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 }, name: { title: 1, _id: 1 } }[sort];
      const [items, total] = await Promise.all([
        Item.find(filter).select(publicItemFields).sort(order).skip((+page - 1) * +limit).limit(+limit).lean(),
        Item.countDocuments(filter)
      ]);
      res.json({ items, total, page: +page, pages: Math.ceil(total / +limit) });
    },
    async stats(req, res) {
      res.json(await itemCounts());
    },
    async details(req, res) {
      const item = await Item.findById(objectId(req.params.id)).select(publicItemFields + ' acceptedClaimId').lean();
      if (!item) throw new HttpError(404, 'This item report was not found.');
      const { acceptedClaimId, ...fields } = item;
      res.json({ item: { ...fields, canClaim: item.type === 'found' && item.status === 'open' && !acceptedClaimId } });
    },
    async mine(req, res) {
      const items = await Item.find({ userId: req.user._id }).select(publicItemFields).sort({ createdAt: -1 }).lean();
      res.json({ items });
    },
    async create(req, res) {
      const fields = validatedReport(req.body || {});
      const image = req.file ? await images.save(req.file) : {};
      let id;
      try {
        id = await transaction(async session => {
          await lockStudent(req.user._id, session);
          const [item] = await Item.create([{ ...fields, ...image, userId: req.user._id }], { session });
          return item._id;
        });
      } catch (error) {
        await images.remove(image.imageKey);
        throw error;
      }
      res.status(201).json({ item: await Item.findById(id).select(publicItemFields).lean() });
    },
    async update(req, res) {
      const id = objectId(req.params.id);
      const fields = validatedReport(req.body || {});
      const existing = await Item.findById(id).select('userId');
      if (!existing) throw new HttpError(404, 'Item not found.');
      if (!sameId(existing.userId, req.user._id)) throw new HttpError(403, 'You can only edit your own reports.');

      const image = req.file ? await images.save(req.file) : {};
      let oldKey;
      try {
        oldKey = await transaction(async session => {
          const item = await lockItem(id, session);
          if (!sameId(item.userId, req.user._id)) throw new HttpError(403, 'You can only edit your own reports.');
          if (item.status === 'recovered' && fields.type !== item.type) throw new HttpError(409, 'Recovered reports cannot change type.');
          if (fields.type !== item.type && await Claim.exists({ itemId: id }).session(session)) {
            throw new HttpError(409, 'This report has claims and cannot change type.');
          }
          const previousKey = image.imageKey ? item.imageKey : '';
          item.set({ ...fields, ...image });
          await item.save({ session });
          return previousKey;
        });
      } catch (error) {
        await images.remove(image.imageKey);
        throw error;
      }
      await images.remove(oldKey);
      res.json({ item: await Item.findById(id).select(publicItemFields).lean() });
    },
    async markRecovered(req, res) {
      const id = objectId(req.params.id);
      await transaction(async session => {
        const item = await lockItem(id, session);
        if (!sameId(item.userId, req.user._id)) throw new HttpError(403, 'Only the reporter can mark this item as recovered.');
        await recover(item, session);
      });
      res.json({ item: await Item.findById(id).select(publicItemFields).lean() });
    },
    async remove(req, res) {
      const id = objectId(req.params.id);
      const imageKey = await transaction(async session => {
        const item = await lockItem(id, session);
        if (!sameId(item.userId, req.user._id)) throw new HttpError(403, 'You can only delete your own reports.');
        return deleteItemRecord(item, session);
      });
      await images.remove(imageKey);
      res.sendStatus(204);
    }
  };
}
