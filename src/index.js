import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { processOutbox } from './email.js';
for (const k of ['MONGODB_URI', 'FRONTEND_URL', 'INVITATION_TOKEN_SECRET', 'NOTIFICATION_EMAIL', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']) if (!process.env[k]) { console.error(`Missing env: ${k}`); process.exit(1); }
await mongoose.connect(process.env.MONGODB_URI);
setInterval(() => processOutbox().catch(() => {}), 30000);
createApp().listen(process.env.PORT || 4000, () => console.log('API ready'));
