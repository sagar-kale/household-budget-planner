import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res) => {
  const categories = await prisma.category.findMany({
    where: { householdId: req.householdId },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });
  res.json(categories);
});

export default router;
