import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Search, 
  Filter, 
  Users, 
  MapPin, 
  Monitor, 
  Wifi, 
  Coffee,
  ArrowRight,
  Clock,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { useBookingStore } from '../store/useBookingStore';
import { Room } from '../../shared/types';

export default function Rooms() {
  const { rooms, fetchRooms, isLoading } = useBookingStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [capacityFilter, setCapacityFilter] = useState<number | null>(null);
  const [equipmentFilter, setEquipmentFilter] = useState<string | null>(null);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const filteredRooms = rooms.filter(room => {
    const matchesSearch = room.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      room.location.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCapacity = capacityFilter ? room.capacity >= capacityFilter : true;
    const matchesEquipment = equipmentFilter ? room.equipment.includes(equipmentFilter) : true;
    return matchesSearch && matchesCapacity && matchesEquipment;
  });

  const equipmentOptions = ['投影仪', '白板', '视频会议', '音响'];
  const capacityOptions = [4, 6, 8, 12];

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
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="搜索研讨间名称或位置..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <Filter size={18} className="text-slate-400" />
              <span className="text-sm text-slate-600">容量：</span>
              <div className="flex gap-1">
                <button
                  onClick={() => setCapacityFilter(null)}
                  className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                    capacityFilter === null
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  全部
                </button>
                {capacityOptions.map(cap => (
                  <button
                    key={cap}
                    onClick={() => setCapacityFilter(cap)}
                    className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                      capacityFilter === cap
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cap}+人
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="text-sm text-slate-600 py-2">设备：</span>
          <button
            onClick={() => setEquipmentFilter(null)}
            className={`px-4 py-2 text-sm rounded-lg transition-colors ${
              equipmentFilter === null
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            全部
          </button>
          {equipmentOptions.map(eq => {
            const Icon = getFacilityIcon(eq);
            return (
              <button
                key={eq}
                onClick={() => setEquipmentFilter(eq)}
                className={`px-4 py-2 text-sm rounded-lg transition-colors inline-flex items-center gap-2 ${
                  equipmentFilter === eq
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {Icon && <Icon size={14} />}
                {eq}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 animate-pulse">
              <div className="h-48 bg-slate-200 rounded-xl mb-4"></div>
              <div className="h-6 bg-slate-200 rounded mb-2"></div>
              <div className="h-4 bg-slate-200 rounded w-2/3 mb-4"></div>
              <div className="flex gap-2 mb-4">
                <div className="h-6 bg-slate-200 rounded w-16"></div>
                <div className="h-6 bg-slate-200 rounded w-16"></div>
              </div>
              <div className="h-10 bg-slate-200 rounded-xl"></div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRooms.map((room: Room) => (
            <div
              key={room.id}
              className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-200 hover:shadow-xl transition-all group"
            >
              <div className="relative h-48 bg-gradient-to-br from-blue-500 to-indigo-600 overflow-hidden">
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIyIi8+PC9nPjwvZz48L3N2Zz4=')]"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center text-white">
                    <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-3 backdrop-blur-sm">
                      <Users size={32} />
                    </div>
                    <p className="text-sm text-white/80">容纳 {room.capacity} 人</p>
                  </div>
                </div>
                <div className="absolute top-4 right-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium backdrop-blur-sm ${
                    room.status === 'available'
                      ? 'bg-emerald-500/80 text-white'
                      : 'bg-slate-500/80 text-white'
                  }`}>
                    {room.status === 'available' ? '可预约' : '维护中'}
                  </span>
                </div>
              </div>
              <div className="p-6">
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-slate-800 group-hover:text-blue-700 transition-colors">
                    {room.name}
                  </h3>
                  <p className="text-sm text-slate-500 flex items-center gap-1 mt-1">
                    <MapPin size={14} />
                    {room.location}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 mb-5">
                  {room.equipment.slice(0, 4).map((eq, idx) => {
                    const Icon = getFacilityIcon(eq);
                    return (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded-lg"
                      >
                        {Icon && <Icon size={12} />}
                        {eq}
                      </span>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between mb-4 text-sm">
                  <span className="text-slate-500">开放时间</span>
                  <span className="text-slate-700 font-medium">{room.openTime} - {room.closeTime}</span>
                </div>
                <Link
                  to={`/rooms/${room.id}`}
                  className={`w-full py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${
                    room.status === 'available'
                      ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800 shadow-lg shadow-blue-500/25'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {room.status === 'available' ? (
                    <>
                      查看排期 <ArrowRight size={16} />
                    </>
                  ) : (
                    <>
                      <XCircle size={16} /> 暂不可用
                    </>
                  )}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && filteredRooms.length === 0 && (
        <div className="text-center py-16">
          <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search size={32} className="text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-700 mb-2">未找到匹配的研讨间</h3>
          <p className="text-slate-500">请尝试调整筛选条件</p>
        </div>
      )}
    </div>
  );
}
