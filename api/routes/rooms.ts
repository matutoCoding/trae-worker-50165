import { Router, Response } from 'express';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { bookingService } from '../services/BookingService';
import { BookRequest } from '../../shared/types';

const router = Router();

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const rooms = await bookingService.getRooms();
    res.json({ success: true, data: { rooms } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取研讨间列表失败' });
  }
});

router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const room = await bookingService.getRoomById(id);
    
    if (!room) {
      res.status(404).json({ success: false, error: '研讨间不存在' });
      return;
    }

    res.json({ success: true, data: room });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取研讨间详情失败' });
  }
});

router.get('/:id/schedule', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    const scheduleDate = typeof date === 'string' ? date : new Date().toISOString().slice(0, 10);
    
    const schedule = await bookingService.getRoomSchedule(id, scheduleDate);
    res.json({ success: true, data: schedule });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取排期失败' });
  }
});

router.post('/:id/book', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const body: BookRequest = req.body;
    const userId = req.user!.userId;
    const departmentId = req.user!.departmentId;
    
    const result = await bookingService.createBooking(
      id,
      userId,
      departmentId,
      body.date,
      body.slots
    );
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true, data: result });
  } catch (e) {
    res.status(500).json({ success: false, error: '预约失败' });
  }
});

router.post('/', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const result = await bookingService.createRoom(req.body);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true, data: { id: result.id } });
  } catch (e) {
    res.status(500).json({ success: false, error: '创建研讨间失败' });
  }
});

router.put('/:id', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const result = await bookingService.updateRoom(id, req.body);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: '更新研讨间失败' });
  }
});

router.delete('/:id', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const result = await bookingService.deleteRoom(id);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: '删除研讨间失败' });
  }
});

export default router;
