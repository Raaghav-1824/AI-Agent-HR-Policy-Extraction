import mongoose from 'mongoose';
import Policy from '../models/Policy';
import crypto from 'crypto';

export interface PolicyDoc {
  policyTitle: string;
  policyDescription?: string;
  publicationDate?: Date;
  department?: string;
  sourceUrl: string;
  groqSummary?: string;
  policyKey?: string;
}

export interface UpsertResult {
  action: 'inserted' | 'updated' | 'skipped';
  id?: string;
  result?: any;
}

export async function connectDB(uri: string): Promise<void> {
  await mongoose.connect(uri);
}

export async function upsertPolicy(doc: PolicyDoc): Promise<UpsertResult> {
  const policyKeyHash = doc.policyKey
    ? crypto.createHash('sha256').update(doc.policyKey).digest('hex')
    : undefined;

  const existing = await Policy.findOne({ sourceUrl: doc.sourceUrl }).lean();

  if (existing && existing.policyKeyHash === policyKeyHash) {
    return { action: 'skipped', id: existing._id.toString() };
  }

  const res = await Policy.updateOne(
    { sourceUrl: doc.sourceUrl },
    {
      $set: {
        policyTitle: doc.policyTitle,
        policyDescription: doc.policyDescription,
        publicationDate: doc.publicationDate,
        department: doc.department,
        groqSummary: doc.groqSummary,
        policyKeyHash
      },
      $currentDate: { lastUpdated: true }
    },
    { upsert: true }
  );

  const policy = await Policy.findOne({ sourceUrl: doc.sourceUrl });
  return { 
    action: existing ? 'updated' : 'inserted', 
    id: policy?._id.toString(),
    result: res 
  };
}
