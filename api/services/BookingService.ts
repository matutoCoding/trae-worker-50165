import db from '../db/database';
import { quotaService } from './QuotaService';
import {
  generateTimeSlotsForDate,
  splitBookingBySlotIds,
  groupConsecutiveSlots,
  mergeSlotGroupToBooking,
  isSingleConsecutiveBlock,
  sortSlotsByTime,
  TimeSlotInternal
} from './BookingMergeService';
import { Booking, TimeSlot, BookResponse, CancelBookingResponse } from '../../shared/types';

class BookingService {
  async getRooms(): Promise<Array<{
    id: string;
    name: string;
    capacity: number;
    location: string;
    equipment: string[];
    status: 'available' | 'maintenance';
    openTime: string;
    closeTime: string;
    description: string;
  }>> {
    const rooms = db.prepare('SELECT * FROM rooms ORDER BY name').all() as any[];
    return rooms.map(r => ({
      id: r.id,
      name: r.name,
      capacity: r.capacity,
      location: r.location,
      equipment: JSON.parse(r.equipment_list || '[]'),
      status: r.status,
      openTime: r.open_time || '08:00',
      closeTime: r.close_time || '22:00',
      description: r.description || ''
    }));
  }

  async getRoomById(roomId: string): Promise<{
    id: string;
    name: string;
    capacity: number;
    location: string;
    equipment: string[];
    status: 'available' | 'maintenance';
    openTime: string;
    closeTime: string;
    description: string;
  } | null> {
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId) as any;
    if (!room) return null;
    
