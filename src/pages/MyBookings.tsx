import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Users,
  XCircle,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Scissors,
  Building2,
  ArrowRight
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useBookingStore } from '../store/useBookingStore';
import { Booking } from '../../shared/types';
import { format } from 'date-fns';

export default function MyBookings() {
  const { user } = useAuthStore();
  const { 
    myBookings, 
    fetchMyBookings, 
    cancelBooking,
    isLoading 
  } = useBookingStore();
  const [activeTab, setActiveTab] = useState<'active' | 'cancelled' | 'completed'>('active');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [expandedBooking, setExpandedBooking] = useState<string | null>(null);
  const [cancelType, setCancelType] = useState<'all' | 'partial'>('all');
  const [partialStartTime, setPartialStartTime] = useState('');
  const [partialEndTime, setPartialEndTime] = useState('');
  const [cancelSuccess, setCancelSuccess] = useState(false);
  const [cancelError, setCancelError] = useState('');

  useEffect(() => {
    fetchMyBookings();
  }, [fetchMyBookings]);

  const filteredBookings = myBookings.filter(b => b.status === activeTab);

  const handleCancelClick = (booking: Booking) => {
    setSelectedBooking(booking);
    setShowCancelModal(true);
    setCancelType('all');
    setPartialStartTime('');
    setPartialEndTime('');
    setCancelError('');
    setCancelSuccess(false);
  };

  const handleConfirmCancel = async () => {
    if (!selectedBooking) return;

    let result;
    if (cancelType === 'partial' && partialStartTime && partialEndTime) {
      const startHour = parseInt(partialStartTime.split(':')[0]);
      const endHour = parseInt(partialEndTime.split(':')[0]);

      if (endHour <= startHour) {
        setCancelError('结束时间必须晚于开始时间');
        return;
      }

      const allSlotIds = selectedBooking.mergedFromIds || [];
      const slotsToCancel = allSlotIds.filter((slotId: string) => {
        const parts = slotId.split('_');
        const hourStr = parts[parts.length - 1];
        const slotHour = parseInt(hourStr);
        const slotStartTime = `${hourStr.padStart(2, '0')}:00`;
        return slotStartTime >= partialStartTime && slotStartTime < partialEndTime;
      });
      
      if (slotsToCancel.length === 0) {
        setCancelError('请选择有效的时段范围');
        return;
      }
      
      result = await cancelBooking(selectedBooking.id, slotsToCancel);
    } else {
      result = await cancelBooking(selectedBooking.id);
    }

    if (result.success) {
      setCancelSuccess(true);
      setShowCancelModal(false);
      fetchMyBookings();
    } else {
      setCancelError(result.error || '取消失败');
    }
  };

  const generateStartTimeOptions = (booking: Booking) => {
    const start = parseInt(booking.startTime.split(':')[0]);
    const end = parseInt(booking.endTime.split(':')[0]);
    const options = [];
    for (let i = start; i < end; i++) {
      options.push(`${i.toString().padStart(2, '0')}:00`);
    }
    return options;
  };

  const generateEndTimeOptions = (booking: Booking, afterStart: string) => {
    const start = afterStart ? parseInt(afterStart.split(':')[0]) + 1 : parseInt(booking.startTime.split(':')[0]) + 1;
    const end = parseInt(booking.endTime.split(':')[0]);
    const options = [];
    for (let i = start; i <= end; i++) {
      options.push(`${i.toString().padStart(2, '0')}:00`);
    }
    return options;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-emerald-100 text-emerald-700';
      case 'cancelled':
        return 'bg-red-100 text-red-700';
      case 'completed':
        return 'bg-slate-100 text-slate-700';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active': return '已确认';
      case 'cancelled': return '已取消';
      case 'completed': return '已完成';
      default: return status;
    }
  };

  const tabs = [
    { key: 'active' as const, label: '进行中', count: myBookings.filter(b => b.status === 'active').length },
    { key: 'cancelled' as const, label: '已取消', count: myBookings.filter(b => b.status === 'cancelled').length },
    { key: 'completed' as const, label: '已完成', count: myBookings.filter(b => b.status === 'completed').length },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-slate-800">我的预约</h2>
          <Link
            to="/rooms"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors"
          >
            新增预约 <ArrowRight size={14} />
          </Link>
        </div>

        <div className="flex gap-2">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-6 py-3 rounded-xl font-medium transition-all ${
                activeTab === tab.key
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
              <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
                activeTab === tab.key
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-slate-500'
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {cancelSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3">
          <CheckCircle2 size={20} className="text-emerald-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-emerald-800">取消成功</p>
            <p className="text-sm text-emerald-600">预约已取消，额度已返还</p>
          </div>
          <button
            onClick={() => setCancelSuccess(false)}
            className="ml-auto text-emerald-400 hover:text-emerald-600"
          >
            <XCircle size={18} />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 animate-pulse">
              <div className="h-6 bg-slate-200 rounded w-1/3 mb-4"></div>
              <div className="h-4 bg-slate-200 rounded w-1/2 mb-2"></div>
              <div className="h-4 bg-slate-200 rounded w-1/4"></div>
            </div>
          ))}
        </div>
      ) : filteredBookings.length > 0 ? (
        <div className="space-y-4">
          {filteredBookings.map((booking: Booking) => {
            const isExpanded = expandedBooking === booking.id;
            const timeOptions = generateStartTimeOptions(booking);

            return (
              <div
                key={booking.id}
                className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="p-6">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <h3 className="text-lg font-semibold text-slate-800">
                          {booking.roomName}
                        </h3>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusBadge(booking.status)}`}>
                          {getStatusText(booking.status)}
                        </span>
                        {booking.isMerged && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded-full">
                            <Clock size={12} />
                            合并时段
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                        <div className="flex items-center gap-2 text-slate-600">
                          <Calendar size={16} className="text-slate-400" />
                          {booking.bookingDate}
                        </div>
                        <div className="flex items-center gap-2 text-slate-600">
                          <Clock size={16} className="text-slate-400" />
                          {booking.startTime} - {booking.endTime}
                        </div>
                        <div className="flex items-center gap-2 text-slate-600">
                          <Users size={16} className="text-slate-400" />
                          {booking.attendees || 0} 人
                        </div>
                        <div className="flex items-center gap-2 text-slate-600">
                          <MapPin size={16} className="text-slate-400" />
                          时长 {booking.slotCount} 小时
                        </div>
                      </div>
                      {booking.purpose && (
                        <p className="mt-3 text-sm text-slate-500">
                          用途：{booking.purpose}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {booking.status === 'active' && (
                        <button
                          onClick={() => handleCancelClick(booking)}
                          className="px-4 py-2 text-red-600 border border-red-200 hover:bg-red-50 rounded-xl text-sm font-medium transition-colors"
                        >
                          取消预约
                        </button>
                      )}
                      {booking.slotCount > 1 && (
                        <button
                          onClick={() => setExpandedBooking(isExpanded ? null : booking.id)}
                          className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                        >
                          {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {isExpanded && booking.slotCount > 1 && (
                  <div className="border-t border-slate-100 p-6 bg-slate-50">
                    <h4 className="font-medium text-slate-700 mb-3 flex items-center gap-2">
                      <Info size={16} className="text-blue-500" />
                      时段详情（共 {booking.slotCount} 个时段）
                    </h4>
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                      {timeOptions.map((time, idx) => (
                        <div
                          key={time}
                          className="p-2 bg-white border border-slate-200 rounded-lg text-center text-sm text-slate-700"
                        >
                          {time}
                          <div className="text-xs text-slate-400">
                            {(idx + 1 < timeOptions.length) ? `-${timeOptions[idx + 1]}` : `-${parseInt(time.split(':')[0]) + 1}:00`}
                          </div>
                        </div>
                      ))}
                    </div>
                    {booking.status === 'active' && (
                      <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                        <p className="text-sm text-amber-700 flex items-start gap-2">
                          <Scissors size={16} className="flex-shrink-0 mt-0.5" />
                          <span>
                            这是一个合并时段预约。如果只需要取消部分时段，系统将自动拆分剩余时段为独立预约。
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
          <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Calendar size={32} className="text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-700 mb-2">
            {activeTab === 'active' ? '暂无进行中的预约' : 
             activeTab === 'cancelled' ? '暂无已取消的预约' : '暂无已完成的预约'}
          </h3>
          <p className="text-slate-500 mb-6">
            {activeTab === 'active' ? '去预约一个研讨间吧' : '您的预约记录将显示在这里'}
          </p>
          {activeTab === 'active' && (
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 transition-all"
            >
              <Building2 size={18} />
              浏览研讨间
            </Link>
          )}
        </div>
      )}

      {showCancelModal && selectedBooking && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                <AlertTriangle size={20} className="text-red-500" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-slate-800">取消预约</h3>
                <p className="text-sm text-slate-500">确认要取消此预约吗？</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl mb-6">
              <p className="font-medium text-slate-800 mb-1">{selectedBooking.roomName}</p>
              <p className="text-sm text-slate-600">
                {selectedBooking.bookingDate} {selectedBooking.startTime} - {selectedBooking.endTime}
              </p>
              <p className="text-sm text-slate-500 mt-1">
                时长：{selectedBooking.slotCount} 小时
                {selectedBooking.isMerged && '（合并时段）'}
              </p>
            </div>

            {selectedBooking.slotCount > 1 && (
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-3">
                  取消方式
                </label>
                <div className="space-y-2">
                  <label className="flex items-center p-4 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="radio"
                      name="cancelType"
                      value="all"
                      checked={cancelType === 'all'}
                      onChange={() => setCancelType('all')}
                      className="w-4 h-4 text-blue-600"
                    />
                    <div className="ml-3">
                      <p className="font-medium text-slate-800">取消全部时段</p>
                      <p className="text-sm text-slate-500">取消整个预约，返还全部额度</p>
                    </div>
                  </label>
                  <label className="flex items-center p-4 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="radio"
                      name="cancelType"
                      value="partial"
                      checked={cancelType === 'partial'}
                      onChange={() => setCancelType('partial')}
                      className="w-4 h-4 text-blue-600"
                    />
                    <div className="ml-3">
                      <p className="font-medium text-slate-800">取消部分时段</p>
                      <p className="text-sm text-slate-500">选择时间段取消，剩余时段将被拆分保留</p>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {cancelType === 'partial' && selectedBooking.slotCount > 1 && (
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    取消开始时间
                  </label>
                  <select
                    value={partialStartTime}
                    onChange={(e) => {
                      setPartialStartTime(e.target.value);
                      if (e.target.value >= partialEndTime) {
                        setPartialEndTime('');
                      }
                    }}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">选择时间</option>
                    {generateStartTimeOptions(selectedBooking).map(time => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    取消结束时间
                  </label>
                  <select
                    value={partialEndTime}
                    onChange={(e) => setPartialEndTime(e.target.value)}
                    disabled={!partialStartTime}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-50 disabled:text-slate-400"
                  >
                    <option value="">选择时间</option>
                    {generateEndTimeOptions(selectedBooking, partialStartTime).map(time => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {cancelError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 mb-4">
                {cancelError}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelError('');
                }}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition-colors"
              >
                再想想
              </button>
              <button
                onClick={handleConfirmCancel}
                disabled={isLoading || (cancelType === 'partial' && (!partialStartTime || !partialEndTime))}
                className="flex-1 py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {isLoading ? '处理中...' : '确认取消'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
