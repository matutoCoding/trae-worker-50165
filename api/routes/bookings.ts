import { Router, Response } from 'express';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { bookingService } from '../services/BookingService';

const router = Router();

router.get('/my', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const bookings = await bookingService.getUserBookings(userId);
    res.json({ success: true, data: { bookings } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取预约记录失败' });
  }
});

router.get('/', authMiddleware, requireRole('system_admin', 'department_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId, date, status } = req.query;
    const filters: any = {};
    
    if (req.user!.role === 'department_admin') {
      filters.departmentId = req.user!.departmentId;
    } else if (departmentId) {
      filters.departmentId = departmentId;
    }
    
    if (date) filters.date = date;
    if (status) filters.status = status;
    
    const bookings = await bookingService.getAllBookings(filters);
    res.json({ success: true, data: { bookings } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取预约记录失败' });
  }
});

router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { slotIds } = req.body || {};
    
    const result = await bookingService.cancelBooking(id, userId, slotIds);
    
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true, data: result });
  } catch (e) {
    res.status(500).json({ success: false, error: '取消预约失败' });
  }
});

export default router;
