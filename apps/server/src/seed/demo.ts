import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding demo data for February 2026...');

  // Clean up existing demo user
  await prisma.user.deleteMany({ where: { email: 'demo@budget.local' } });

  const passwordHash = await bcrypt.hash('demo1234', 12);
  const user = await prisma.user.create({
    data: { email: 'demo@budget.local', name: 'Ocean', passwordHash },
  });

  const household = await prisma.household.create({
    data: { name: "Ocean's House", userId: user.id },
  });

  await prisma.category.createMany({
    data: [
      { name: 'Salary', icon: '💼', color: '#22c55e', type: 'INCOME', householdId: household.id },
      { name: 'Freelance', icon: '💻', color: '#16a34a', type: 'INCOME', householdId: household.id },
      { name: 'Housing', icon: '🏠', color: '#3b82f6', type: 'EXPENSE', householdId: household.id },
      { name: 'Food & Groceries', icon: '🛒', color: '#f97316', type: 'EXPENSE', householdId: household.id },
      { name: 'Transport', icon: '🚗', color: '#8b5cf6', type: 'EXPENSE', householdId: household.id },
      { name: 'Utilities', icon: '⚡', color: '#eab308', type: 'EXPENSE', householdId: household.id },
      { name: 'Entertainment', icon: '🎬', color: '#ec4899', type: 'EXPENSE', householdId: household.id },
      { name: 'Shopping', icon: '🛍️', color: '#f43f5e', type: 'EXPENSE', householdId: household.id },
      { name: 'Health', icon: '❤️', color: '#ef4444', type: 'EXPENSE', householdId: household.id },
      { name: 'Savings', icon: '🏦', color: '#06b6d4', type: 'EXPENSE', householdId: household.id },
    ],
  });

  const categories = await prisma.category.findMany({ where: { householdId: household.id } });

  const cat = (name: string) => categories.find(c => c.name === name)!;

  // Transactions
  const transactions = [
    { amount: 5200, description: 'Monthly Salary', date: new Date('2026-02-01'), type: 'INCOME', categoryId: cat('Salary').id },
    { amount: 800, description: 'Freelance Project', date: new Date('2026-02-15'), type: 'INCOME', categoryId: cat('Freelance').id },
    { amount: 1800, description: 'Rent', date: new Date('2026-02-01'), type: 'EXPENSE', categoryId: cat('Housing').id },
    { amount: 60, description: 'Internet Bill', date: new Date('2026-02-03'), type: 'EXPENSE', categoryId: cat('Housing').id },
    { amount: 340, description: 'Weekly Groceries', date: new Date('2026-02-07'), type: 'EXPENSE', categoryId: cat('Food & Groceries').id },
    { amount: 180, description: 'Restaurant Dinners', date: new Date('2026-02-14'), type: 'EXPENSE', categoryId: cat('Food & Groceries').id },
    { amount: 65, description: 'Coffee Shops', date: new Date('2026-02-20'), type: 'EXPENSE', categoryId: cat('Food & Groceries').id },
    { amount: 85, description: 'Gas', date: new Date('2026-02-05'), type: 'EXPENSE', categoryId: cat('Transport').id },
    { amount: 45, description: 'Uber Rides', date: new Date('2026-02-18'), type: 'EXPENSE', categoryId: cat('Transport').id },
    { amount: 120, description: 'Car Insurance', date: new Date('2026-02-01'), type: 'EXPENSE', categoryId: cat('Transport').id },
    { amount: 90, description: 'Electric Bill', date: new Date('2026-02-08'), type: 'EXPENSE', categoryId: cat('Utilities').id },
    { amount: 35, description: 'Water Bill', date: new Date('2026-02-08'), type: 'EXPENSE', categoryId: cat('Utilities').id },
    { amount: 40, description: 'Gas Bill', date: new Date('2026-02-08'), type: 'EXPENSE', categoryId: cat('Utilities').id },
    { amount: 18, description: 'Netflix', date: new Date('2026-02-02'), type: 'EXPENSE', categoryId: cat('Entertainment').id },
    { amount: 10, description: 'Spotify', date: new Date('2026-02-02'), type: 'EXPENSE', categoryId: cat('Entertainment').id },
    { amount: 35, description: 'Cinema Tickets', date: new Date('2026-02-22'), type: 'EXPENSE', categoryId: cat('Entertainment').id },
    { amount: 145, description: 'New Clothes', date: new Date('2026-02-12'), type: 'EXPENSE', categoryId: cat('Shopping').id },
    { amount: 89, description: 'Amazon Purchases', date: new Date('2026-02-17'), type: 'EXPENSE', categoryId: cat('Shopping').id },
    { amount: 50, description: 'Gym Membership', date: new Date('2026-02-01'), type: 'EXPENSE', categoryId: cat('Health').id },
    { amount: 32, description: 'Pharmacy', date: new Date('2026-02-25'), type: 'EXPENSE', categoryId: cat('Health').id },
  ];

  for (const t of transactions) {
    await prisma.transaction.create({
      data: { ...t, tags: '[]', householdId: household.id },
    });
  }

  // Budgets
  const budgets = [
    { amount: 2000, categoryId: cat('Housing').id, month: 2, year: 2026 },
    { amount: 600, categoryId: cat('Food & Groceries').id, month: 2, year: 2026 },
    { amount: 300, categoryId: cat('Transport').id, month: 2, year: 2026 },
    { amount: 200, categoryId: cat('Utilities').id, month: 2, year: 2026 },
    { amount: 100, categoryId: cat('Entertainment').id, month: 2, year: 2026 },
    { amount: 200, categoryId: cat('Shopping').id, month: 2, year: 2026 },
    { amount: 100, categoryId: cat('Health').id, month: 2, year: 2026 },
  ];

  for (const b of budgets) {
    await prisma.budget.create({ data: { ...b, householdId: household.id } });
  }

  console.log('Demo data seeded successfully!');
  console.log('Login: demo@budget.local / demo1234');
}

main().catch(console.error).finally(() => prisma.$disconnect());
