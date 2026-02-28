import Anthropic from '@anthropic-ai/sdk';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

type RawTransaction = {
  date: string;
  description: string;
  amount: number;
  type: 'INCOME' | 'EXPENSE';
  rawType?: string;
};

// ─── PDF Extraction ───────────────────────────────────────────────────────────

export async function extractTransactionsFromPDF(pdfBuffer: Buffer, householdId: string, accountId?: string) {
  console.log(`[PDF Import] Starting extraction, pdf size: ${pdfBuffer.length} bytes`);
  const categories = await prisma.category.findMany({ where: { householdId } });
  const base64Pdf = pdfBuffer.toString('base64');

  // Use streaming so the connection stays alive during long PDF processing
  console.log('[PDF Import] Streaming extraction from Claude...');
  const extractText = await client.messages.stream({
    model: 'claude-sonnet-4-6',
    max_tokens: 8192,
    system: `You are a UK bank statement data extractor specialising in Starling Bank statements.
Starling Bank statements show transactions with Date, Description/Reference, and amounts in GBP.
Money going OUT (debits/payments) = EXPENSE. Money coming IN (credits/salary/transfers in) = INCOME.
Amounts are always positive numbers in your output.
Return ONLY valid JSON, no markdown, no explanation.`,
    messages: [{
      role: 'user',
      content: [
        {
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: base64Pdf },
        } as unknown as Anthropic.TextBlockParam,
        {
          type: 'text',
          text: `Extract ALL transactions from this Starling Bank statement.
Return a JSON array where each item has:
- "date": ISO date string "YYYY-MM-DD"
- "description": merchant/payee name, clean and readable (remove excess caps, location codes)
- "amount": positive number (GBP, no currency symbol)
- "type": "INCOME" for money received, "EXPENSE" for money spent/paid out
- "rawType": the Starling transaction type (FASTER PAYMENT, DIRECT DEBIT, CARD PAYMENT, etc.)

Example: [{"date":"2026-01-15","description":"Tesco Superstore","amount":42.50,"type":"EXPENSE","rawType":"CARD PAYMENT"}]

Return ONLY the JSON array, nothing else.`,
        },
      ],
    }],
  }).finalText();

  let transactions: RawTransaction[] = [];
  try {
    console.log('[PDF Import] Extraction response:', extractText.substring(0, 300));
    const jsonMatch = extractText.match(/\[[\s\S]*\]/);
    if (jsonMatch) transactions = JSON.parse(jsonMatch[0]);
    console.log(`[PDF Import] Extracted ${transactions.length} transactions`);
  } catch (e) {
    console.error('[PDF Import] Extraction parse error:', e);
  }

  return categoriseTransactions(transactions, categories);
}

// ─── CSV Parsing ──────────────────────────────────────────────────────────────

