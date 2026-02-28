import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

const createSchema = z.object({
  name: z.string().min(1).max(50),
  type: z.enum(['PERSONAL', 'JOINT']),
  color: z.string().optional().default('#6366f1'),
});

const updateSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z.string().optional(),
});

router.get('/', async (req: AuthRequest, res) => {
  const accounts = await prisma.account.findMany({
    where: { householdId: req.householdId },
    orderBy: { createdAt: 'asc' },
  });
  res.json(accounts);
});

router.post('/', validate(createSchema), async (req: AuthRequest, res) => {
  const existing = await prisma.account.findUnique({
    where: { name_householdId: { name: req.body.name, householdId: req.householdId! } },
  });
  if (existing) return res.status(409).json({ message: 'Account name already exists' });

  const account = await prisma.account.create({
    data: { ...req.body, householdId: req.householdId! },
  });
  res.status(201).json(account);
});

router.put('/:id', validate(updateSchema), async (req: AuthRequest, res) => {
  const existing = await prisma.account.findFirst({
    where: { id: req.params.id, householdId: req.householdId },
  });
  if (!existing) return res.status(404).json({ message: 'Account not found' });

  const account = await prisma.account.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json(account);
});

router.delete('/:id', async (req: AuthRequest, res) => {
  const existing = await prisma.account.findFirst({
    where: { id: req.params.id, householdId: req.householdId },
  });
  if (!existing) return res.status(404).json({ message: 'Account not found' });

  const txCount = await prisma.transaction.count({ where: { accountId: req.params.id } });
  if (txCount > 0) {
    return res.status(400).json({ message: `Cannot delete — ${txCount} transactions use this account. Reassign them first.` });
  }

  await prisma.account.delete({ where: { id: req.params.id } });
  res.status(204).send();
});

export default router;
