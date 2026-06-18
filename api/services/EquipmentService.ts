import db from '../db/database';
import { Equipment, BorrowRecord } from '../../shared/types';

class EquipmentService {
  async getAllEquipment(): Promise<Equipment[]> {
    const equipment = db.prepare('SELECT * FROM equipment ORDER BY name').all() as any[];
    return equipment.map(e => ({
      id: e.id,
      name: e.name,
      category: e.category,
      totalQuantity: e.total_quantity,
      availableQuantity: e.available_quantity,
      location: e.location,
      description: e.description || '',
      status: e.status || 'available',
      currentBorrower: e.current_borrower,
      currentBorrowerId: e.current_borrower_id
    }));
  }

  async getEquipmentBorrows(userId?: string): Promise<any[]> {
    let sql = `
      SELECT 
        br.id,
        br.equipment_id,
        e.name as equipment_name,
        br.user_id,
        u.name as user_name,
        br.quantity,
        br.borrow_date,
        br.expected_return_date,
        br.actual_return_date,
        br.status
      FROM borrow_records br
      INNER JOIN equipment e ON br.equipment_id = e.id
      INNER JOIN users u ON br.user_id = u.id
    `;
    const params: any[] = [];

    if (userId) {
      sql += ' WHERE br.user_id = ?';
      params.push(userId);
    }

    sql += ' ORDER BY br.created_at DESC';

    const records = db.prepare(sql).all(...params) as any[];

    return records.map(r => ({
      id: r.id,
      equipmentId: r.equipment_id,
      equipmentName: r.equipment_name,
      userId: r.user_id,
      userName: r.user_name,
      quantity: r.quantity,
      borrowDate: r.borrow_date,
      expectedReturnDate: r.expected_return_date,
      actualReturnDate: r.actual_return_date,
      status: r.status
    }));
  }

  async borrowEquipment(
    equipmentId: string,
    userId: string,
    bookingId: string | undefined,
    quantity: number,
    expectedReturnDate: string
  ): Promise<{ success: boolean; borrowRecordId?: string; message?: string }> {
    const equipment = db.prepare('SELECT * FROM equipment WHERE id = ?').get(equipmentId) as any;
    
    if (!equipment) {
      return { success: false, message: '设备不存在' };
    }

    if (equipment.available_quantity < quantity) {
      return { success: false, message: '设备库存不足' };
    }

    const borrowDate = new Date().toISOString().slice(0, 10);
    const recordId = `borrow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    try {
      db.prepare(`
        INSERT INTO borrow_records (id, equipment_id, booking_id, user_id, quantity, borrow_date, expected_return_date, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'borrowed')
      `).run(recordId, equipmentId, bookingId || null, userId, quantity, borrowDate, expectedReturnDate);

      db.prepare(`
        UPDATE equipment SET available_quantity = available_quantity - ? WHERE id = ?
      `).run(quantity, equipmentId);

      return { success: true, borrowRecordId: recordId };
    } catch (e) {
      return { success: false, message: '借用失败' };
    }
  }

  async returnEquipment(
    borrowRecordId: string,
    quantity: number,
    condition: 'good' | 'damaged' | 'lost'
  ): Promise<{ success: boolean; message?: string }> {
    const record = db.prepare('SELECT * FROM borrow_records WHERE id = ?').get(borrowRecordId) as any;
    
    if (!record) {
      return { success: false, message: '借用记录不存在' };
    }

    if (record.status !== 'borrowed') {
      return { success: false, message: '该设备已归还' };
    }

    const returnDate = new Date().toISOString().slice(0, 10);

    try {
      db.prepare(`
        UPDATE borrow_records 
        SET status = 'returned', actual_return_date = ?, return_condition = ?, quantity = ?
        WHERE id = ?
      `).run(returnDate, condition, quantity, borrowRecordId);

      if (condition !== 'lost') {
        db.prepare(`
          UPDATE equipment SET available_quantity = available_quantity + ? WHERE id = ?
        `).run(quantity, record.equipment_id);
      }

      return { success: true };
    } catch (e) {
      return { success: false, message: '归还失败' };
    }
  }

  async getBorrowRecords(userId?: string): Promise<BorrowRecord[]> {
    let sql = `
      SELECT br.*, e.name as equipment_name, u.name as user_name
      FROM borrow_records br
      INNER JOIN equipment e ON br.equipment_id = e.id
      INNER JOIN users u ON br.user_id = u.id
    `;
    const params: any[] = [];

    if (userId) {
      sql += ' WHERE br.user_id = ?';
      params.push(userId);
    }

    sql += ' ORDER BY br.created_at DESC';

    const records = db.prepare(sql).all(...params) as any[];

    return records.map(r => ({
      id: r.id,
      equipmentId: r.equipment_id,
      bookingId: r.booking_id || undefined,
      userId: r.user_id,
      quantity: r.quantity,
      borrowDate: r.borrow_date,
      expectedReturnDate: r.expected_return_date,
      actualReturnDate: r.actual_return_date || undefined,
      status: r.status,
      returnCondition: r.return_condition || undefined,
      equipmentName: r.equipment_name,
      userName: r.user_name
    }));
  }

  async createEquipment(equipment: Omit<Equipment, 'id'>): Promise<{ success: boolean; id?: string; message?: string }> {
    const id = `equip_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    try {
      db.prepare(`
        INSERT INTO equipment (id, name, category, total_quantity, available_quantity, location)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id, equipment.name, equipment.category, equipment.totalQuantity, equipment.totalQuantity, equipment.location);
      
      return { success: true, id };
    } catch (e) {
      return { success: false, message: '创建设备失败' };
    }
  }

  async updateEquipment(id: string, equipment: Partial<Omit<Equipment, 'id'>>): Promise<{ success: boolean; message?: string }> {
    const existing = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id) as any;
    if (!existing) {
      return { success: false, message: '设备不存在' };
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (equipment.name) {
      updates.push('name = ?');
      params.push(equipment.name);
    }
    if (equipment.category) {
      updates.push('category = ?');
      params.push(equipment.category);
    }
    if (equipment.totalQuantity !== undefined) {
      const diff = equipment.totalQuantity - existing.total_quantity;
      updates.push('total_quantity = ?');
      params.push(equipment.totalQuantity);
      updates.push('available_quantity = available_quantity + ?');
      params.push(diff);
    }
    if (equipment.location) {
      updates.push('location = ?');
      params.push(equipment.location);
    }

    if (updates.length === 0) {
      return { success: false, message: '没有需要更新的字段' };
    }

    params.push(id);

    try {
      db.prepare(`UPDATE equipment SET ${updates.join(', ')} WHERE id = ?`).run(...params);
      return { success: true };
    } catch (e) {
      return { success: false, message: '更新设备失败' };
    }
  }

  async deleteEquipment(id: string): Promise<{ success: boolean; message?: string }> {
    const borrowed = db.prepare(`
      SELECT COUNT(*) as count FROM borrow_records WHERE equipment_id = ? AND status = 'borrowed'
    `).get(id) as { count: number };

    if (borrowed.count > 0) {
      return { success: false, message: '该设备有未归还的借用记录' };
    }

    try {
      db.prepare('DELETE FROM equipment WHERE id = ?').run(id);
      return { success: true };
    } catch (e) {
      return { success: false, message: '删除设备失败' };
    }
  }
}

export const equipmentService = new EquipmentService();
export default EquipmentService;
