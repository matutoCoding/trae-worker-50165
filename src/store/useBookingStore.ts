import { create } from 'zustand';
import { apiClient } from '../utils/apiClient';
import { Room, Booking, TimeSlot, BookRequest, BookResponse, CancelBookingResponse, QuotaPool, Equipment, BorrowRecord, EquipmentBorrow } from '../../shared/types';

interface StatisticsData {
  totalBookings: number;
  totalRooms: number;
  totalUsers: number;
  totalEquipment: number;
  totalHours: number;
  quotaUsageRate: number;
  roomUsage: Array<{ roomId: string; roomName: string; bookingCount: number; totalHours: number }>;
  departmentUsage: Array<{ departmentId: string; departmentName: string; bookingCount: number; totalHours: number }>;
  dailyTrend: Array<{ date: string; count: number; totalHours: number }>;
  dailyUsage: Array<{ date: string; count: number; totalHours: number }>;
  timeDistribution: Array<{ hour: number; count: number; timeSlot: string; bookingCount: number }>;
  timeSlotDistribution: Array<{ hour: number; count: number; timeSlot: string; bookingCount: number }>;
  activeUsers: Array<{ userId: string; userName: string; bookingCount: number; departmentName: string; role: string; totalHours: number }>;
  topUsers: Array<{ userId: string; userName: string; bookingCount: number; departmentName: string; role: string; totalHours: number }>;
}

interface BookingState {
  rooms: Room[];
  currentRoom: Room | null;
  schedule: { roomId: string; date: string; slots: TimeSlot[] } | null;
  selectedSlots: string[];
  selectedDate: string;
  myBookings: Booking[];
  allBookings: Booking[];
  quotaPool: QuotaPool | null;
  allQuotaPools: QuotaPool[];
  quotaPools: QuotaPool[];
  quotaHistory: any[];
  equipment: Equipment[];
  equipmentBorrows: EquipmentBorrow[];
  borrowRecords: BorrowRecord[];
  isLoading: boolean;
  selectedBooking: Booking | null;
  bookingResult: BookResponse | null;
  statistics: StatisticsData | null;

  fetchRooms: () => Promise<void>;
  fetchRoomById: (roomId: string) => Promise<Room | null>;
  fetchSchedule: (roomId: string, date?: string) => Promise<void>;
  selectSlot: (slotId: string) => void;
  toggleSlotSelection: (slot: TimeSlot) => void;
  clearSelectedSlots: () => void;
  setSelectedDate: (date: string) => void;
  createBooking: (roomId: string, data: BookRequest) => Promise<{ success: boolean; error?: string; data?: BookResponse }>;
  cancelBooking: (bookingId: string, slotIds?: string[]) => Promise<{ success: boolean; error?: string; data?: CancelBookingResponse }>;
  fetchMyBookings: () => Promise<void>;
  fetchAllBookings: (filters?: any) => Promise<void>;
  fetchQuotaPool: (departmentId: string) => Promise<void>;
  fetchAllQuotaPools: () => Promise<void>;
  fetchQuotaHistory: (departmentId: string) => Promise<void>;
  adjustQuota: (departmentId: string, data: { amount: number; reason: string }) => Promise<{ success: boolean; error?: string }>;
  allocateQuota: (departmentId: string, amount: number, period: string) => Promise<{ success: boolean; error?: string }>;
  fetchEquipment: () => Promise<void>;
  fetchEquipmentBorrows: () => Promise<void>;
  fetchBorrowRecords: () => Promise<void>;
  borrowEquipment: (equipmentId: string, data: any) => Promise<{ success: boolean; error?: string }>;
  returnEquipment: (equipmentId: string, data: any) => Promise<{ success: boolean; error?: string }>;
  createRoom: (room: Partial<Room>) => Promise<{ success: boolean; error?: string }>;
  updateRoom: (roomId: string, room: Partial<Room>) => Promise<{ success: boolean; error?: string }>;
  deleteRoom: (roomId: string) => Promise<{ success: boolean; error?: string }>;
  fetchStatistics: (params?: any) => Promise<void>;
  setCurrentRoom: (room: Room | null) => void;
  setSelectedBooking: (booking: Booking | null) => void;
  clearBookingResult: () => void;
}

