import 'dotenv/config';
import mongoose from 'mongoose';
import { Invitation } from '../src/models.js';
import { hashToken, newToken } from '../src/util.js';
const name = process.argv[2];
if (!name) { console.error('Usage: npm run invite -- "Recipient Name" [validDays=30]'); process.exit(1); }
await mongoose.connect(process.env.MONGODB_URI);
const token = newToken();
const inv = await Invitation.create({ tokenHash: hashToken(token), recipientName: name, expiresAt: new Date(Date.now() + (+process.argv[3] || 30) * 864e5) });
console.log(`Invitation ID: ${inv._id}\nPrivate link (share only with her):\n${process.env.FRONTEND_URL}/#t=${token}`);
await mongoose.disconnect();
