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

function areSlotsConsecutive(slotA: TimeSlotInternal, slotB: TimeSlotInternal): boolean {
  return slotA.endTime === slotB.startTime;
}

function sortSlotsByTime(slots: TimeSlotInternal[]): TimeSlotInternal[] {
  return [...slots].sort((a, b) => a.startTime.localeCompare(b.startTime));
}

function groupConsecutiveSlots(slots: TimeSlotInternal[]): TimeSlotInternal[][] {
  const sorted = sortSlotsByTime(slots);
  if (sorted.length === 0) return [];

  const groups: TimeSlotInternal[][] = [];
  let currentGroup: TimeSlotInternal[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (areSlotsConsecutive(prev, curr)) {
      currentGroup.push(curr);
    } else {
      groups.push(currentGroup);
      currentGroup = [curr];
    }
  }
  groups.push(currentGroup);

  return groups;
}

function isSingleConsecutiveBlock(slots: TimeSlotInternal[]): boolean {
  return groupConsecutiveSlots(slots).length <= 1;
}

function mergeSlotGroupToBooking(slots: TimeSlotInternal[]): { startTime: string; endTime: string; slotCount: number } {
  const sorted = sortSlotsByTime(slots);
  return {
    startTime: sorted[0].startTime,
    endTime: sorted[sorted.length - 1].endTime,
    slotCount: sorted.length
  };
}

function mergeWithExistingBookings(
  newSlots: TimeSlotInternal[],
  existingSlots: TimeSlotInternal[]
): { allSlots: TimeSlotInternal[]; mergedGroups: TimeSlotInternal[][] } {
  const allBooked = [...existingSlots.filter(s => s.isBooked), ...newSlots];
  const groups = groupConsecutiveSlots(allBooked);
  return { allSlots: allBooked, mergedGroups: groups };
}

function splitBookingBySlotIds(
  allBookingSlots: TimeSlotInternal[],
  slotIdsToCancel: string[]
): { cancelledSlots: TimeSlotInternal[]; remainingGroups: TimeSlotInternal[][] } {
  const cancelled = allBookingSlots.filter(s => slotIdsToCancel.includes(s.id));
  const remaining = allBookingSlots.filter(s => !slotIdsToCancel.includes(s.id));
  const remainingGroups = groupConsecutiveSlots(remaining);
  return { cancelledSlots: cancelled, remainingGroups };
}

function generateTimeSlotsForDate(
  date: string,
  roomId: string,
  openTime: string = '08:00',
  closeTime: string = '22:00',
  roomStatus: string = 'available'
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const startHour = parseInt(openTime.split(':')[0]);
  const endHour = parseInt(closeTime.split(':')[0]);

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

    let status: TimeSlot['status'] = 'available';
    if (roomStatus === 'maintenance') {
      status = 'maintenance';
    } else if (bookedSlot) {
      status = 'booked';
    }

    slots.push({
      id: slotId,
      startTime,
      endTime,
      status,
      bookingId: bookedSlot?.booking_id,
      userId: bookedSlot?.user_id,
      userName: bookedSlot?.user_name,
      isMerged: bookedSlot ? Boolean(bookedSlot.is_merged) : undefined
    });
  }

  return slots;
}

export {
  areSlotsConsecutive,
  sortSlotsByTime,
  groupConsecutiveSlots,
  isSingleConsecutiveBlock,
  mergeSlotGroupToBooking,
  mergeWithExistingBookings,
  splitBookingBySlotIds,
  generateTimeSlotsForDate,
  TimeSlotInternal
};
