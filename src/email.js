import nodemailer from 'nodemailer';
import { esc } from './util.js';
import { Reply, Invitation } from './models.js';
const LABEL = { ACCEPTED: 'Accepted', MAYBE: 'Maybe', DECLINED: 'Declined' };
const BILL = { YOU_PAY: 'You pay (you invited!)', MY_TREAT: 'Her treat', SPLIT: 'Split the bill', DECIDE_LATER: 'Decide when we meet' };
export function buildEmail(r, name) {
  const rows = [['Recipient', name], ['Response', LABEL[r.status]], ['Date', r.date], ['Time', r.time], ['Timezone', r.date || r.time ? r.timezone : null],
    ['Meeting Place', r.location], ['Preferred Drink', r.beverage], ['Who Pays', BILL[r.bill]], ['Personal Message', r.message], ['Submitted At', new Date(r.updatedAt || Date.now()).toISOString()]].filter(([, v]) => v);
  const html = `<div style="font-family:Georgia,serif;background:#F8EDDE;padding:24px"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:28px;color:#201610"><h2 style="margin:0 0 16px;color:#493023">Coffee Invitation Response</h2>${rows.map(([k, v]) => `<p style="margin:0 0 10px"><b style="color:#B77A48">${esc(k)}:</b> ${esc(v)}</p>`).join('')}</div></div>`;
  const text = 'COFFEE INVITATION RESPONSE\n\n' + rows.map(([k, v]) => `${k}: ${v}`).join('\n');
  const subject = r.status === 'ACCEPTED' ? '☕ Coffee Invitation — She Said Yes!' : 'Coffee Invitation — Response Received';
  return { subject, html, text };
}
let transport;
export const setTransport = (t) => (transport = t);
const getTransport = () => (transport ||= nodemailer.createTransport({ host: process.env.SMTP_HOST, port: +process.env.SMTP_PORT, secure: process.env.SMTP_SECURE === 'true', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }));
async function deliver(msg) {
  if (!transport && process.env.BREVO_API_KEY) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'From Chat to Coffee', email: process.env.BREVO_SENDER }, to: [{ email: process.env.NOTIFICATION_EMAIL }], subject: msg.subject, htmlContent: msg.html, textContent: msg.text }),
    });
    if (!r.ok) throw new Error(`Brevo ${r.status}: ${await r.text()}`);
    return;
  }
  if (!transport && process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'From Chat to Coffee <onboarding@resend.dev>', to: [process.env.NOTIFICATION_EMAIL], ...msg }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
    return;
  }
  await getTransport().sendMail({ from: process.env.SMTP_USER, to: process.env.NOTIFICATION_EMAIL, ...msg });
}
export async function processOutbox() {
  for (let i = 0; i < 10; i++) {
    const r = await Reply.findOneAndUpdate({ emailStatus: 'PENDING', nextAttemptAt: { $lte: new Date() } }, { $set: { nextAttemptAt: new Date(Date.now() + 120000) } }, { returnDocument: 'after' });
    if (!r) return;
    try {
      const inv = await Invitation.findById(r.invitationId);
      await deliver(buildEmail(r, inv?.recipientName));
      await Reply.updateOne({ _id: r._id, idempotencyKey: r.idempotencyKey }, { $set: { emailStatus: 'SENT' } });
    } catch (e) {
      console.error('Email attempt failed:', e.message);
      const n = r.emailRetryCount + 1;
      await Reply.updateOne({ _id: r._id }, { $set: { emailRetryCount: n, emailStatus: n >= 8 ? 'FAILED' : 'PENDING', nextAttemptAt: new Date(Date.now() + Math.min(2 ** n * 30000, 3600000)) } });
    }
  }
}