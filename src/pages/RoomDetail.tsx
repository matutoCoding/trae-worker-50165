import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ChevronLeft, 
  ChevronRight, 
  MapPin, 
  Users, 
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  Calendar as CalendarIcon,
  Monitor,
  Wifi,
  Coffee,
  Info,
  Wrench
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useBookingStore } from '../store/useBookingStore';
import { Room, TimeSlot, Booking } from '../../shared/types';
import { format, addDays, startOfWeek, isSameDay } from 'date-fns';
import { zhCN } from 'date-fns/locale';

export default function RoomDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { 
    currentRoom, 
    schedule, 
    selectedSlots, 
    bookingResult,
    fetchRoomById, 
    fetchSchedule, 
    toggleSlotSelection,
    createBooking,
    clearSelectedSlots,
    isLoading 
  } = useBookingStore();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    if (id) {
      fetchRoomById(id);
      const dateStr = format(currentDate, 'yyyy-MM-dd');
      fetchSchedule(id, dateStr);
    }
  }, [id, currentDate, fetchRoomById, fetchSchedule]);

  const weekDays = Array.from({ length: 7 }, (_, i) => 
    addDays(startOfWeek(currentDate, { weekStartsOn: 1 }), i)
  );

  const handlePrevWeek = () => {
    setCurrentDate(addDays(currentDate, -7));
  };

  const handleNextWeek = () => {
    setCurrentDate(addDays(currentDate, 7));
  };

  const handleDateClick = (date: Date) => {
    setCurrentDate(date);
    if (id) {
      const dateStr = format(date, 'yyyy-MM-dd');
      fetchSchedule(id, dateStr);
    }
    clearSelectedSlots();
  };

  const getSlotObject = (slotId: string): TimeSlot | undefined => {
    return schedule?.slots.find(s => s.id === slotId);
  };

  const getSlotStatusColor = (slot: TimeSlot) => {
    if (slot.status === 'booked') {
      if (slot.userId === user?.id) {
        return 'bg-blue-500 text-white border-blue-500';
      }
      return 'bg-slate-200 text-slate-400 border-slate-200 cursor-not-allowed';
    }
    if (slot.status === 'maintenance') {
      return 'bg-amber-100 text-amber-600 border-amber-200 cursor-not-allowed';
    }
    if (selectedSlots.includes(slot.id)) {
      return 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-300';
    }
    return 'bg-white text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-blue-50 cursor-pointer';
  };

  const selectedSlotObjects = selectedSlots.map(id => getSlotObject(id)).filter(Boolean) as TimeSlot[];
  const sortedSelectedSlots = [...selectedSlotObjects].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const totalHours = selectedSlots.length;
  const selectedStart = sortedSelectedSlots.length > 0 ? sortedSelectedSlots[0].startTime : '';
  const selectedEnd = sortedSelectedSlots.length > 0 ? sortedSelectedSlots[sortedSelectedSlots.length - 1].endTime : '';
  const isMerged = selectedSlots.length > 1;

  const isConsecutive = (() => {
    if (sortedSelectedSlots.length <= 1) return true;
    for (let i = 1; i < sortedSelectedSlots.length; i++) {
      if (sortedSelectedSlots[i - 1].endTime !== sortedSelectedSlots[i].startTime) {
        return false;
      }
    }
    return true;
  })();

  const isMaintenance = currentRoom?.status === 'maintenance';

  const handleConfirmBooking = async () => {
    if (!user?.departmentId) {
      setBookingError('您的账号未关联院系信息，无法预约');
      return;
    }

    if (isMaintenance) {
      setBookingError('研讨间维护中，无法预约');
      return;
    }

    if (!isConsecutive) {
      setBookingError('请选择连续的时段，不连续的时段需要分开预约');
      return;
    }

    const result = await createBooking(
      id!,
      { date: format(currentDate, 'yyyy-MM-dd'), slots: selectedSlots }
    );

    setShowConfirmModal(false);
    
    if (result.success) {
      setShowSuccessModal(true);
      clearSelectedSlots();
    } else {
      setBookingError(result.error || '预约失败');
    }
  };

  const getFacilityIcon = (facility: string) => {
    switch (facility) {
      case '投影仪': return Monitor;
      case '白板': return null;
      case '视频会议': return Wifi;
      case '音响': return null;
      case '饮水机': return Coffee;
      default: return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          to="/rooms"
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <ChevronLeft size={20} />
        </Link>
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-xl font-serif font-semibold text-slate-800">
              {currentRoom?.name || '加载中...'}
            </h1>
            <p className="text-sm text-slate-500">{currentRoom?.location}</p>
          </div>
          {isMaintenance && (
            <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-sm font-medium">
              <Wrench size={14} />
              维护中
            </span>
          )}
        </div>
      </div>

      {isMaintenance && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle size={20} className="text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-amber-800">研讨间维护中</p>
            <p className="text-sm text-amber-600">该研讨间目前处于维护状态，暂时无法预约，请选择其他研讨间</p>
          </div>
        </div>
      )}

      {currentRoom && (
        <div className={`rounded-2xl p-6 text-white ${
          isMaintenance 
            ? 'bg-gradient-to-r from-slate-600 to-amber-700' 
            : 'bg-gradient-to-r from-slate-800 to-blue-900'
        }`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Users size={18} className="text-blue-300" />
                <span>容纳 {currentRoom.capacity} 人</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock size={18} className="text-blue-300" />
                <span>开放时间 {currentRoom.openTime} - {currentRoom.closeTime}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {currentRoom.equipment.map((eq, idx) => {
                const Icon = getFacilityIcon(eq);
                return (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-white/10 rounded-full text-sm"
                  >
                    {Icon && <Icon size={14} />}
                    {eq}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <CalendarIcon size={20} className="text-blue-600" />
            选择预约日期
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevWeek}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <span className="font-medium text-slate-700 min-w-40 text-center">
              {format(currentDate, 'yyyy年M月', { locale: zhCN })}
            </span>
            <button
              onClick={handleNextWeek}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 mb-6">
          {['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map(day => (
            <div
              key={day}
              className="text-center text-sm font-medium text-slate-500 py-2"
            >
              {day}
            </div>
          ))}
          {weekDays.map(date => {
            const isToday = isSameDay(date, new Date());
            const isSelected = isSameDay(date, currentDate);
            const isPast = date < new Date() && !isSameDay(date, new Date());
            
            return (
              <button
                key={date.toISOString()}
                onClick={() => !isPast && handleDateClick(date)}
                disabled={isPast || isMaintenance}
                className={`py-3 rounded-xl transition-all text-center ${
                  isSelected
                    ? 'bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-lg'
                    : isPast || isMaintenance
                    ? 'text-slate-300 cursor-not-allowed'
                    : isToday
                    ? 'bg-blue-50 text-blue-600 font-semibold hover:bg-blue-100'
                    : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                <div className="text-lg font-semibold">
                  {format(date, 'd')}
                </div>
                {isToday && !isSelected && !isPast && !isMaintenance && (
                  <div className="text-xs mt-1">今天</div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mb-4">
          <h4 className="text-sm font-medium text-slate-600 mb-3 flex items-center gap-2">
            <Clock size={16} className="text-blue-600" />
            选择时段（请选择连续时段，系统将自动合并为一次预约）
          </h4>
          
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-2">
            {schedule?.slots?.map((slot: TimeSlot) => (
              <button
                key={slot.id}
                onClick={() => {
                  if (slot.status === 'available') {
                    toggleSlotSelection(slot);
                  }
                }}
                disabled={slot.status !== 'available'}
                className={`p-3 rounded-xl border-2 text-sm font-medium transition-all ${
                  getSlotStatusColor(slot)
                }`}
              >
                <div className="text-xs">{slot.startTime}</div>
                <div className="text-xs opacity-70">-{slot.endTime}</div>
                {slot.isMerged && (
                  <div className="text-[10px] mt-1">合并</div>
                )}
                {slot.status === 'maintenance' && (
                  <div className="text-[10px] mt-1">维护</div>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 mt-6 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-sm">
            <div className="w-4 h-4 bg-slate-200 rounded"></div>
            <span className="text-slate-500">已预约</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <div className="w-4 h-4 bg-white border border-slate-200 rounded"></div>
            <span className="text-slate-500">可预约</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <div className="w-4 h-4 bg-blue-600 rounded"></div>
            <span className="text-slate-500">已选中</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <div className="w-4 h-4 bg-amber-100 rounded"></div>
            <span className="text-slate-500">维护中</span>
          </div>
        </div>
      </div>

      {selectedSlots.length > 0 && !isMaintenance && (
        <div className={`rounded-2xl p-6 border sticky bottom-6 z-20 ${
          isConsecutive 
            ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200' 
            : 'bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200'
        }`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h4 className="font-semibold text-slate-800 mb-1 flex items-center gap-2">
                已选择时段
                {isMerged && isConsecutive && (
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                    合并预约
                  </span>
                )}
                {!isConsecutive && (
                  <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <AlertCircle size={12} />
                    时段不连续
                  </span>
                )}
              </h4>
              <p className="text-sm text-slate-600">
                {format(currentDate, 'yyyy年M月d日')} {selectedStart} - {selectedEnd}
                <span className="ml-2 font-medium text-blue-600">
                  共 {totalHours} 小时
                </span>
              </p>
              {isMerged && isConsecutive && (
                <p className="text-xs text-blue-600 mt-2 flex items-center gap-1">
                  <Info size={14} />
                  系统将自动合并相邻时段为一次连续预约
                </p>
              )}
              {!isConsecutive && (
                <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                  <AlertCircle size={14} />
                  当前选择的时段不连续，请选择连续时段或分多次预约
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={clearSelectedSlots}
                className="px-6 py-3 text-slate-600 hover:bg-white rounded-xl transition-colors font-medium"
              >
                清空
              </button>
              <button
                onClick={() => setShowConfirmModal(true)}
                disabled={!isConsecutive || isLoading}
                className={`px-8 py-3 font-semibold rounded-xl shadow-lg transition-all active:scale-[0.98] ${
                  isConsecutive && !isLoading
                    ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                确认预约
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirmModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-xl font-semibold text-slate-800 mb-4">确认预约</h3>
            <div className="space-y-3 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">研讨间</span>
                <span className="font-medium text-slate-800">{currentRoom?.name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">日期</span>
                <span className="font-medium text-slate-800">
                  {format(currentDate, 'yyyy年M月d日')}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">时段</span>
                <span className="font-medium text-slate-800">
                  {selectedStart} - {selectedEnd}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">时长</span>
                <span className="font-medium text-blue-600">{totalHours} 小时</span>
              </div>
              {isMerged && (
                <div className="p-3 bg-blue-50 rounded-xl text-sm text-blue-700 flex items-start gap-2">
                  <Info size={16} className="flex-shrink-0 mt-0.5" />
                  <span>本次预约包含 {selectedSlots.length} 个相邻时段，系统将合并为一条预约记录</span>
                </div>
              )}
            </div>
            {bookingError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 mb-4">
                {bookingError}
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowConfirmModal(false);
                  setBookingError('');
                }}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleConfirmBooking}
                disabled={isLoading}
                className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50"
              >
                {isLoading ? '提交中...' : '确认预约'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl text-center">
            <div className="w-20 h-20 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 size={40} className="text-white" />
            </div>
            <h3 className="text-2xl font-semibold text-slate-800 mb-2">预约成功！</h3>
            <p className="text-slate-500 mb-6">
              {bookingResult && (
                <>
                  预约编号：{bookingResult.bookingId}<br />
                  {isMerged && (
                    <span className="text-blue-600">相邻时段已自动合并</span>
                  )}
                </>
              )}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowSuccessModal(false)}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition-colors"
              >
                继续预约
              </button>
              <button
                onClick={() => {
                  setShowSuccessModal(false);
                  navigate('/my-bookings');
                }}
                className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all flex items-center justify-center gap-2"
              >
                查看预约 <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {bookingError && !showConfirmModal && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle size={20} className="text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-red-800">预约失败</p>
            <p className="text-sm text-red-600">{bookingError}</p>
          </div>
          <button
            onClick={() => setBookingError('')}
            className="ml-auto text-red-400 hover:text-red-600"
          >
            <XCircle size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
