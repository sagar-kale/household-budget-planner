import { prisma } from '../db/prisma.js';

export async function getMonthlySummary(householdId: string, month: number, year: number, accountId?: string) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);

  const transactions = await prisma.transaction.findMany({
    where: {
      householdId,
      ...(accountId && { accountId }),
      date: { gte: start, lte: end },
    },
    include: { category: true },
  });

  const totalIncome = transactions.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0);
  const savingsTransfers = transactions.filter(t => t.type === 'EXPENSE' && t.category.isSavings).reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter(t => t.type === 'EXPENSE' && !t.category.isSavings).reduce((s, t) => s + t.amount, 0);
  const netSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

  const categoryMap = new Map<string, { name: string; color: string; icon: string; total: number }>();
  for (const t of transactions.filter(t => t.type === 'EXPENSE' && !t.category.isSavings)) {
    const existing = categoryMap.get(t.categoryId);
    if (existing) {
      existing.total += t.amount;
    } else {
      categoryMap.set(t.categoryId, {
        name: t.category.name,
        color: t.category.color,
        icon: t.category.icon,
        total: t.amount,
      });
    }
  }

  const budgets = await prisma.budget.findMany({
    where: { householdId, month, year },
  });
  const budgetMap = new Map(budgets.map(b => [b.categoryId, b.amount]));

  const byCategory = Array.from(categoryMap.entries()).map(([id, val]) => ({
    categoryId: id,
    categoryName: val.name,
    categoryColor: val.color,
    categoryIcon: val.icon,
    total: val.total,
    budgeted: budgetMap.get(id),
    percentOfBudget: budgetMap.get(id) ? (val.total / budgetMap.get(id)!) * 100 : undefined,
  }));

  return { month, year, totalIncome, totalExpenses, savingsTransfers, netSavings, savingsRate, byCategory };
}

export async function getAnnualSummary(householdId: string, year: number, accountId?: string) {
  const results = await Promise.all(
    Array.from({ length: 12 }, (_, i) => getMonthlySummary(householdId, i + 1, year, accountId))
  );
  const totalIncome = results.reduce((s, r) => s + r.totalIncome, 0);
  const totalExpenses = results.reduce((s, r) => s + r.totalExpenses, 0);
  const netSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

  // Merge byCategory across all months
  const catMap = new Map<string, { categoryName: string; categoryColor: string; categoryIcon?: string; total: number }>();
  for (const r of results) {
    for (const c of r.byCategory) {
      const ex = catMap.get(c.categoryId);
      if (ex) ex.total += c.total;
      else catMap.set(c.categoryId, { categoryName: c.categoryName, categoryColor: c.categoryColor, categoryIcon: c.categoryIcon, total: c.total });
    }
  }
  const byCategory = Array.from(catMap.entries()).map(([id, v]) => ({ categoryId: id, ...v, budgeted: undefined, percentOfBudget: undefined }));

  const monthly = results.map(r => ({
    month: r.month,
    year: r.year,
    income: r.totalIncome,
    expenses: r.totalExpenses,
    savings: r.netSavings,
  }));

  return { year, totalIncome, totalExpenses, netSavings, savingsRate, byCategory, monthly };
}

export async function getTrends(householdId: string, months = 6, accountId?: string) {
  const trends = [];
  const now = new Date();

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    const summary = await getMonthlySummary(householdId, m, y, accountId);
    trends.push({ month: m, year: y, income: summary.totalIncome, expenses: summary.totalExpenses, savings: summary.netSavings });
  }

  return trends;
}