// Starling Bank CSV columns (as exported from the app):
// Date, Counter Party, Reference, Type, Amount (GBP), Balance (GBP)
export function parseStarlingCSV(csvText: string): RawTransaction[] {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) return [];

  // Find the header row and column indices
  const header = lines[0].split(',').map(h => h.replace(/"/g, '').trim().toLowerCase());
  console.log('[CSV Import] Headers:', header);

  const dateIdx = header.findIndex(h => h === 'date');
  const counterPartyIdx = header.findIndex(h => h.includes('counter party') || h === 'counterparty' || h.includes('payee'));
  const referenceIdx = header.findIndex(h => h === 'reference' || h === 'ref');
  const typeIdx = header.findIndex(h => h === 'type' || h.includes('transaction type'));
  const amountIdx = header.findIndex(h => h.includes('amount'));

  if (dateIdx === -1 || amountIdx === -1) {
    console.warn('[CSV Import] Could not find required columns. Headers:', header);
    return [];
  }

  const transactions: RawTransaction[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Parse CSV line, handling quoted fields
    const cols = parseCSVLine(line);

    const dateRaw = cols[dateIdx]?.trim();
    const counterParty = counterPartyIdx >= 0 ? cols[counterPartyIdx]?.trim() : '';
    const reference = referenceIdx >= 0 ? cols[referenceIdx]?.trim() : '';
    const rawType = typeIdx >= 0 ? cols[typeIdx]?.trim() : '';
    const amountRaw = cols[amountIdx]?.trim();

    if (!dateRaw || !amountRaw) continue;

    const amount = parseFloat(amountRaw.replace(/[£,]/g, ''));
    if (isNaN(amount) || amount === 0) continue;

    // Build a clean description from counter party + reference
    const description = counterParty
      ? (reference && reference !== counterParty ? `${counterParty} - ${reference}` : counterParty)
      : (reference || 'Unknown');

    // Parse date: Starling uses DD/MM/YYYY
    const date = parseDateStr(dateRaw);
    if (!date) continue;

    transactions.push({
      date,
      description: cleanDescription(description),
      amount: Math.abs(amount),
      type: amount > 0 ? 'INCOME' : 'EXPENSE',
      rawType,
    });
  }

  console.log(`[CSV Import] Parsed ${transactions.length} transactions`);
  return transactions;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function parseDateStr(raw: string): string | null {
  // DD/MM/YYYY → YYYY-MM-DD
  const dmyMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  // Already YYYY-MM-DD
  const isoMatch = raw.match(/^\d{4}-\d{2}-\d{2}$/);
  if (isoMatch) return raw;
  return null;
}

function cleanDescription(desc: string): string {
  return desc
    .replace(/\s+/g, ' ')
    .replace(/^["']|["']$/g, '')
    .trim();
}

// ─── Shared: Categorise transactions with Claude ──────────────────────────────

const BATCH_SIZE = 50;

export async function categoriseTransactions(
  transactions: RawTransaction[],
  categories: { id: string; name: string; type: string }[],
) {
  if (transactions.length === 0) return [];

  const categoryList = categories.map(c => `${c.id} | ${c.name} | ${c.type}`).join('\n');
  const allCategorizations: Array<{ index: number; categoryId: string; categoryName: string }> = [];

  // Process in batches to stay within max_tokens limits
  const batches = Math.ceil(transactions.length / BATCH_SIZE);
  console.log(`[Import] Categorising ${transactions.length} transactions in ${batches} batch(es)...`);

  for (let b = 0; b < batches; b++) {
    const start = b * BATCH_SIZE;
    const batch = transactions.slice(start, start + BATCH_SIZE);

    const text = await client.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: `You are a UK personal finance categoriser. Map transactions to the closest category.
Common UK patterns: DIRECT DEBIT for utilities/subscriptions, FASTER PAYMENT for transfers, CARD PAYMENT for shops.
Return ONLY valid JSON array, no markdown.`,
      messages: [{
        role: 'user',
        content: `Available categories:\n${categoryList}\n\nTransactions to categorise:\n${batch.map((t, i) => `${start + i}: ${t.description} | £${t.amount} | ${t.type} | ${t.rawType ?? ''}`).join('\n')}\n\nReturn JSON array: [{"index": 0, "categoryId": "...", "categoryName": "..."}]\nMatch every transaction. Return ONLY the JSON array.`,
      }],
    }).finalText();

    try {
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        allCategorizations.push(...parsed);
        console.log(`[Import] Batch ${b + 1}/${batches}: categorised ${parsed.length} transactions`);
      }
    } catch (e) {
      console.error(`[Import] Batch ${b + 1} parse error:`, e);
    }
  }

  return transactions.map((t, i) => {
    const cat = allCategorizations.find(c => c.index === i);
    return {
      date: t.date,
      description: t.description,
      amount: t.amount,
      type: t.type,
      suggestedCategoryId: cat?.categoryId,
      suggestedCategoryName: cat?.categoryName,
    };
  });
}
