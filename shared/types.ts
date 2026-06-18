export interface Department {
  id: string;
  name: string;
  code: string;
}

export interface User {
  id: string;
  name: string;
  username: string;
  departmentId: string;
  role: 'reader' | 'department_admin' | 'system_admin';
}

export interface Room {
  id: string;
  name: string;
  capacity: number;
  location: string;
  equipment: string[];
  status: 'available' | 'maintenance';
  openTime: string;
  closeTime: string;
  description: string;
}

export interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  status: 'available' | 'booked' | 'maintenance';
  bookingId?: string;
  userId?: string;
  userName?: string;
  isMerged?: boolean;
}

export interface Booking {
  id: string;
  userId: string;
  roomId: string;
  roomName?: string;
  departmentId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  slotCount: number;
  status: 'active' | 'cancelled' | 'completed';
  isMerged: boolean;
  mergedFromIds: string[];
  quotaDeducted: number;
  purpose?: string;
  attendees?: number;
  createdAt: string;
  userName?: string;
}

export interface QuotaPool {
  id: string;
  departmentId: string;
  departmentName?: string;
  period: string;
  totalQuota: number;
  usedQuota: number;
  remainingQuota: number;
  version: number;
}

export interface Equipment {
  id: string;
  name: string;
  category: string;
  totalQuantity: number;
  availableQuantity: number;
  location: string;
  description: string;
  status: 'available' | 'maintenance' | 'borrowed';
  currentBorrower?: string;
  currentBorrowerId?: string;
}

export interface EquipmentBorrow {
  id: string;
  equipmentId: string;
  equipmentName: string;
  userId: string;
  userName: string;
  quantity: number;
  borrowDate: string;
  expectedReturnDate: string;
  actualReturnDate?: string;
  status: 'borrowed' | 'returned' | 'overdue' | 'lost';
}

export interface BorrowRecord {
  id: string;
  equipmentId: string;
  bookingId?: string;
  userId: string;
  quantity: number;
  borrowDate: string;
  expectedReturnDate: string;
  actualReturnDate?: string;
  status: 'borrowed' | 'returned' | 'overdue' | 'lost';
  returnCondition?: 'good' | 'damaged' | 'lost';
  equipmentName?: string;
  userName?: string;
}

export interface LoginRequest {
  username: string;
  password: string;
  role: 'reader' | 'department_admin' | 'system_admin';
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface ScheduleResponse {
  roomId: string;
  date: string;
  slots: TimeSlot[];
}

export interface BookRequest {
  date: string;
  slots: string[];
}

export interface BookResponse {
  bookingId: string;
  mergedSlots: Array<{
    startTime: string;
    endTime: string;
  }>;
  quotaDeducted: number;
  remainingQuota: number;
}

export interface CancelBookingResponse {
  success: boolean;
  refundedQuota: number;
  remainingQuota: number;
  splitBookings?: string[];
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}
