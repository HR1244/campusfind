import { Notification } from '../models/index.js';
import { HttpError, objectId } from '../utils/validation.js';

export const notificationsController = {
  async list(req, res) {
    const notifications = await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json({ notifications, unread: notifications.filter(notification => !notification.isRead).length });
  },
  async markRead(req, res) {
    const notification = await Notification.findOneAndUpdate(
      { _id: objectId(req.params.id), userId: req.user._id },
      { isRead: true },
      { returnDocument: 'after' }
    ).lean();
    if (!notification) throw new HttpError(404, 'Notification not found.');
    res.json({ notification });
  }
};
