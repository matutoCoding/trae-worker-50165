import db from '../db/database';

class DistributedLock {
  async acquire(
    lockKey: string,
    holderId: string,
    timeoutMs: number = 30000,
    retryCount: number = 3
  ): Promise<boolean> {
    for (let i = 0; i < retryCount; i++) {
      const now = new Date();
      const nowStr = now.toISOString();
      const expiresAt = new Date(now.getTime() + timeoutMs).toISOString();

      const existing = db.prepare(`
        SELECT holder_id, expires_at FROM distributed_locks WHERE lock_key = ?
      `).get(lockKey) as { holder_id: string; expires_at: string } | undefined;

      if (!existing || new Date(existing.expires_at) < now) {
        if (existing) {
          db.prepare(`
            UPDATE distributed_locks 
            SET holder_id = ?, acquired_at = ?, expires_at = ? 
            WHERE lock_key = ?
          `).run(holderId, nowStr, expiresAt, lockKey);
        } else {
          try {
            db.prepare(`
              INSERT INTO distributed_locks (lock_key, holder_id, acquired_at, expires_at)
              VALUES (?, ?, ?, ?)
            `).run(lockKey, holderId, nowStr, expiresAt);
          } catch (e) {
            await this.sleep(100 * (i + 1));
            continue;
          }
        }
        return true;
      }

      if (existing.holder_id === holderId) {
        db.prepare(`
          UPDATE distributed_locks 
          SET expires_at = ? 
          WHERE lock_key = ? AND holder_id = ?
        `).run(expiresAt, lockKey, holderId);
        return true;
      }

      await this.sleep(100 * (i + 1));
    }

    return false;
  }

  async release(lockKey: string, holderId: string): Promise<boolean> {
    const existing = db.prepare(`
      SELECT holder_id FROM distributed_locks WHERE lock_key = ?
    `).get(lockKey) as { holder_id: string } | undefined;

    if (existing && existing.holder_id === holderId) {
      db.prepare('DELETE FROM distributed_locks WHERE lock_key = ? AND holder_id = ?').run(lockKey, holderId);
      return true;
    }

    return false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const distributedLock = new DistributedLock();
export default DistributedLock;
