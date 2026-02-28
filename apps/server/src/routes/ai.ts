import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import * as aiService from '../services/ai.service.js';

const router = Router();
router.use(authenticate);

router.post('/summary', async (req: AuthRequest, res) => {
  const { month = new Date().getMonth() + 1, year = new Date().getFullYear() } = req.body;
  const summary = await aiService.generateMonthlySummary(req.householdId!, month, year);
  res.json({ summary, month, year });
});

router.post('/insights', async (req: AuthRequest, res) => {
  const { month = new Date().getMonth() + 1, year = new Date().getFullYear() } = req.body;
  const insights = await aiService.generateInsights(req.householdId!, month, year);
  res.json({ insights });
});

router.post('/recommendations', async (req: AuthRequest, res) => {
  const recommendations = await aiService.generateRecommendations(req.householdId!);
  res.json(recommendations);
});

router.post('/chat', async (req: AuthRequest, res) => {
  const { message, history = [], accountId } = req.body;
  if (!message) return res.status(400).json({ message: 'Message required' });
  const reply = await aiService.chat(req.householdId!, message, history, accountId);
  res.json({ message: reply });
});

export default router;
