import db from '../db/database';
import { distributedLock } from './DistributedLock';
import { QuotaPool } from '../../shared/types';

class QuotaService {
  async getQuotaPool(departmentId: string, period?: string): Promise<QuotaPool | null> {
    const currentPeriod = period || new Date().toISOString().slice(0, 7);
    
    const result = db.prepare(`
      SELECT qp.*, d.name as department_name
      FROM quota_pool qp
      INNER JOIN departments d ON qp.department_id = d.id
      WHERE qp.department_id = ? AND qp.period = ?
    `).get(departmentId, currentPeriod) as any;

    if (!result) return null;

    return {
      id: result.id,
      departmentId: result.department_id,
      departmentName: result.department_name,
      period: result.period,
      totalQuota: result.total_quota,
      usedQuota: result.used_quota,
      remainingQuota: result.total_quota - result.used_quota,
      version: result.version
    };
  }

  async deductQuota(
    departmentId: string,
    amount: number,
    period?: string
  ): Promise<{ success: boolean; remainingQuota: number; message?: string }> {
    const currentPeriod = period || new Date().toISOString().slice(0, 7);
    const lockKey = `quota:${departmentId}:${currentPeriod}`;
    const holderId = `holder_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const lockAcquired = await distributedLock.acquire(lockKey, holderId);
    if (!lockAcquired) {
      return { success: false, remainingQuota: -1, message: '系统繁忙，请稍后重试' };
    }

    try {
      const quota = db.prepare(`
        SELECT * FROM quota_pool 
        WHERE department_id = ? AND period = ?
      `).get(departmentId, currentPeriod) as any;

      if (!quota) {
        return { success: false, remainingQuota: -1, message: '额度池不存在' };
      }

      const newUsed = quota.used_quota + amount;
      if (newUsed > quota.total_quota) {
        return { 
          success: false, 
          remainingQuota: quota.total_quota - quota.used_quota, 
          message: '院系额度不足' 
        };
      }

      const updateResult = db.prepare(`
        UPDATE quota_pool 
        SET used_quota = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND version = ?
      `).run(newUsed, quota.id, quota.version);

      if (updateResult.changes === 0) {
        return { success: false, remainingQuota: -1, message: '数据冲突，请重试' };
      }

      return {
        success: true,
        remainingQuota: quota.total_quota - newUsed
      };
    } finally {
      await distributedLock.release(lockKey, holderId);
    }
  }

  async refundQuota(
    departmentId: string,
    amount: number,
    period?: string
  ): Promise<{ success: boolean; remainingQuota: number; message?: string }> {
    const currentPeriod = period || new Date().toISOString().slice(0, 7);
    const lockKey = `quota:${departmentId}:${currentPeriod}`;
    const holderId = `holder_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const lockAcquired = await distributedLock.acquire(lockKey, holderId);
    if (!lockAcquired) {
      return { success: false, remainingQuota: -1, message: '系统繁忙，请稍后重试' };
    }

    try {
      const quota = db.prepare(`
        SELECT * FROM quota_pool 
        WHERE department_id = ? AND period = ?
      `).get(departmentId, currentPeriod) as any;

      if (!quota) {
        return { success: false, remainingQuota: -1, message: '额度池不存在' };
      }

      const newUsed = Math.max(0, quota.used_quota - amount);
      
      const updateResult = db.prepare(`
        UPDATE quota_pool 
        SET used_quota = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND version = ?
      `).run(newUsed, quota.id, quota.version);

      if (updateResult.changes === 0) {
        return { success: false, remainingQuota: -1, message: '数据冲突，请重试' };
      }

      return {
        success: true,
        remainingQuota: quota.total_quota - newUsed
      };
    } finally {
      await distributedLock.release(lockKey, holderId);
    }
  }

  async allocateQuota(
    departmentId: string,
    amount: number,
    period: string
  ): Promise<{ success: boolean; message?: string }> {
    const existing = db.prepare(`
      SELECT id FROM quota_pool WHERE department_id = ? AND period = ?
    `).get(departmentId, period) as any;

    if (existing) {
      db.prepare(`
        UPDATE quota_pool SET total_quota = ?, updated_at = CURRENT_TIMESTAMP
        WHERE department_id = ? AND period = ?
      `).run(amount, departmentId, period);
    } else {
      db.prepare(`
        INSERT INTO quota_pool (id, department_id, period, total_quota, used_quota, version)
        VALUES (?, ?, ?, ?, 0, 0)
      `).run(`quota_${departmentId}_${period}`, departmentId, period, amount);
    }

    return { success: true };
  }

