import Notification from '../models/Notification.js';
import emailService from './emailService.js';

// Tells people about something new: an in-app notification for each, plus an
// email when SMTP is configured. Both carry a title and a link only, never the
// message itself (docs/conventions.md).

export const NOTIFICATION_KINDS = ['message', 'announcement'];

const HOME = { parent: '/parent', teacher: '/teacher', school_admin: '/school-admin' };

/** The app path for a role: appPath('parent', 'messages/abc') → '/parent/messages/abc'. */
export const appPath = (role, path) => `${HOME[role] ?? ''}/${path}`;

const frontendUrl = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const sendEmail = (recipient, { title, link }) =>
  emailService
    .send({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: recipient.email,
      subject: title,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <p>Hi ${escapeHtml(recipient.first_name)},</p>
          <p>${escapeHtml(title)}.</p>
          <a href="${frontendUrl()}${link}"
             style="display: inline-block; padding: 10px 20px; background-color: #4F46E5; color: white; text-decoration: none; border-radius: 6px;">
            Open Edulens
          </a>
          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">You get these emails because you use Edulens LMS at your child’s school.</p>
        </div>`,
    })
    .catch((error) => console.error(`Failed to email a ${title} notification:`, error.message));

/**
 * recipients: [{ user_id, email, first_name, role }]
 * title / link: a string, or a function of the recipient.
 * emailOnce: skip the email for anyone who still has an unread notification
 *   about the same source (one email per conversation until they've read it).
 */
export const notify = async (recipients, { kind, sourceId, title, link, emailOnce = false }) => {
  if (!NOTIFICATION_KINDS.includes(kind)) throw new Error(`Unknown notification kind: ${kind}`);
  const unique = [...new Map(recipients.map((r) => [r.user_id, r])).values()];
  if (unique.length === 0) return;

  const byId = new Map(unique.map((r) => [r.user_id, r]));
  const resolve = (value) => (typeof value === 'function' ? (id) => value(byId.get(id)) : value);
  const alreadyUnread = await Notification.createMany([...byId.keys()], {
    kind,
    sourceId,
    title: resolve(title),
    link: resolve(link),
  });

  if (!emailService.enabled) return;
  for (const recipient of unique) {
    if (!recipient.email || (emailOnce && alreadyUnread.has(recipient.user_id))) continue;
    // Fire and forget: a slow mail server must never hold up the request.
    sendEmail(recipient, {
      title: typeof title === 'function' ? title(recipient) : title,
      link: typeof link === 'function' ? link(recipient) : link,
    });
  }
};
