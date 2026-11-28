import { Router, type Request, type Response } from 'express';
import { modelRouter } from './modelRouter';

export function createModelRoutes(): Router {
  const router = Router();

  router.get('/state', (_req: Request, res: Response) => {
    res.json(modelRouter.getPublicState());
  });

  router.put('/config', (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const updated = modelRouter.updateConfig({
        slots: body.slots,
        routingMode: body.routingMode,
        manualSlotId: body.manualSlotId,
        spendingLimits: body.spendingLimits,
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid model router configuration.',
      });
    }
  });

  router.post('/test', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      if (body.allConfigured) {
        const results = await modelRouter.testAllConfigured();
        res.json({
          results,
          state: modelRouter.getPublicState(),
        });
        return;
      }

      const slotId = typeof body.slotId === 'string' ? body.slotId.trim() : '';
      if (!slotId) {
        res.status(400).json({ error: 'slotId or allConfigured=true is required.' });
        return;
      }
      const single = await modelRouter.testSlot(slotId);
      res.json({
        results: [single],
        state: modelRouter.getPublicState(),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Model connection test failed.',
      });
    }
  });

  router.post('/reset-usage', (_req: Request, res: Response) => {
    res.json(modelRouter.resetUsage());
  });

  return router;
}