  async getAllQuotaPools(period?: string): Promise<QuotaPool[]> {
    const currentPeriod = period || new Date().toISOString().slice(0, 7);
    
    const results = db.prepare(`
      SELECT qp.*, d.name as department_name
      FROM quota_pool qp
      INNER JOIN departments d ON qp.department_id = d.id
      WHERE qp.period = ?
      ORDER BY d.name
    `).all(currentPeriod) as any[];

    return results.map(r => ({
      id: r.id,
      departmentId: r.department_id,
      departmentName: r.department_name,
      period: r.period,
      totalQuota: r.total_quota,
      usedQuota: r.used_quota,
      remainingQuota: r.total_quota - r.used_quota,
      version: r.version
    }));
  }

  async getDepartmentStatistics(departmentId: string, period?: string): Promise<{
    totalBookings: number;
    totalHours: number;
    quotaUsed: number;
    quotaRemaining: number;
  }> {
    const currentPeriod = period || new Date().toISOString().slice(0, 7);
    const [year, month] = currentPeriod.split('-').map(Number);
    
    const bookingStats = db.prepare(`
      SELECT 
        COUNT(*) as total_bookings,
        SUM(slot_count) as total_hours
      FROM bookings
      WHERE department_id = ? 
        AND status = 'active'
        AND strftime('%Y', booking_date) = ?
        AND strftime('%m', booking_date) = ?
    `).get(departmentId, year.toString(), month.toString().padStart(2, '0')) as any;

    const quota = await this.getQuotaPool(departmentId, currentPeriod);

    return {
      totalBookings: bookingStats?.total_bookings || 0,
      totalHours: bookingStats?.total_hours || 0,
      quotaUsed: quota?.usedQuota || 0,
      quotaRemaining: quota?.remainingQuota || 0
    };
  }

  async getQuotaHistory(departmentId: string): Promise<any[]> {
    const history = db.prepare(`
      SELECT 
        qh.*,
        u.name as operator_name
      FROM quota_adjust_history qh
      LEFT JOIN users u ON qh.operator_id = u.id
      WHERE qh.department_id = ?
      ORDER BY qh.adjust_date DESC
    `).all(departmentId) as any[];

    return history.map(h => ({
      id: h.id,
      departmentId: h.department_id,
      adjustAmount: h.adjust_amount,
      reason: h.reason,
      operatorId: h.operator_id,
      operatorName: h.operator_name,
      adjustDate: h.adjust_date
    }));
  }

  async adjustQuota(
    departmentId: string,
    amount: number,
    reason: string,
    operatorId: string,
    operatorName: string
  ): Promise<{ success: boolean; message?: string }> {
    const currentPeriod = new Date().toISOString().slice(0, 7);
    const lockKey = `quota:${departmentId}:${currentPeriod}`;
    const holderId = `holder_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const lockAcquired = await distributedLock.acquire(lockKey, holderId);
    if (!lockAcquired) {
      return { success: false, message: '系统繁忙，请稍后重试' };
    }

    try {
      const quota = db.prepare(`
        SELECT * FROM quota_pool 
        WHERE department_id = ? AND period = ?
      `).get(departmentId, currentPeriod) as any;

      if (!quota) {
        return { success: false, message: '额度池不存在' };
      }

      const newTotal = quota.total_quota + amount;
      if (newTotal < 0) {
        return { success: false, message: '总额度不能为负数' };
      }

      if (newTotal < quota.used_quota) {
        return { success: false, message: '新总额度不能小于已使用额度' };
      }

      db.prepare(`
        UPDATE quota_pool 
        SET total_quota = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND version = ?
      `).run(newTotal, quota.id, quota.version);

      db.prepare(`
        INSERT INTO quota_adjust_history (department_id, adjust_amount, reason, operator_id, operator_name)
        VALUES (?, ?, ?, ?, ?)
      `).run(departmentId, amount, reason, operatorId, operatorName);

      return { success: true };
    } finally {
      await distributedLock.release(lockKey, holderId);
    }
  }
}

export const quotaService = new QuotaService();
export default QuotaService;
