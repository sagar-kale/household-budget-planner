import { Router } from 'express';
import { randomUUID } from 'crypto';
import { prisma } from '../db/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { extractTransactionsFromPDF, parseStarlingCSV, categoriseTransactions } from '../services/pdf-import.service.js';
import type { ExtractedTransaction } from '@budget-planner/shared';

const router = Router();
router.use(authenticate);

// ─── In-memory staging store ──────────────────────────────────────────────────
// Holds extracted transactions between "upload" and "confirm" steps.
// Auto-expires after 30 minutes so memory doesn't leak.

interface StagedImport {
  householdId: string;
  filename: string;
  transactions: ExtractedTransaction[];
  expiresAt: number;
}

const stagingStore = new Map<string, StagedImport>();

function cleanExpiredSessions() {
  const now = Date.now();
  for (const [id, session] of stagingStore) {
    if (session.expiresAt < now) stagingStore.delete(id);
  }
}

// ─── Upload & extract ─────────────────────────────────────────────────────────

router.post('/statement', upload.any(), async (req: AuthRequest, res) => {
  const files = req.files as Express.Multer.File[] | undefined;
  const file = files?.[0];
  console.log('[Import] Received:', file?.originalname, file?.size, 'bytes');
  if (!file) return res.status(400).json({ message: 'File required' });

  const accountId = req.body?.accountId as string | undefined;
  const filename = file.originalname;
  const isCSV = filename.toLowerCase().endsWith('.csv') || file.mimetype === 'text/csv';

  try {
    let transactions: ExtractedTransaction[];

    if (isCSV) {
      const csvText = file.buffer.toString('utf-8');
      const categories = await prisma.category.findMany({ where: { householdId: req.householdId! } });
      const rawTransactions = parseStarlingCSV(csvText);
      transactions = await categoriseTransactions(rawTransactions, categories);
    } else {
      transactions = await extractTransactionsFromPDF(file.buffer, req.householdId!, accountId);
    }

    // Stage the result — client sends back only a sessionId to confirm
    cleanExpiredSessions();
    const sessionId = randomUUID();
    stagingStore.set(sessionId, {
      householdId: req.householdId!,
      filename,
      transactions,
      expiresAt: Date.now() + 30 * 60 * 1000, // 30 min
    });

    await prisma.importLog.create({
      data: {
        filename,
        transactionCount: transactions.length,
        status: 'success',
        accountId: accountId || null,
        householdId: req.householdId!,
      },
    });

    res.json({ sessionId, transactions, filename, count: transactions.length });
  } catch (err) {
    console.error('[Import] Error:', err);
    await prisma.importLog.create({
      data: {
        filename,
        transactionCount: 0,
        status: 'failed',
        householdId: req.householdId!,
      },
    });
    res.status(500).json({ message: 'File processing failed' });
  }
});

// ─── Confirm import ───────────────────────────────────────────────────────────
// Client sends only { sessionId, accountId? } — no transaction payload.
// Server bulk-inserts from the staging store.

router.post('/confirm', async (req: AuthRequest, res) => {
  const { sessionId, accountId } = req.body as { sessionId: string; accountId?: string };

  if (!sessionId) return res.status(400).json({ message: 'sessionId required' });

  const session = stagingStore.get(sessionId);
  if (!session) return res.status(404).json({ message: 'Import session not found or expired' });
  if (session.householdId !== req.householdId) return res.status(403).json({ message: 'Forbidden' });

  const toInsert = session.transactions.filter(t => t.suggestedCategoryId);

  // Batch insert — single DB write regardless of transaction count
  const result = await prisma.transaction.createMany({
    data: toInsert.map(t => ({
      amount: t.amount,
      description: t.description,
      date: new Date(t.date),
      type: t.type,
      categoryId: t.suggestedCategoryId!,
      accountId: t.accountId ?? accountId ?? null,
      tags: '[]',
      householdId: req.householdId!,
    })),
  });

  stagingStore.delete(sessionId);

  res.json({ count: result.count });
});

export default router;
