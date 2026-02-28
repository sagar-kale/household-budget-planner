import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

const createSchema = z.object({
  amount: z.number().positive(),
  description: z.string().min(1),
  date: z.string(),
  type: z.enum(['INCOME', 'EXPENSE']),
  categoryId: z.string(),
  tags: z.array(z.string()).optional().default([]),
  accountId: z.string().optional(),
});

const bulkCreateSchema = z.object({
  transactions: z.array(z.object({
    amount: z.number().positive(),
    description: z.string().min(1),
    date: z.string(),
    type: z.enum(['INCOME', 'EXPENSE']),
    categoryId: z.string(),
    accountId: z.string().optional(),
  })).min(1),
});

router.get('/', async (req: AuthRequest, res) => {
  const { month, year } = req.query;
  const where: Record<string, unknown> = { householdId: req.householdId };

  if (month && year) {
    const m = parseInt(month as string);
    const y = parseInt(year as string);
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0, 23, 59, 59);
    where.date = { gte: start, lte: end };
  }

  if (req.query.accountId) where.accountId = req.query.accountId as string;

  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt((req.query.pageSize as string) || '25', 10) || 25));
  const skip = (page - 1) * pageSize;

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: { category: true, account: true },
      orderBy: { date: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.transaction.count({ where }),
  ]);

  res.json({
    data: transactions.map(t => ({ ...t, tags: JSON.parse(t.tags || '[]') })),
    total,
    page,
    pageSize,
  });
});

router.post('/', validate(createSchema), async (req: AuthRequest, res) => {
  const { tags, accountId, ...data } = req.body;
  const transaction = await prisma.transaction.create({
    data: {
      ...data,
      date: new Date(data.date),
      tags: JSON.stringify(tags),
      householdId: req.householdId!,
      ...(accountId && { accountId }),
    },
    include: { category: true, account: true },
  });
  res.status(201).json({ ...transaction, tags: JSON.parse(transaction.tags) });
});

router.post('/bulk', validate(bulkCreateSchema), async (req: AuthRequest, res) => {
  const { transactions } = req.body;
  const result = await prisma.transaction.createMany({
    data: transactions.map((t: { amount: number; description: string; date: string; type: string; categoryId: string; accountId?: string }) => ({
      amount: t.amount,
      description: t.description,
      date: new Date(t.date),
      type: t.type,
      categoryId: t.categoryId,
      accountId: t.accountId || null,
      tags: '[]',
      householdId: req.householdId!,
    })),
  });
  res.status(201).json({ count: result.count });
});

router.put('/:id', async (req: AuthRequest, res) => {
  const { id } = req.params;
  const existing = await prisma.transaction.findFirst({ where: { id, householdId: req.householdId } });
  if (!existing) return res.status(404).json({ message: 'Transaction not found' });

  const { tags, date, ...rest } = req.body;
  const transaction = await prisma.transaction.update({
    where: { id },
    data: {
      ...rest,
      ...(date && { date: new Date(date) }),
      ...(tags && { tags: JSON.stringify(tags) }),
    },
    include: { category: true },
  });
  res.json({ ...transaction, tags: JSON.parse(transaction.tags) });
});

// Clear all transactions for the household
router.delete('/all', async (req: AuthRequest, res) => {
  const deleted = await prisma.transaction.deleteMany({
    where: { householdId: req.householdId },
  });
  res.json({ deleted: deleted.count, message: `Deleted ${deleted.count} transactions` });
});

router.delete('/:id', async (req: AuthRequest, res) => {
  const { id } = req.params;
  const existing = await prisma.transaction.findFirst({ where: { id, householdId: req.householdId } });
  if (!existing) return res.status(404).json({ message: 'Transaction not found' });
  await prisma.transaction.delete({ where: { id } });
  res.status(204).send();
});

export default router;