    return {
      id: room.id,
      name: room.name,
      capacity: room.capacity,
      location: room.location,
      equipment: JSON.parse(room.equipment_list || '[]'),
      status: room.status,
      openTime: room.open_time || '08:00',
      closeTime: room.close_time || '22:00',
      description: room.description || ''
    };
  }

  async getRoomSchedule(roomId: string, date: string): Promise<{ roomId: string; date: string; slots: TimeSlot[] }> {
    const room = await this.getRoomById(roomId);
    if (!room) {
      return { roomId, date, slots: [] };
    }
    const slots = generateTimeSlotsForDate(date, roomId, room.openTime, room.closeTime, room.status);
    return { roomId, date, slots };
  }

  async createBooking(
    roomId: string,
    userId: string,
    departmentId: string,
    date: string,
    slotIds: string[]
  ): Promise<BookResponse & { success: boolean; message?: string }> {
    const room = await this.getRoomById(roomId);
    if (!room) {
      return { success: false, bookingId: '', mergedSlots: [], quotaDeducted: 0, remainingQuota: 0, message: '研讨间不存在' };
    }

    if (room.status === 'maintenance') {
      return { success: false, bookingId: '', mergedSlots: [], quotaDeducted: 0, remainingQuota: 0, message: '研讨间维护中，无法预约' };
    }

    const allSlots = generateTimeSlotsForDate(date, roomId, room.openTime, room.closeTime, room.status);
    const selectedSlots = allSlots.filter(s => slotIds.includes(s.id));

    if (selectedSlots.length === 0) {
      return { success: false, bookingId: '', mergedSlots: [], quotaDeducted: 0, remainingQuota: 0, message: '请选择有效时段' };
    }

    const unavailableSlots = selectedSlots.filter(s => s.status !== 'available');
    if (unavailableSlots.length > 0) {
      return { success: false, bookingId: '', mergedSlots: [], quotaDeducted: 0, remainingQuota: 0, message: '部分时段不可预订' };
    }

    const selectedInternal: TimeSlotInternal[] = selectedSlots.map(s => ({
      id: s.id,
      startTime: s.startTime,
      endTime: s.endTime,
      isBooked: true,
      userId
    }));

    if (!isSingleConsecutiveBlock(selectedInternal)) {
      return { 
        success: false, 
        bookingId: '', 
        mergedSlots: [], 
        quotaDeducted: 0, 
        remainingQuota: 0, 
        message: '请选择连续的时段，不连续的时段需要分开预约' 
      };
    }

    const userExistingSlots = allSlots.filter(s => s.status === 'booked' && s.userId === userId) as unknown as TimeSlotInternal[];
    
    const allUserSlots = [...userExistingSlots, ...selectedInternal];
    const userGroups = groupConsecutiveSlots(allUserSlots);
    const newSlotGroup = userGroups.find(g => g.some(slot => slotIds.includes(slot.id))) || selectedInternal;

    const quotaResult = await quotaService.deductQuota(departmentId, selectedSlots.length);
    if (!quotaResult.success) {
      return { 
        success: false, 
        bookingId: '', 
        mergedSlots: [], 
        quotaDeducted: 0, 
        remainingQuota: quotaResult.remainingQuota,
        message: quotaResult.message 
      };
    }

    try {
      const existingBookingIds = [...new Set(userExistingSlots.map(s => s.bookingId).filter(Boolean))] as string[];

      const mergedGroupInfo = mergeSlotGroupToBooking(newSlotGroup);
      const finalBookingId = `booking_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const isMerged = newSlotGroup.length > 1 || existingBookingIds.length > 0;

      const mergedSlotIds = newSlotGroup.map(s => s.id);

      existingBookingIds.forEach(bookingId => {
        db.prepare(`
          UPDATE booking_slots SET booking_id = ? WHERE booking_id = ?
        `).run(finalBookingId, bookingId);
        db.prepare(`
          UPDATE bookings SET status = 'merged' WHERE id = ?
        `).run(bookingId);
      });

      const sortedNewSlots = sortSlotsByTime(selectedInternal);
      const insertSlot = db.prepare(`
        INSERT INTO booking_slots (id, booking_id, room_id, slot_date, start_time, end_time, sequence)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const existingSlotsForBooking = db.prepare(`
        SELECT * FROM booking_slots WHERE booking_id = ? ORDER BY start_time
      `).all(finalBookingId) as any[];
      
      const allFinalSlots = [
        ...existingSlotsForBooking.map((s, i) => ({ ...s, seq: i + 1 })),
        ...sortedNewSlots.map((s, i) => ({ id: s.id, start_time: s.startTime, end_time: s.endTime, seq: existingSlotsForBooking.length + i + 1 }))
      ].sort((a, b) => a.start_time.localeCompare(b.start_time));

      const existingSlotIds = existingSlotsForBooking.map(s => s.id);
      let seq = 1;
      allFinalSlots.forEach(slot => {
        if (existingSlotIds.includes(slot.id)) {
          db.prepare('UPDATE booking_slots SET sequence = ? WHERE id = ?').run(seq++, slot.id);
        } else {
          insertSlot.run(slot.id, finalBookingId, roomId, date, slot.start_time, slot.end_time, seq++);
        }
      });

      if (existingBookingIds.length > 0) {
        db.prepare(`
          UPDATE bookings SET 
            start_time = ?, 
            end_time = ?, 
            slot_count = ?,
            is_merged = ?,
            merged_from_ids = ?,
            quota_deducted = quota_deducted + ?
          WHERE id = ?
        `).run(
          mergedGroupInfo.startTime,
          mergedGroupInfo.endTime,
          mergedGroupInfo.slotCount,
          isMerged ? 1 : 0,
          JSON.stringify(mergedSlotIds),
          selectedSlots.length,
          finalBookingId
        );
      } else {
        db.prepare(`
          INSERT INTO bookings (id, user_id, room_id, department_id, booking_date, start_time, end_time, slot_count, status, is_merged, merged_from_ids, quota_deducted)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
        `).run(
          finalBookingId,
          userId,
          roomId,
          departmentId,
          date,
          mergedGroupInfo.startTime,
          mergedGroupInfo.endTime,
          mergedGroupInfo.slotCount,
          isMerged ? 1 : 0,
          JSON.stringify(mergedSlotIds),
          selectedSlots.length
        );
      }

      if (existingBookingIds.length === 0) {
        const existingBookings = db.prepare(`
          SELECT id FROM bookings WHERE id = ?
        `).get(finalBookingId);
        if (!existingBookings) {
          // 已经在上面创建了
        }
      }

      const mergedSlots = [{ startTime: mergedGroupInfo.startTime, endTime: mergedGroupInfo.endTime }];

      return {
        success: true,
        bookingId: finalBookingId,
        mergedSlots,
        quotaDeducted: selectedSlots.length,
        remainingQuota: quotaResult.remainingQuota
      };
    } catch (e) {
      console.error('Create booking error:', e);
      await quotaService.refundQuota(departmentId, selectedSlots.length);
      return { 
        success: false, 
        bookingId: '', 
        mergedSlots: [], 
        quotaDeducted: 0, 
        remainingQuota: quotaResult.remainingQuota,
        message: '预约失败，请重试' 
      };
    }
  }

  async cancelBooking(
    bookingId: string,
    userId: string,
    slotIds?: string[]
  ): Promise<CancelBookingResponse & { success: boolean; message?: string }> {
    const booking = db.prepare(`
      SELECT * FROM bookings WHERE id = ? AND user_id = ? AND status = 'active'
    `).get(bookingId, userId) as any;

    if (!booking) {
      return { success: false, refundedQuota: 0, remainingQuota: 0, message: '预约不存在或无权限取消' };
    }

    const allBookingSlots = db.prepare(`
      SELECT * FROM booking_slots WHERE booking_id = ? ORDER BY start_time
    `).all(bookingId) as any[];

    const bookingInternalSlots: TimeSlotInternal[] = allBookingSlots.map(s => ({
      id: s.id,
      startTime: s.start_time,
      endTime: s.end_time,
      isBooked: true,
      bookingId: s.booking_id,
      userId: booking.user_id
    }));

    let cancelledSlots: TimeSlotInternal[];
    let remainingGroups: TimeSlotInternal[][];

    if (slotIds && slotIds.length > 0) {
      const result = splitBookingBySlotIds(bookingInternalSlots, slotIds);
      cancelledSlots = result.cancelledSlots;
      remainingGroups = result.remainingGroups;
    } else {
      cancelledSlots = bookingInternalSlots;
      remainingGroups = [];
    }

    if (cancelledSlots.length === 0) {
      return { success: false, refundedQuota: 0, remainingQuota: 0, message: '没有可取消的时段' };
    }

    const refundAmount = cancelledSlots.length;
    const refundResult = await quotaService.refundQuota(booking.department_id, refundAmount);
    if (!refundResult.success) {
      return { success: false, refundedQuota: 0, remainingQuota: 0, message: refundResult.message };
    }

    const splitBookingIds: string[] = [];

    try {
      if (remainingGroups.length > 0) {
        remainingGroups.forEach((group, groupIndex) => {
          const groupInfo = mergeSlotGroupToBooking(group);
          const newBookingId = `booking_${Date.now()}_${groupIndex}_${Math.random().toString(36).substr(2, 5)}`;
          
          db.prepare(`
            INSERT INTO bookings (id, user_id, room_id, department_id, booking_date, start_time, end_time, slot_count, status, is_merged, merged_from_ids, quota_deducted)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
          `).run(
            newBookingId,
            booking.user_id,
            booking.room_id,
            booking.department_id,
            booking.booking_date,
            groupInfo.startTime,
            groupInfo.endTime,
            groupInfo.slotCount,
            groupInfo.slotCount > 1 ? 1 : 0,
            JSON.stringify(group.map(s => s.id)),
            group.length
          );

          const updateSlot = db.prepare(`
            UPDATE booking_slots SET booking_id = ?, sequence = ? WHERE id = ?
          `);

          const sortedGroup = sortSlotsByTime(group);
          sortedGroup.forEach((slot, index) => {
            updateSlot.run(newBookingId, index + 1, slot.id);
          });

          splitBookingIds.push(newBookingId);
        });
      } else {
        db.prepare('DELETE FROM booking_slots WHERE booking_id = ?').run(bookingId);
      }

      db.prepare(`
        UPDATE bookings SET status = 'cancelled' WHERE id = ?
      `).run(bookingId);

      return {
        success: true,
        refundedQuota: refundAmount,
        remainingQuota: refundResult.remainingQuota,
        splitBookings: splitBookingIds.length > 0 ? splitBookingIds : undefined
      };
    } catch (e) {
      console.error('Cancel booking error:', e);
      return { success: false, refundedQuota: 0, remainingQuota: 0, message: '取消失败，请重试' };
    }
  }

  async getUserBookings(userId: string): Promise<Booking[]> {
    const bookings = db.prepare(`
      SELECT b.*, r.name as room_name, u.name as user_name
      FROM bookings b
      INNER JOIN rooms r ON b.room_id = r.id
      INNER JOIN users u ON b.user_id = u.id
      WHERE b.user_id = ? AND b.status IN ('active', 'cancelled')
      ORDER BY b.booking_date DESC, b.start_time DESC
    `).all(userId) as any[];

    return bookings.map(b => ({
      id: b.id,
      userId: b.user_id,
      roomId: b.room_id,
      roomName: b.room_name,
      departmentId: b.department_id,
      bookingDate: b.booking_date,
      startTime: b.start_time,
      endTime: b.end_time,
      slotCount: b.slot_count,
      status: b.status,
      isMerged: Boolean(b.is_merged),
      mergedFromIds: JSON.parse(b.merged_from_ids || '[]'),
      quotaDeducted: b.quota_deducted,
      purpose: b.purpose,
      attendees: b.attendees,
      createdAt: b.created_at,
      userName: b.user_name
    }));
  }

  async getAllBookings(filters?: { departmentId?: string; date?: string; status?: string }): Promise<Booking[]> {
    let sql = `
      SELECT b.*, r.name as room_name, u.name as user_name
      FROM bookings b
      INNER JOIN rooms r ON b.room_id = r.id
      INNER JOIN users u ON b.user_id = u.id
      WHERE b.status IN ('active', 'cancelled')
    `;
    const params: any[] = [];

    if (filters?.departmentId) {
      sql += ' AND b.department_id = ?';
      params.push(filters.departmentId);
    }
    if (filters?.date) {
      sql += ' AND b.booking_date = ?';
      params.push(filters.date);
    }
    if (filters?.status) {
      sql += ' AND b.status = ?';
      params.push(filters.status);
    }

    sql += ' ORDER BY b.booking_date DESC, b.start_time DESC';

    const bookings = db.prepare(sql).all(...params) as any[];

    return bookings.map(b => ({
      id: b.id,
      userId: b.user_id,
      roomId: b.room_id,
      roomName: b.room_name,
      departmentId: b.department_id,
      bookingDate: b.booking_date,
      startTime: b.start_time,
      endTime: b.end_time,
      slotCount: b.slot_count,
      status: b.status,
      isMerged: Boolean(b.is_merged),
      mergedFromIds: JSON.parse(b.merged_from_ids || '[]'),
      quotaDeducted: b.quota_deducted,
      purpose: b.purpose,
      attendees: b.attendees,
      createdAt: b.created_at,
      userName: b.user_name
    }));
  }

  async createRoom(room: Omit<{ id: string; name: string; capacity: number; location: string; equipment: string[]; status: 'available' | 'maintenance'; openTime: string; closeTime: string; description: string }, 'id'>): Promise<{ success: boolean; id?: string; message?: string }> {
    const id = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    try {
      db.prepare(`
        INSERT INTO rooms (id, name, capacity, location, equipment_list, status, open_time, close_time, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, room.name, room.capacity, room.location, JSON.stringify(room.equipment), room.status, room.openTime || '08:00', room.closeTime || '22:00', room.description || '');
      
      return { success: true, id };
    } catch (e) {
      return { success: false, message: '创建研讨间失败' };
    }
  }

  async updateRoom(id: string, room: Partial<{ name: string; capacity: number; location: string; equipment: string[]; status: 'available' | 'maintenance'; openTime: string; closeTime: string; description: string }>): Promise<{ success: boolean; message?: string }> {
    const updates: string[] = [];
    const params: any[] = [];

    if (room.name) {
      updates.push('name = ?');
      params.push(room.name);
    }
    if (room.capacity !== undefined) {
      updates.push('capacity = ?');
      params.push(room.capacity);
    }
    if (room.location) {
      updates.push('location = ?');
      params.push(room.location);
    }
    if (room.equipment) {
      updates.push('equipment_list = ?');
      params.push(JSON.stringify(room.equipment));
    }
    if (room.status) {
      updates.push('status = ?');
      params.push(room.status);
    }
    if (room.openTime) {
      updates.push('open_time = ?');
      params.push(room.openTime);
    }
    if (room.closeTime) {
      updates.push('close_time = ?');
      params.push(room.closeTime);
    }
    if (room.description !== undefined) {
      updates.push('description = ?');
      params.push(room.description);
    }

    if (updates.length === 0) {
      return { success: false, message: '没有需要更新的字段' };
    }

    params.push(id);

    try {
      db.prepare(`UPDATE rooms SET ${updates.join(', ')} WHERE id = ?`).run(...params);
      return { success: true };
    } catch (e) {
      return { success: false, message: '更新研讨间失败' };
    }
  }

  async deleteRoom(id: string): Promise<{ success: boolean; message?: string }> {
    const activeBookings = db.prepare(`
      SELECT COUNT(*) as count FROM bookings WHERE room_id = ? AND status = 'active'
    `).get(id) as { count: number };

    if (activeBookings.count > 0) {
      return { success: false, message: '该研讨间有活跃预约，无法删除' };
    }

    try {
      db.prepare('DELETE FROM rooms WHERE id = ?').run(id);
      return { success: true };
    } catch (e) {
      return { success: false, message: '删除研讨间失败' };
    }
  }
}

export const bookingService = new BookingService();
export default BookingService;
