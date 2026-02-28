import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const DEFAULT_CATEGORIES = [
  { name: 'Salary', icon: '💼', color: '#22c55e', type: 'INCOME' },
  { name: 'Freelance', icon: '💻', color: '#16a34a', type: 'INCOME' },
  { name: 'Benefits', icon: '🏛️', color: '#15803d', type: 'INCOME' },
  { name: 'Other Income', icon: '💰', color: '#4ade80', type: 'INCOME' },
  { name: 'Rent / Mortgage', icon: '🏠', color: '#3b82f6', type: 'EXPENSE' },
  { name: 'Groceries', icon: '🛒', color: '#f97316', type: 'EXPENSE' },
  { name: 'Eating Out', icon: '🍽️', color: '#fb923c', type: 'EXPENSE' },
  { name: 'Transport', icon: '🚆', color: '#8b5cf6', type: 'EXPENSE' },
  { name: 'Utilities', icon: '⚡', color: '#eab308', type: 'EXPENSE' },
  { name: 'Subscriptions', icon: '📱', color: '#ec4899', type: 'EXPENSE' },
  { name: 'Shopping', icon: '🛍️', color: '#f43f5e', type: 'EXPENSE' },
  { name: 'Health', icon: '❤️', color: '#ef4444', type: 'EXPENSE' },
  { name: 'Entertainment', icon: '🎬', color: '#a855f7', type: 'EXPENSE' },
  { name: 'Holidays', icon: '✈️', color: '#06b6d4', type: 'EXPENSE' },
  { name: 'Personal Care', icon: '💇', color: '#f472b6', type: 'EXPENSE' },
  { name: 'Savings Transfer', icon: '🏦', color: '#64748b', type: 'EXPENSE', isSavings: true },
];

const DEFAULT_ACCOUNTS = [
  { name: 'My Personal',     type: 'PERSONAL', color: '#6366f1' },
  { name: "Wife's Personal", type: 'PERSONAL', color: '#ec4899' },
  { name: 'Joint',           type: 'JOINT',    color: '#22c55e' },
];

router.post('/register', validate(registerSchema), async (req, res) => {
  try {
    const { email, password, name } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ message: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({ data: { email, name, passwordHash } });

    const household = await prisma.household.create({
      data: {
        name: `${name}'s House`,
        userId: user.id,
        categories: {
          create: DEFAULT_CATEGORIES,
        },
      },
    });

    await prisma.account.createMany({
      data: DEFAULT_ACCOUNTS.map(a => ({ ...a, householdId: household.id })),
    });

    const token = jwt.sign({ userId: user.id, householdId: household.id }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN,
    });

    res.status(201).json({
      token,
      user: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Registration failed' });
  }
});

router.post('/login', validate(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email }, include: { households: true } });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ message: 'Invalid credentials' });

    const household = user.households[0];
    const token = jwt.sign({ userId: user.id, householdId: household.id }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN,
    });

    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Login failed' });
  }
});

export default router;
