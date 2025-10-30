import { Schema, model } from 'mongoose';

const PolicySchema = new Schema({
  policyTitle: { type: String, required: true },
  policyDescription: String,
  publicationDate: Date,
  department: String,
  sourceUrl: { type: String, required: true, unique: true, index: true },
  groqSummary: String,
  policyKeyHash: String, // hash of Groq "policy key" summary for dedupe
  lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

export default model('Policy', PolicySchema);
