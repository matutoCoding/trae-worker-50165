import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Building2, 
  Calendar, 
  Wallet, 
  Clock, 
  TrendingUp, 
  Users,
  ArrowRight,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useBookingStore } from '../store/useBookingStore';

export default function Home() {
  const { user } = useAuthStore();
  const { 
    rooms, 
    myBookings, 
    quotaPool, 
    fetchRooms, 
    fetchMyBookings, 
    fetchQuotaPool,
    isLoading 
  } = useBookingStore();
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    fetchRooms();
    fetchMyBookings();
    if (user?.departmentId) {
      fetchQuotaPool(user.departmentId);
    }
  }, [fetchRooms, fetchMyBookings, fetchQuotaPool, user?.departmentId]);

  useEffect(() => {
    const activeBookings = myBookings.filter(b => b.status === 'active').length;
    const totalHours = myBookings
      .filter(b => b.status === 'active')
      .reduce((sum, b) => sum + b.slotCount, 0);
    const cancelledBookings = myBookings.filter(b => b.status === 'cancelled').length;

    setStats({
      totalRooms: rooms.length,
      activeBookings,
      totalHours,
      cancelledBookings
    });
  }, [rooms, myBookings]);

  const availableRooms = rooms.filter(r => r.status === 'available');
  const upcomingBookings = myBookings
    .filter(b => b.status === 'active')
    .sort((a, b) => new Date(a.bookingDate).getTime() - new Date(b.bookingDate).getTime())
    .slice(0, 3);

  const statCards = [
    { label: '可用研讨间', value: stats?.totalRooms || 0, icon: Building2, color: 'from-blue-500 to-blue-600', bg: 'bg-blue-50' },
    { label: '活跃预约', value: stats?.activeBookings || 0, icon: Calendar, color: 'from-emerald-500 to-emerald-600', bg: 'bg-emerald-50' },
    { label: '累计使用', value: `${stats?.totalHours || 0} 小时`, icon: Clock, color: 'from-amber-500 to-orange-600', bg: 'bg-amber-50' },
    { label: '剩余额度', value: quotaPool?.remainingQuota || 0, icon: Wallet, color: 'from-purple-500 to-indigo-600', bg: 'bg-purple-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-800 to-blue-900 rounded-2xl p-8 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        <div className="relative z-10">
          <h2 className="text-2xl font-serif font-bold mb-2">
            欢迎回来，{user?.name}
          </h2>
          <p className="text-blue-200 mb-6">
            今天是 {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
          </p>
          <div className="flex flex-wrap gap-4">
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-blue-900 font-semibold rounded-xl hover:bg-blue-50 transition-colors shadow-lg"
            >
              立即预约
              <ArrowRight size={18} />
            </Link>
            <Link
              to="/my-bookings"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 text-white font-semibold rounded-xl hover:bg-white/20 transition-colors border border-white/20"
            >
              查看我的预约
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <div
              key={index}
              className={`${card.bg} rounded-2xl p-6 transition-transform hover:scale-[1.02] hover:shadow-lg`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`w-12 h-12 bg-gradient-to-br ${card.color} rounded-xl flex items-center justify-center shadow-lg`}>
                  <Icon size={24} className="text-white" />
                </div>
                <TrendingUp size={20} className="text-slate-400" />
              </div>
              <p className="text-3xl font-bold text-slate-800 mb-1">{card.value}</p>
              <p className="text-sm text-slate-500">{card.label}</p>
            </div>
          );
        })}
      </div>

      {quotaPool && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Wallet size={20} className="text-blue-600" />
              院系额度使用情况
            </h3>
            <span className="text-sm text-slate-500">{quotaPool.departmentName}</span>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-600">已使用</span>
              <span className="font-medium text-slate-800">{quotaPool.usedQuota} / {quotaPool.totalQuota} 小时</span>
            </div>
            <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  quotaPool.usedQuota / quotaPool.totalQuota > 0.8
                    ? 'bg-gradient-to-r from-red-500 to-orange-500'
                    : 'bg-gradient-to-r from-blue-500 to-blue-600'
                }`}
                style={{ width: `${Math.min((quotaPool.usedQuota / quotaPool.totalQuota) * 100, 100)}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">使用率</span>
              <span className={`font-medium ${
                quotaPool.usedQuota / quotaPool.totalQuota > 0.8 ? 'text-red-600' : 'text-blue-600'
              }`}>
                {((quotaPool.usedQuota / quotaPool.totalQuota) * 100).toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Building2 size={20} className="text-blue-600" />
              可用研讨间
            </h3>
            <Link to="/rooms" className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1">
              查看全部 <ArrowRight size={14} />
            </Link>
          </div>
          <div className="space-y-3">
            {availableRooms.slice(0, 4).map(room => (
              <Link
                key={room.id}
                to={`/rooms/${room.id}`}
                className="flex items-center justify-between p-4 rounded-xl bg-slate-50 hover:bg-blue-50 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-blue-200 rounded-lg flex items-center justify-center">
                    <Users size={18} className="text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-800 group-hover:text-blue-700">{room.name}</p>
                    <p className="text-xs text-slate-500">{room.location} · {room.capacity}人</p>
                  </div>
                </div>
                <CheckCircle2 size={20} className="text-emerald-500" />
              </Link>
            ))}
            {availableRooms.length === 0 && (
              <div className="text-center py-8 text-slate-400">
                <XCircle size={40} className="mx-auto mb-2" />
                <p>暂无可用研讨间</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Calendar size={20} className="text-blue-600" />
              近期预约
            </h3>
            <Link to="/my-bookings" className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1">
              查看全部 <ArrowRight size={14} />
            </Link>
          </div>
          <div className="space-y-3">
            {upcomingBookings.map(booking => (
              <div
                key={booking.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-100"
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-medium text-slate-800">{booking.roomName}</p>
                    <p className="text-xs text-slate-500">
                      {booking.bookingDate} {booking.startTime} - {booking.endTime}
                    </p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    booking.status === 'active'
                      ? 'bg-emerald-100 text-emerald-700'
                      : booking.status === 'cancelled'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-slate-100 text-slate-700'
                  }`}>
                    {booking.status === 'active' ? '已确认' : booking.status === 'cancelled' ? '已取消' : '已完成'}
                  </span>
                </div>
                {booking.isMerged && (
                  <span className="inline-flex items-center gap-1 text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                    <Clock size={12} />
                    合并时段 · {booking.slotCount}小时
                  </span>
                )}
              </div>
            ))}
            {upcomingBookings.length === 0 && (
              <div className="text-center py-8 text-slate-400">
                <Calendar size={40} className="mx-auto mb-2 opacity-50" />
                <p>暂无预约记录</p>
                <Link to="/rooms" className="text-blue-600 text-sm hover:underline">
                  去预约研讨间
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
