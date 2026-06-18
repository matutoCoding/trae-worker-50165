import { Router, Response } from 'express';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { equipmentService } from '../services/EquipmentService';

const router = Router();

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const equipment = await equipmentService.getAllEquipment();
    res.json({ success: true, data: { equipment } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取设备列表失败' });
  }
});

router.get('/records', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    let userId: string | undefined;
    
    if (req.user!.role === 'reader') {
      userId = req.user!.userId;
    }
    
    const records = await equipmentService.getBorrowRecords(userId);
    res.json({ success: true, data: { records } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取借用记录失败' });
  }
});

router.get('/borrows', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    let userId: string | undefined;
    
    if (req.user!.role === 'reader') {
      userId = req.user!.userId;
    }
    
    const borrows = await equipmentService.getEquipmentBorrows(userId);
    res.json({ success: true, data: { borrows } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取借用列表失败' });
  }
});

router.post('/:id/borrow', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { bookingId, quantity, expectedReturnDate } = req.body;
    const userId = req.user!.userId;
    
    const result = await equipmentService.borrowEquipment(
      id,
      userId,
      bookingId,
      quantity,
      expectedReturnDate
    );
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true, data: { borrowRecordId: result.borrowRecordId } });
  } catch (e) {
    res.status(500).json({ success: false, error: '借用设备失败' });
  }
});

router.post('/:id/return', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { borrowRecordId, quantity, condition } = req.body;
    
    const result = await equipmentService.returnEquipment(
      borrowRecordId,
      quantity,
      condition
    );
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: '归还设备失败' });
  }
});

router.post('/', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const result = await equipmentService.createEquipment(req.body);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true, data: { id: result.id } });
  } catch (e) {
    res.status(500).json({ success: false, error: '创建设备失败' });
  }
});

router.put('/:id', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const result = await equipmentService.updateEquipment(id, req.body);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: '更新设备失败' });
  }
});

router.delete('/:id', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const result = await equipmentService.deleteEquipment(id);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: '删除设备失败' });
  }
});

export default router;
