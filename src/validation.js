import { z } from 'zod';
import { todayInDhaka, nowTimeInDhaka } from './util.js';
export const BILL = ['YOU_PAY', 'MY_TREAT', 'SPLIT', 'DECIDE_LATER'];
const validDate = (s) => { const d = new Date(`${s}T00:00:00Z`); return !isNaN(d) && d.toISOString().slice(0, 10) === s; };
export const respondSchema = z.object({
  token: z.string().min(20).max(100),
  status: z.enum(['ACCEPTED', 'MAYBE', 'DECLINED']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  timezone: z.literal('Asia/Dhaka').default('Asia/Dhaka'),
  location: z.string().trim().min(1).max(160).optional(),
  beverage: z.string().trim().min(1).max(60).optional(),
  bill: z.enum(BILL).optional(),
  message: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().uuid(),
  website: z.string().max(0).optional(), // honeypot
}).strict().superRefine((v, ctx) => {
  const bad = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (v.date && (!validDate(v.date) || v.date < todayInDhaka())) bad('date', 'Choose today or a future date.');
  if (v.date === todayInDhaka() && v.time && v.time <= nowTimeInDhaka()) bad('time', 'Choose a time later than now.');
  const need = ['date', 'time', 'location', 'beverage', 'bill'];
  if (v.status === 'ACCEPTED') for (const k of need) if (!v[k]) bad(k, 'This is required.');
  if (v.status === 'DECLINED') for (const k of need) if (v[k]) bad(k, 'Not applicable.');
});
