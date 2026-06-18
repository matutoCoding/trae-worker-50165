import { Router, Response } from 'express';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import db from '../db/database';

const router = Router();

router.get('/overview', authMiddleware, requireRole('system_admin', 'department_admin'), async (req: AuthRequest, res: Response) => {
  try {
    let departmentFilter = '';
    const params: any[] = [];
    
    if (req.user!.role === 'department_admin') {
      departmentFilter = 'WHERE b.department_id = ?';
      params.push(req.user!.departmentId);
    }

    const totalBookings = db.prepare(`
      SELECT COUNT(*) as count FROM bookings b ${departmentFilter}
    `).get(...params) as { count: number };

    const activeBookings = db.prepare(`
      SELECT COUNT(*) as count FROM bookings b WHERE status = 'active' ${departmentFilter ? 'AND b.department_id = ?' : ''}
    `).get(...(departmentFilter ? params : [])) as { count: number };

    const totalRooms = db.prepare('SELECT COUNT(*) as count FROM rooms').get() as { count: number };
    
    const totalEquipment = db.prepare('SELECT SUM(total_quantity) as total FROM equipment').get() as { total: number };
    
    const borrowedEquipment = db.prepare(`
      SELECT COUNT(*) as count FROM borrow_records WHERE status = 'borrowed'
    `).get() as { count: number };

    res.json({
      success: true,
      data: {
        totalBookings: totalBookings.count,
        activeBookings: activeBookings.count,
        totalRooms: totalRooms.count,
        totalEquipment: totalEquipment.total || 0,
        borrowedEquipment: borrowedEquipment.count
      }
    });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取统计数据失败' });
  }
});

router.get('/bookings-by-department', authMiddleware, requireRole('system_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { period } = req.query;
    const currentPeriod = (typeof period === 'string' ? period : new Date().toISOString().slice(0, 7));
    const [year, month] = currentPeriod.split('-');

    const results = db.prepare(`
      SELECT 
        d.id as department_id,
        d.name as department_name,
        COUNT(b.id) as booking_count,
        SUM(b.slot_count) as total_hours
      FROM departments d
      LEFT JOIN bookings b ON d.id = b.department_id 
        AND b.status = 'active'
        AND strftime('%Y', b.booking_date) = ?
        AND strftime('%m', b.booking_date) = ?
      GROUP BY d.id, d.name
      ORDER BY booking_count DESC
    `).all(year, month) as any[];

    res.json({ success: true, data: { statistics: results } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取统计数据失败' });
  }
});

router.get('/bookings-by-room', authMiddleware, requireRole('system_admin', 'department_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { period } = req.query;
    const currentPeriod = (typeof period === 'string' ? period : new Date().toISOString().slice(0, 7));
    const [year, month] = currentPeriod.split('-');

    let deptFilter = '';
    const params: any[] = [year, month];
    
    if (req.user!.role === 'department_admin') {
      deptFilter = 'AND b.department_id = ?';
      params.push(req.user!.departmentId);
    }

    const results = db.prepare(`
      SELECT 
        r.id as room_id,
        r.name as room_name,
        COUNT(b.id) as booking_count,
        SUM(b.slot_count) as total_hours
      FROM rooms r
      LEFT JOIN bookings b ON r.id = b.room_id 
        AND b.status = 'active'
        AND strftime('%Y', b.booking_date) = ?
        AND strftime('%m', b.booking_date) = ?
        ${deptFilter}
      GROUP BY r.id, r.name
      ORDER BY booking_count DESC
    `).all(...params) as any[];

    res.json({ success: true, data: { statistics: results } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取统计数据失败' });
  }
});

router.get('/daily-bookings', authMiddleware, requireRole('system_admin', 'department_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { days = '30' } = req.query;
    const daysNum = parseInt(days as string);
    
    let deptFilter = '';
    const params: any[] = [daysNum];
    
    if (req.user!.role === 'department_admin') {
      deptFilter = 'AND b.department_id = ?';
      params.push(req.user!.departmentId);
    }

    const results = db.prepare(`
      SELECT 
        DATE(b.booking_date) as booking_date,
        COUNT(b.id) as booking_count,
        SUM(b.slot_count) as total_hours
      FROM bookings b
      WHERE b.booking_date >= DATE('now', '-' || ? || ' days')
        AND b.status = 'active'
        ${deptFilter}
      GROUP BY DATE(b.booking_date)
      ORDER BY booking_date DESC
    `).all(...params) as any[];

    res.json({ success: true, data: { statistics: results } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取统计数据失败' });
  }
});

router.get('/quota-usage', authMiddleware, requireRole('system_admin', 'department_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { period } = req.query;
    const currentPeriod = period || new Date().toISOString().slice(0, 7);

    let deptFilter = '';
    const params: any[] = [currentPeriod];
    
    if (req.user!.role === 'department_admin') {
      deptFilter = 'AND q.department_id = ?';
      params.push(req.user!.departmentId);
    }

    const results = db.prepare(`
      SELECT 
        d.id as department_id,
        d.name as department_name,
        q.total_quota,
        q.used_quota,
        (q.total_quota - q.used_quota) as remaining_quota,
        CASE WHEN q.total_quota > 0 
          THEN ROUND((q.used_quota * 100.0 / q.total_quota), 1) 
          ELSE 0 
        END as usage_rate
      FROM quota_pool q
      INNER JOIN departments d ON q.department_id = d.id
      WHERE q.period = ?
        ${deptFilter}
      ORDER BY usage_rate DESC
    `).all(...params) as any[];

    res.json({ success: true, data: { statistics: results } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取统计数据失败' });
  }
});

export default router;
