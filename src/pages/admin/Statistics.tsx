import { useEffect, useState } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  Calendar,
  Users,
  Building2,
  Wallet,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Download
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useBookingStore } from '../../store/useBookingStore';

export default function Statistics() {
  const { user } = useAuthStore();
  const { 
    statistics, 
    fetchStatistics,
    isLoading 
  } = useBookingStore();
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'quarter'>('month');

  useEffect(() => {
    fetchStatistics({ timeRange, departmentId: user?.departmentId });
  }, [fetchStatistics, timeRange, user?.departmentId]);

  const statCards = statistics ? [
    {
      label: '总预约次数',
      value: statistics.totalBookings,
      change: '+12.5%',
      trend: 'up',
      icon: Calendar,
      color: 'from-blue-500 to-blue-600',
      bg: 'bg-blue-50'
    },
    {
      label: '使用总时长',
      value: `${statistics.totalHours} 小时`,
      change: '+8.3%',
      trend: 'up',
      icon: Clock,
      color: 'from-emerald-500 to-emerald-600',
      bg: 'bg-emerald-50'
    },
    {
      label: '活跃用户数',
      value: statistics.activeUsers?.length || 0,
      change: '+15.2%',
      trend: 'up',
      icon: Users,
      color: 'from-amber-500 to-orange-600',
      bg: 'bg-amber-50'
    },
    {
      label: '额度使用率',
      value: `${statistics.quotaUsageRate}%`,
      change: statistics.quotaUsageRate > 80 ? '+5.1%' : '-2.3%',
      trend: statistics.quotaUsageRate > 80 ? 'up' : 'down',
      icon: Wallet,
      color: 'from-purple-500 to-indigo-600',
      bg: 'bg-purple-50'
    },
  ] : [];

  const timeRangeOptions = [
    { key: 'week' as const, label: '本周' },
    { key: 'month' as const, label: '本月' },
    { key: 'quarter' as const, label: '本季度' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <BarChart3 size={20} className="text-blue-600" />
            {user?.role === 'system_admin' ? '全院统计分析' : '本院系统计分析'}
          </h2>
          <div className="flex items-center gap-2">
            {timeRangeOptions.map(option => (
              <button
                key={option.key}
                onClick={() => setTimeRange(option.key)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  timeRange === option.key
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {option.label}
              </button>
            ))}
            <button className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors flex items-center gap-2">
              <Download size={14} />
              导出报表
            </button>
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
                <div className={`inline-flex items-center gap-1 text-sm font-medium ${
                  card.trend === 'up' ? 'text-emerald-600' : 'text-red-600'
                }`}>
                  {card.trend === 'up' ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                  {card.change}
                </div>
              </div>
              <p className="text-3xl font-bold text-slate-800 mb-1">{card.value}</p>
              <p className="text-sm text-slate-500">{card.label}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {statistics?.roomUsage && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h3 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
              <Building2 size={18} className="text-blue-600" />
              研讨间使用排行
            </h3>
            <div className="space-y-4">
              {statistics.roomUsage.map((room: any, index: number) => (
                <div key={room.roomId} className="flex items-center gap-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${
                    index === 0 ? 'bg-amber-100 text-amber-700' :
                    index === 1 ? 'bg-slate-100 text-slate-600' :
                    index === 2 ? 'bg-orange-100 text-orange-700' :
                    'bg-slate-50 text-slate-500'
                  }`}>
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-slate-800">{room.roomName}</span>
                      <span className="text-sm text-slate-500">{room.bookingCount} 次</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-500"
                        style={{ width: `${room.bookingCount}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {statistics?.departmentUsage && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h3 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
              <Users size={18} className="text-blue-600" />
              院系使用排行
            </h3>
            <div className="space-y-4">
              {statistics.departmentUsage.map((dept: any, index: number) => (
                <div key={dept.departmentId} className="flex items-center gap-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${
                    index === 0 ? 'bg-amber-100 text-amber-700' :
                    index === 1 ? 'bg-slate-100 text-slate-600' :
                    index === 2 ? 'bg-orange-100 text-orange-700' :
                    'bg-slate-50 text-slate-500'
                  }`}>
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-slate-800">{dept.departmentName}</span>
                      <span className="text-sm text-slate-500">{dept.bookingCount} 次 · {dept.totalHours}h</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(dept.bookingCount * 2, 100)}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {statistics?.dailyUsage && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 lg:col-span-2">
            <h3 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
              <TrendingUp size={18} className="text-blue-600" />
              每日使用趋势
            </h3>
            <div className="h-64 flex items-end justify-between gap-2 px-4">
              {statistics.dailyUsage.map((day: any, index: number) => {
                const maxHours = Math.max(...statistics.dailyUsage.map((d: any) => d.totalHours));
                const height = maxHours > 0 ? (day.totalHours / maxHours) * 100 : 0;
                
                return (
                  <div key={index} className="flex-1 flex flex-col items-center gap-2">
                    <span className="text-xs text-slate-500">{day.totalHours}h</span>
                    <div 
                      className="w-full bg-gradient-to-t from-blue-500 to-blue-400 rounded-t-lg transition-all duration-500 hover:from-blue-600 hover:to-blue-500"
                      style={{ height: `${Math.max(height, 4)}%` }}
                    ></div>
                    <span className="text-xs text-slate-500">{day.date}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {statistics?.timeSlotDistribution && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 lg:col-span-2">
            <h3 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
              <Clock size={18} className="text-blue-600" />
              时段使用分布
            </h3>
            <div className="grid grid-cols-7 sm:grid-cols-8 md:grid-cols-12 gap-2">
              {statistics.timeSlotDistribution.map((slot: any, index: number) => {
                const maxCount = Math.max(...statistics.timeSlotDistribution.map((s: any) => s.bookingCount));
                const intensity = maxCount > 0 ? slot.bookingCount / maxCount : 0;
                
                return (
                  <div key={index} className="text-center">
                    <div 
                      className={`aspect-square rounded-lg flex items-center justify-center text-sm font-medium transition-all ${
                        intensity > 0.7 ? 'bg-red-500 text-white' :
                        intensity > 0.4 ? 'bg-amber-500 text-white' :
                        intensity > 0.1 ? 'bg-emerald-500 text-white' :
                        'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {slot.bookingCount}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{slot.timeSlot}</p>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-center gap-6 mt-6 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-slate-100 rounded"></div>
                <span className="text-xs text-slate-500">空闲</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-emerald-500 rounded"></div>
                <span className="text-xs text-slate-500">较少</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-amber-500 rounded"></div>
                <span className="text-xs text-slate-500">中等</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-red-500 rounded"></div>
                <span className="text-xs text-slate-500">繁忙</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {statistics?.topUsers && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
            <Users size={18} className="text-blue-600" />
            活跃用户排行
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">排名</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">用户</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">院系</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">预约次数</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">使用时长</th>
                </tr>
              </thead>
              <tbody>
                {statistics.topUsers.map((user: any, index: number) => (
                  <tr key={user.userId} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <span className={`inline-flex w-8 h-8 rounded-lg items-center justify-center text-sm font-bold ${
                        index === 0 ? 'bg-amber-100 text-amber-700' :
                        index === 1 ? 'bg-slate-100 text-slate-600' :
                        index === 2 ? 'bg-orange-100 text-orange-700' :
                        'bg-slate-50 text-slate-500'
                      }`}>
                        {index + 1}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                          <span className="text-white font-medium">{user.userName?.charAt(0)}</span>
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{user.userName}</p>
                          <p className="text-xs text-slate-500">{user.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-600">{user.departmentName}</td>
                    <td className="py-3 px-4 text-sm font-medium text-slate-800">{user.bookingCount}</td>
                    <td className="py-3 px-4 text-sm font-medium text-blue-600">{user.totalHours} 小时</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
