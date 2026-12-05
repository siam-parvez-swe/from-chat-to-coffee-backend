import 'dotenv/config';
import mongoose from 'mongoose';
import { Invitation, Reply } from '../src/models.js';
await mongoose.connect(process.env.MONGODB_URI);
await Reply.deleteMany({ invitationId: process.argv[2] });
await Invitation.deleteOne({ _id: process.argv[2] });
console.log('Deleted invitation and its response.');
await mongoose.disconnect();
