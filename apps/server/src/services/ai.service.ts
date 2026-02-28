import Anthropic from '@anthropic-ai/sdk';
import { env } from '../config/env.js';
import { getMonthlySummary } from './analytics.service.js';
import { prisma } from '../db/prisma.js';

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

export async function generateMonthlySummary(householdId: string, month: number, year: number): Promise<string> {
  const summary = await getMonthlySummary(householdId, month, year);
  const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: 'You are a friendly personal financial advisor. Write clear, actionable monthly budget summaries in 3 short paragraphs. Be encouraging but honest about areas for improvement.',
    messages: [{
      role: 'user',
      content: `Generate a monthly financial summary for ${monthName} ${year}.
Income: $${summary.totalIncome.toFixed(2)}
Expenses: $${summary.totalExpenses.toFixed(2)}
Net Savings: $${summary.netSavings.toFixed(2)} (${summary.savingsRate.toFixed(1)}% savings rate)

Category breakdown:
${summary.byCategory.map(c => `- ${c.categoryName}: $${c.total.toFixed(2)}${c.budgeted ? ` (budget: $${c.budgeted})` : ''}`).join('\n')}`,
    }],
  });

  return (response.content[0] as { type: string; text: string }).text;
}

export async function generateInsights(householdId: string, month: number, year: number) {
  const summary = await getMonthlySummary(householdId, month, year);

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: 'You are a financial analyst. Return a JSON array of spending insights. Each insight: { type: "warning"|"info"|"success", title: string, description: string }. Return ONLY valid JSON array, no markdown.',
    messages: [{
      role: 'user',
      content: `Analyze spending for month ${month}/${year}:
Savings rate: ${summary.savingsRate.toFixed(1)}%
Total income: $${summary.totalIncome}
Total expenses: $${summary.totalExpenses}
Categories: ${JSON.stringify(summary.byCategory.map(c => ({ name: c.categoryName, spent: c.total, budgeted: c.budgeted })))}

Flag: >20% over budget, unusual amounts, savings rate < 10%, positive achievements.`,
    }],
  });

  try {
    return JSON.parse((response.content[0] as { type: string; text: string }).text);
  } catch {
    return [];
  }
}

export async function generateRecommendations(householdId: string) {
  const now = new Date();
  const trends = [];
  for (let i = 2; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const s = await getMonthlySummary(householdId, d.getMonth() + 1, d.getFullYear());
    trends.push(s);
  }

  const avgIncome = trends.reduce((s, t) => s + t.totalIncome, 0) / trends.length;
  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: 'You are a budget coach. Return JSON: { summary: string, recommendations: [{ category: string, current: number, recommended: number, reason: string }] }. ONLY valid JSON.',
    messages: [{
      role: 'user',
      content: `Average monthly income: $${avgIncome.toFixed(2)}. Last 3 months spending: ${JSON.stringify(trends.map(t => t.byCategory))}. Apply 50/30/20 rule. Suggest budget improvements.`,
    }],
  });

  try {
    return JSON.parse((response.content[0] as { type: string; text: string }).text);
  } catch {
    return { summary: 'Unable to generate recommendations', recommendations: [] };
  }
}

export async function chat(householdId: string, message: string, history: Array<{ role: 'user' | 'assistant'; content: string }>, accountId?: string) {
  // ── Build rich context from actual DB data ────────────────────────────────

  // Accounts
  const accounts = await prisma.account.findMany({ where: { householdId } });
  const activeAccount = accountId ? accounts.find(a => a.id === accountId) : null;

  // Most recent transaction date — find which months actually have data
  const latestTx = await prisma.transaction.findFirst({
    where: { householdId, ...(accountId && { accountId }) },
    orderBy: { date: 'desc' },
  });

  const refDate = latestTx ? new Date(latestTx.date) : new Date();
  const refMonth = refDate.getMonth() + 1;
  const refYear = refDate.getFullYear();

  // Last 6 months of summaries (from most recent data, not today)
  const monthlySummaries = [];
  for (let i = 0; i < 6; i++) {
    let m = refMonth - i;
    let y = refYear;
    if (m <= 0) { m += 12; y -= 1; }
    const s = await getMonthlySummary(householdId, m, y, accountId);
    if (s.totalIncome > 0 || s.totalExpenses > 0) monthlySummaries.push(s);
  }

  // Budget limits
  const budgets = await prisma.budget.findMany({
    where: { householdId, month: refMonth, year: refYear },
    include: { category: true },
  });

  // 50 most recent transactions with category + account
  const recentTx = await prisma.transaction.findMany({
    where: { householdId, ...(accountId && { accountId }) },
    include: { category: true, account: true },
    orderBy: { date: 'desc' },
    take: 50,
  });

  // ── Format context ────────────────────────────────────────────────────────

  const accountsCtx = accounts.map(a => `${a.name} (${a.type})`).join(', ');

  const summariesCtx = monthlySummaries.map(s => {
    const cats = s.byCategory.map(c => `  ${c.categoryName}: £${c.total.toFixed(2)}`).join('\n');
    return `${s.year}-${String(s.month).padStart(2,'0')}: Income £${s.totalIncome.toFixed(2)}, Expenses £${s.totalExpenses.toFixed(2)}, Saved £${s.netSavings.toFixed(2)} (${s.savingsRate.toFixed(1)}%)\n${cats}`;
  }).join('\n\n');

  const budgetsCtx = budgets.length > 0
    ? budgets.map(b => `${b.category.name}: limit £${b.amount}`).join(', ')
    : 'No budget limits set';

  const txCtx = recentTx.map(t =>
    `${new Date(t.date).toISOString().slice(0, 10)} | ${t.type} | ${t.category.name} | £${t.amount.toFixed(2)} | ${t.description}${t.account ? ` | ${t.account.name}` : ''}`
  ).join('\n');

  const scopeLabel = activeAccount ? `the "${activeAccount.name}" account` : 'all accounts';
  const systemPrompt = `You are a personal budget assistant for this specific UK household. Your ONLY job is to help the user understand and manage their own finances based on the data below.
Data scope: ${scopeLabel}.

Rules:
- ONLY answer questions about the user's actual spending, income, budgets, accounts, and transactions shown in the data.
- If asked something unrelated to their personal finances (e.g. general knowledge, news, coding, etc.), politely decline and redirect to their budget data.
- Always use £ (GBP). Be specific — reference actual amounts, categories, and dates from the data.
- Keep answers concise and actionable. If you spot a pattern or concern in their data, mention it.

=== HOUSEHOLD FINANCIAL DATA ===

Accounts: ${accountsCtx}

Budget limits (most recent month): ${budgetsCtx}

Last 6 months summaries (most recent first):
${summariesCtx}

Last 50 transactions:
${txCtx}
=== END OF DATA ===`;

  const response = await client.messages.stream({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: systemPrompt,
    messages: [
      ...history.slice(-10), // last 10 messages to keep context window manageable
      { role: 'user', content: message },
    ],
  }).finalText();

  return response;
}
