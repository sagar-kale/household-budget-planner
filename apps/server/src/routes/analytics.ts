import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { getMonthlySummary, getTrends, getAnnualSummary } from '../services/analytics.service.js';

const router = Router();
router.use(authenticate);

router.get('/summary', async (req: AuthRequest, res) => {
  const month = parseInt((req.query.month as string) || String(new Date().getMonth() + 1));
  const year = parseInt((req.query.year as string) || String(new Date().getFullYear()));
  const accountId = req.query.accountId as string | undefined;
  const summary = await getMonthlySummary(req.householdId!, month, year, accountId);
  res.json(summary);
});

router.get('/trends', async (req: AuthRequest, res) => {
  const accountId = req.query.accountId as string | undefined;
  const months = Math.min(24, Math.max(1, parseInt((req.query.months as string) || '6', 10) || 6));
  const trends = await getTrends(req.householdId!, months, accountId);
  res.json(trends);
});

router.get('/annual', async (req: AuthRequest, res) => {
  const year = parseInt((req.query.year as string) || String(new Date().getFullYear()));
  const accountId = req.query.accountId as string | undefined;
  const summary = await getAnnualSummary(req.householdId!, year, accountId);
  res.json(summary);
});

export default router;