export const useBookingStore = create<BookingState>((set, get) => ({
  rooms: [],
  currentRoom: null,
  schedule: null,
  selectedSlots: [],
  selectedDate: new Date().toISOString().slice(0, 10),
  myBookings: [],
  allBookings: [],
  quotaPool: null,
  allQuotaPools: [],
  quotaPools: [],
  quotaHistory: [],
  equipment: [],
  equipmentBorrows: [],
  borrowRecords: [],
  isLoading: false,
  selectedBooking: null,
  bookingResult: null,
  statistics: null,

  fetchRooms: async () => {
    set({ isLoading: true });
    const response = await apiClient.get<{ rooms: Room[] }>('/rooms');
    if (response.success && response.data) {
      set({ rooms: response.data.rooms });
    }
    set({ isLoading: false });
  },

  fetchRoomById: async (roomId: string) => {
    set({ isLoading: true });
    const response = await apiClient.get<Room>(`/rooms/${roomId}`);
    set({ isLoading: false });
    if (response.success && response.data) {
      set({ currentRoom: response.data });
      return response.data;
    }
    return null;
  },

  fetchSchedule: async (roomId: string, date?: string) => {
    set({ isLoading: true });
    const requestDate = date || get().selectedDate;
    const response = await apiClient.get<{ roomId: string; date: string; slots: TimeSlot[] }>(
      `/rooms/${roomId}/schedule?date=${requestDate}`
    );
    if (response.success && response.data) {
      set({ schedule: response.data });
    }
    set({ isLoading: false });
  },

  selectSlot: (slotId: string) => {
    set((state) => {
      const slots = state.selectedSlots;
      if (slots.includes(slotId)) {
        return { selectedSlots: slots.filter(id => id !== slotId) };
      }
      return { selectedSlots: [...slots, slotId] };
    });
  },

  toggleSlotSelection: (slot: TimeSlot) => {
    if (slot.status !== 'available') return;
    set((state) => {
      const slots = state.selectedSlots;
      const slotId = typeof slot === 'string' ? slot : slot.id;
      if (slots.includes(slotId)) {
        return { selectedSlots: slots.filter(id => id !== slotId) };
      }
      return { selectedSlots: [...slots, slotId] };
    });
  },

  clearSelectedSlots: () => {
    set({ selectedSlots: [], bookingResult: null });
  },

  setSelectedDate: (date: string) => {
    set({ selectedDate: date, selectedSlots: [], bookingResult: null });
  },

  createBooking: async (roomId: string, data: BookRequest) => {
    set({ isLoading: true });
    const response = await apiClient.post<BookResponse>(`/rooms/${roomId}/book`, data);
    set({ isLoading: false });
    
    if (response.success && response.data) {
      set({ bookingResult: response.data, selectedSlots: [] });
      return { success: true, data: response.data };
    }
    return { success: false, error: response.error };
  },

  cancelBooking: async (bookingId: string, slotIds?: string[]) => {
    set({ isLoading: true });
    const body = slotIds ? { slotIds } : {};
    const response = await apiClient.delete<CancelBookingResponse>(`/bookings/${bookingId}`, { body: JSON.stringify(body) });
    set({ isLoading: false });
    
    if (response.success && response.data) {
      return { success: true, data: response.data };
    }
    return { success: false, error: response.error };
  },

  fetchMyBookings: async () => {
    set({ isLoading: true });
    const response = await apiClient.get<{ bookings: Booking[] }>('/bookings/my');
    if (response.success && response.data) {
      set({ myBookings: response.data.bookings });
    }
    set({ isLoading: false });
  },

  fetchAllBookings: async (filters?: any) => {
    set({ isLoading: true });
    const params = new URLSearchParams(filters || {}).toString();
    const response = await apiClient.get<{ bookings: Booking[] }>(`/bookings?${params}`);
    if (response.success && response.data) {
      set({ allBookings: response.data.bookings });
    }
    set({ isLoading: false });
  },

  fetchQuotaPool: async (departmentId: string) => {
    set({ isLoading: true });
    const response = await apiClient.get<QuotaPool>(`/quota/${departmentId}`);
    if (response.success && response.data) {
      set({ quotaPool: response.data });
    }
    set({ isLoading: false });
  },

  fetchAllQuotaPools: async () => {
    set({ isLoading: true });
    const response = await apiClient.get<{ quotas: QuotaPool[] }>('/quota');
    if (response.success && response.data) {
      set({ allQuotaPools: response.data.quotas, quotaPools: response.data.quotas });
    }
    set({ isLoading: false });
  },

  fetchQuotaHistory: async (departmentId: string) => {
    set({ isLoading: true });
    const response = await apiClient.get<{ history: any[] }>(`/quota/${departmentId}/history`);
    if (response.success && response.data) {
      set({ quotaHistory: response.data.history });
    }
    set({ isLoading: false });
  },

  adjustQuota: async (departmentId: string, data: { amount: number; reason: string }) => {
    set({ isLoading: true });
    const response = await apiClient.post(`/quota/${departmentId}/adjust`, data);
    set({ isLoading: false });
    
    if (response.success) {
      return { success: true };
    }
    return { success: false, error: response.error };
  },

  allocateQuota: async (departmentId: string, amount: number, period: string) => {
    set({ isLoading: true });
    const response = await apiClient.post(`/quota/${departmentId}/allocate`, { amount, period });
    set({ isLoading: false });
    
    if (response.success) {
      return { success: true };
    }
    return { success: false, error: response.error };
  },

  fetchEquipment: async () => {
    set({ isLoading: true });
    const response = await apiClient.get<{ equipment: Equipment[] }>('/equipment');
    if (response.success && response.data) {
      set({ equipment: response.data.equipment });
    }
    set({ isLoading: false });
  },

  fetchEquipmentBorrows: async () => {
    set({ isLoading: true });
    const response = await apiClient.get<{ borrows: EquipmentBorrow[] }>('/equipment/borrows');
    if (response.success && response.data) {
      set({ equipmentBorrows: response.data.borrows });
    }
    set({ isLoading: false });
  },

  fetchBorrowRecords: async () => {
    set({ isLoading: true });
    const response = await apiClient.get<{ records: BorrowRecord[] }>('/equipment/records');
    if (response.success && response.data) {
      set({ borrowRecords: response.data.records });
    }
    set({ isLoading: false });
  },

  borrowEquipment: async (equipmentId: string, data: any) => {
    set({ isLoading: true });
    const response = await apiClient.post(`/equipment/${equipmentId}/borrow`, data);
    set({ isLoading: false });
    
    if (response.success) {
      return { success: true };
    }
    return { success: false, error: response.error };
  },

  returnEquipment: async (equipmentId: string, data: any) => {
    set({ isLoading: true });
    const response = await apiClient.post(`/equipment/${equipmentId}/return`, data);
    set({ isLoading: false });
    
    if (response.success) {
      return { success: true };
    }
    return { success: false, error: response.error };
  },

  createRoom: async (room: Partial<Room>) => {
    set({ isLoading: true });
    const response = await apiClient.post<Room>('/rooms', room);
    set({ isLoading: false });
    
    if (response.success) {
      return { success: true };
    }
    return { success: false, error: response.error };
  },

  updateRoom: async (roomId: string, room: Partial<Room>) => {
    set({ isLoading: true });
    const response = await apiClient.put<Room>(`/rooms/${roomId}`, room);
    set({ isLoading: false });
    
    if (response.success) {
      return { success: true };
    }
    return { success: false, error: response.error };
  },

  deleteRoom: async (roomId: string) => {
    set({ isLoading: true });
    const response = await apiClient.delete(`/rooms/${roomId}`);
    set({ isLoading: false });
    
    if (response.success) {
      return { success: true };
    }
    return { success: false, error: response.error };
  },

  fetchStatistics: async (params?: any) => {
    set({ isLoading: true });
    const queryParams = new URLSearchParams(params || {}).toString();
    const response = await apiClient.get<StatisticsData>(`/statistics?${queryParams}`);
    if (response.success && response.data) {
      set({ statistics: response.data });
    }
    set({ isLoading: false });
  },

  setCurrentRoom: (room: Room | null) => {
    set({ currentRoom: room });
  },

  setSelectedBooking: (booking: Booking | null) => {
    set({ selectedBooking: booking });
  },

  clearBookingResult: () => {
    set({ bookingResult: null });
  },
}));
