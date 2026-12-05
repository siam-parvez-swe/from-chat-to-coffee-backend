import crypto from 'node:crypto';
export const hashToken = (t) => crypto.createHmac('sha256', process.env.INVITATION_TOKEN_SECRET || 'dev').update(String(t)).digest('hex');
export const newToken = () => crypto.randomBytes(32).toString('base64url');
const dhaka = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).reduce((a, p) => ((a[p.type] = p.value), a), {});
export const todayInDhaka = () => { const p = dhaka(); return `${p.year}-${p.month}-${p.day}`; };
export const nowTimeInDhaka = () => { const p = dhaka(); return `${p.hour}:${p.minute}`; };
export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
