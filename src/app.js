import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { Invitation, Reply } from './models.js';
import { respondSchema } from './validation.js';
import { hashToken } from './util.js';
import { processOutbox } from './email.js';
const fail = (res, code, error, details) => res.status(code).json({ ok: false, error, ...(details && { details }) });
const limiter = (limit) => rateLimit({ windowMs: 15 * 60000, limit, standardHeaders: true, legacyHeaders: false });
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet({ referrerPolicy: { policy: 'no-referrer' }, contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } }));
  app.use(cors({ origin: process.env.FRONTEND_URL, methods: ['GET', 'POST'] }));
  app.use(express.json({ limit: '10kb' }));
  app.use('/api', (_q, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); }, limiter(100));
  app.get('/api/health', (_q, res) => res.json({ ok: true }));
  app.get('/api/invitations/:token', async (req, res, next) => {
    try {
      const inv = await Invitation.findOne({ tokenHash: hashToken(req.params.token), expiresAt: { $gt: new Date() } });
      if (!inv) return fail(res, 404, 'INVITATION_NOT_FOUND');
      res.json({ ok: true, data: { recipientName: inv.recipientName, senderName: process.env.SENDER_NAME, university: process.env.UNIVERSITY_NAME } });
    } catch (e) { next(e); }
  });
  app.post('/api/invitations/respond', limiter(15), async (req, res, next) => {
    try {
      const p = respondSchema.safeParse(req.body);
      if (!p.success) return fail(res, 400, 'VALIDATION_ERROR', p.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
      const { token, idempotencyKey, status, timezone, website, ...f } = p.data;
      const inv = await Invitation.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
      if (!inv) return fail(res, 404, 'INVITATION_NOT_FOUND');
      const safe = (r) => ({ status: r.status, date: r.date, time: r.time, timezone: r.timezone, location: r.location, beverage: r.beverage, bill: r.bill, message: r.message });
      const prev = await Reply.findOne({ invitationId: inv._id });
      if (prev?.idempotencyKey === idempotencyKey) return res.json({ ok: true, data: safe(prev) });
      const $set = { status, timezone, idempotencyKey, emailStatus: 'PENDING', emailRetryCount: 0, nextAttemptAt: new Date(), expiresAt: new Date(Date.now() + (+process.env.RETENTION_DAYS || 90) * 864e5) };
      const $unset = {};
      for (const k of ['date', 'time', 'location', 'beverage', 'bill', 'message']) f[k] ? ($set[k] = f[k]) : ($unset[k] = '');
      const doc = await Reply.findOneAndUpdate({ invitationId: inv._id }, { $set, $unset }, { upsert: true, new: true, setDefaultsOnInsert: true });
      processOutbox().catch(() => {});
      res.status(prev ? 200 : 201).json({ ok: true, data: safe(doc) });
    } catch (e) { next(e); }
  });
  app.use((_q, res) => fail(res, 404, 'NOT_FOUND'));
  app.use((_e, _q, res, _n) => fail(res, 500, 'SERVER_ERROR'));
  return app;
}
