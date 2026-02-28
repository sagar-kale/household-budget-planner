import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

const createSchema = z.object({
  amount: z.number().positive(),
  categoryId: z.string(),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020),
});

const updateSchema = z.object({
  amount: z.number().positive(),
});

async function withSpent(budget: { id: string; categoryId: string; householdId: string; month: number; year: number; amount: number; category: unknown }, householdId: string) {
  const spent = await prisma.transaction.aggregate({
    where: {
      categoryId: budget.categoryId,
      householdId,
      type: 'EXPENSE',
      date: {
        gte: new Date(budget.year, budget.month - 1, 1),
        lte: new Date(budget.year, budget.month, 0, 23, 59, 59),
      },
    },
    _sum: { amount: true },
  });
  return { ...budget, spent: spent._sum.amount ?? 0 };
}

router.get('/', async (req: AuthRequest, res) => {
  const { month, year } = req.query;
  const where: Record<string, unknown> = { householdId: req.householdId };
  if (month) where.month = parseInt(month as string);
  if (year) where.year = parseInt(year as string);

  const budgets = await prisma.budget.findMany({
    where,
    include: { category: true },
    orderBy: { category: { name: 'asc' } },
  });

  const result = await Promise.all(budgets.map(b => withSpent(b as Parameters<typeof withSpent>[0], req.householdId!)));
  res.json(result);
});

router.post('/', validate(createSchema), async (req: AuthRequest, res) => {
  const budget = await prisma.budget.upsert({
    where: {
      categoryId_month_year_householdId: {
        categoryId: req.body.categoryId,
        month: req.body.month,
        year: req.body.year,
        householdId: req.householdId!,
      },
    },
    create: { ...req.body, householdId: req.householdId! },
    update: { amount: req.body.amount },
    include: { category: true },
  });
  const result = await withSpent(budget as Parameters<typeof withSpent>[0], req.householdId!);
  res.status(201).json(result);
});

router.put('/:id', validate(updateSchema), async (req: AuthRequest, res) => {
  const existing = await prisma.budget.findFirst({
    where: { id: req.params.id, householdId: req.householdId },
  });
  if (!existing) return res.status(404).json({ message: 'Budget not found' });

  const budget = await prisma.budget.update({
    where: { id: req.params.id },
    data: { amount: req.body.amount },
    include: { category: true },
  });
  const result = await withSpent(budget as Parameters<typeof withSpent>[0], req.householdId!);
  res.json(result);
});

router.delete('/:id', async (req: AuthRequest, res) => {
  const existing = await prisma.budget.findFirst({
    where: { id: req.params.id, householdId: req.householdId },
  });
  if (!existing) return res.status(404).json({ message: 'Budget not found' });
  await prisma.budget.delete({ where: { id: req.params.id } });
  res.status(204).send();
});

export default router;
