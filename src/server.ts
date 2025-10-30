import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { connectDB } from './services/db';
import Policy from './models/Policy';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Serve static UI
app.use(express.static(path.join(__dirname, '..', 'public')));

// GET /api/policies?search=&dept=&page=1&limit=20
app.get('/api/policies', async (req, res) => {
  try {
    const page = Math.max(parseInt(String(req.query.page || '1'), 10), 1);
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '20'), 10), 1), 100);
    const search = String(req.query.search || '').trim();
    const dept = String(req.query.dept || '').trim();

    const filter: any = {};
    if (search) {
      filter.$or = [
        { policyTitle: { $regex: search, $options: 'i' } },
        { policyDescription: { $regex: search, $options: 'i' } },
        { groqSummary: { $regex: search, $options: 'i' } }
      ];
    }
    if (dept) filter.department = dept;

    const [items, total] = await Promise.all([
      Policy.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Policy.countDocuments(filter)
    ]);

    res.json({
      page,
      limit,
      total,
      items
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Server error' });
  }
});

// GET /api/stats
app.get('/api/stats', async (_req, res) => {
  try {
    const total = await Policy.countDocuments({});
    const byDept = await Policy.aggregate([
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    res.json({ total, byDept });
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Server error' });
  }
});

async function start() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required');
  await connectDB(uri);
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`UI available at http://localhost:${port}`);
  });
}

start().catch(err => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', err);
  process.exit(1);
});