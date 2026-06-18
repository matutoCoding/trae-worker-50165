import { Router, Response } from 'express';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { quotaService } from '../services/QuotaService';

const router = Router();

router.get('/:departmentId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId } = req.params;
    const { period } = req.query;
    
    if (req.user!.role === 'department_admin' && req.user!.departmentId !== departmentId) {
      res.status(403).json({ success: false, error: '只能查看本院系额度' });
      return;
    }
    
    const quota = await quotaService.getQuotaPool(departmentId, period as string);
    
    if (!quota) {
      res.status(404).json({ success: false, error: '额度池不存在' });
      return;
    }

    res.json({ success: true, data: quota });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取额度失败' });
  }
});

router.get('/', authMiddleware, requireRole('system_admin', 'department_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { period } = req.query;
    const quotas = await quotaService.getAllQuotaPools(period as string);
    
    if (req.user!.role === 'department_admin') {
      const filtered = quotas.filter(q => q.departmentId === req.user!.departmentId);
      res.json({ success: true, data: { quotas: filtered } });
      return;
    }

    res.json({ success: true, data: { quotas } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取额度列表失败' });
  }
});

router.post('/:departmentId/allocate', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId } = req.params;
    const { amount, period } = req.body;
    
    const result = await quotaService.allocateQuota(departmentId, amount, period);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: '分配额度失败' });
  }
});

router.get('/:departmentId/statistics', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId } = req.params;
    const { period } = req.query;
    
    if (req.user!.role === 'department_admin' && req.user!.departmentId !== departmentId) {
      res.status(403).json({ success: false, error: '只能查看本院系统计' });
      return;
    }
    
    const stats = await quotaService.getDepartmentStatistics(departmentId, period as string);
    res.json({ success: true, data: stats });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取统计数据失败' });
  }
});

router.get('/:departmentId/history', authMiddleware, requireRole('system_admin', 'department_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId } = req.params;
    
    if (req.user!.role === 'department_admin' && req.user!.departmentId !== departmentId) {
      res.status(403).json({ success: false, error: '只能查看本院系历史' });
      return;
    }
    
    const history = await quotaService.getQuotaHistory(departmentId);
    res.json({ success: true, data: { history } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取额度历史失败' });
  }
});

router.post('/:departmentId/adjust', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId } = req.params;
    const { amount, reason } = req.body;
    const operatorId = req.user!.userId;
    const operatorName = '';
    
    const result = await quotaService.adjustQuota(departmentId, amount, reason, operatorId, operatorName);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: '调整额度失败' });
  }
});

export default router;
