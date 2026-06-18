import db from '../db/database';
import { TimeSlot } from '../../shared/types';

interface TimeSlotInternal {
  id: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
  bookingId?: string;
  userId?: string;
}

function mergeAdjacentBookings(
  newSlots: TimeSlotInternal[],
  existingBookings: TimeSlotInternal[]
): { merged: boolean; mergedSlots: TimeSlotInternal[]; mergedFromIds: string[] } {
  const allSlots = [...existingBookings, ...newSlots].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );

  const result: TimeSlotInternal[] = [];
  let isMerged = false;
  const mergedFromIds: string[] = [];
  let currentMerge: TimeSlotInternal | null = null;
  let currentMergedIds: string[] = [];

  for (const slot of allSlots) {
    if (!slot.isBooked && !newSlots.find(s => s.id === slot.id)) {
      if (currentMerge) {
        if (currentMergedIds.length > 1) {
          isMerged = true;
          mergedFromIds.push(...currentMergedIds);
        }
        result.push(currentMerge);
        currentMerge = null;
        currentMergedIds = [];
      }
      continue;
    }

    if (!currentMerge) {
      currentMerge = { ...slot };
      currentMergedIds = [slot.id];
    } else {
      if (currentMerge.endTime === slot.startTime) {
        currentMerge.endTime = slot.endTime;
        currentMerge.bookingId = slot.bookingId || currentMerge.bookingId;
        currentMerge.userId = slot.userId || currentMerge.userId;
        currentMergedIds.push(slot.id);
        isMerged = true;
      } else {
        if (currentMergedIds.length > 1) {
          mergedFromIds.push(...currentMergedIds);
        }
        result.push(currentMerge);
        currentMerge = { ...slot };
        currentMergedIds = [slot.id];
      }
    }
  }

  if (currentMerge) {
    if (currentMergedIds.length > 1) {
      isMerged = true;
      mergedFromIds.push(...currentMergedIds);
    }
    result.push(currentMerge);
  }

  return { merged: isMerged, mergedSlots: result, mergedFromIds };
}

function splitBookingOnCancellation(
  bookingId: string,
  allBookings: TimeSlotInternal[]
): { remainingSlots: TimeSlotInternal[]; refundSlots: TimeSlotInternal[] } {
  const bookingSlots = allBookings.filter(s => s.bookingId === bookingId);

  if (bookingSlots.length <= 1) {
    return {
      remainingSlots: [],
      refundSlots: bookingSlots
    };
  }

  const sortedSlots = [...bookingSlots].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );

  const refundSlots: TimeSlotInternal[] = [sortedSlots[0]];
  const remainingSlots: TimeSlotInternal[] = [];

  for (let i = 1; i < sortedSlots.length; i++) {
    const prevSlot = sortedSlots[i - 1];
    const currSlot = sortedSlots[i];

    if (prevSlot.endTime === currSlot.startTime) {
      remainingSlots.push(currSlot);
    } else {
      refundSlots.push(currSlot);
    }
  }

  return { remainingSlots, refundSlots };
}

function generateTimeSlotsForDate(date: string, roomId: string): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const startHour = 8;
  const endHour = 22;
  const slotDuration = 60;

  const bookedSlots = db.prepare(`
    SELECT bs.id, bs.start_time, bs.end_time, b.user_id, u.name as user_name, b.id as booking_id, b.is_merged
    FROM booking_slots bs
    INNER JOIN bookings b ON bs.booking_id = b.id
    INNER JOIN users u ON b.user_id = u.id
    WHERE bs.room_id = ? AND bs.slot_date = ? AND b.status = 'active'
  `).all(roomId, date) as Array<{
    id: string;
    start_time: string;
    end_time: string;
    user_id: string;
    user_name: string;
    booking_id: string;
    is_merged: number;
  }>;

  for (let hour = startHour; hour < endHour; hour++) {
    const startTime = `${hour.toString().padStart(2, '0')}:00`;
    const endTime = `${(hour + 1).toString().padStart(2, '0')}:00`;
    const slotId = `${date}_${roomId}_${hour}`;

    const bookedSlot = bookedSlots.find(bs =>
      bs.start_time <= startTime && bs.end_time >= endTime
    );

    slots.push({
      id: slotId,
      startTime,
      endTime,
      status: bookedSlot ? 'booked' : 'available',
      bookingId: bookedSlot?.booking_id,
      userId: bookedSlot?.user_id,
      userName: bookedSlot?.user_name,
      isMerged: bookedSlot ? Boolean(bookedSlot.is_merged) : undefined
    });
  }

  return slots;
}

export {
  mergeAdjacentBookings,
  splitBookingOnCancellation,
  generateTimeSlotsForDate,
  TimeSlotInternal
};
