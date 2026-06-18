import { useEffect, useState } from 'react';
import { 
  Building2, 
  Plus, 
  Edit, 
  Trash2,
  MapPin,
  Users,
  Clock,
  Search,
  Save,
  X,
  ToggleLeft,
  ToggleRight,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { useBookingStore } from '../../store/useBookingStore';
import { Room } from '../../../shared/types';

export default function RoomAdmin() {
  const { 
    rooms, 
    fetchRooms, 
    createRoom, 
    updateRoom, 
    deleteRoom,
    isLoading 
  } = useBookingStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [isNewRoom, setIsNewRoom] = useState(false);
  const [formData, setFormData] = useState<Partial<Room>>({
    name: '',
    location: '',
    capacity: 4,
    equipment: [],
    openTime: '08:00',
    closeTime: '22:00',
    status: 'available',
    description: ''
  });
  const [equipmentInput, setEquipmentInput] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const filteredRooms = rooms.filter(room => 
    room.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    room.location.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddRoom = () => {
    setIsNewRoom(true);
    setEditingRoom(null);
    setFormData({
      name: '',
      location: '',
      capacity: 4,
      equipment: [],
      openTime: '08:00',
      closeTime: '22:00',
      status: 'available',
      description: ''
    });
    setEquipmentInput('');
    setShowEditModal(true);
    setErrorMessage('');
  };

  const handleEditRoom = (room: Room) => {
    setIsNewRoom(false);
    setEditingRoom(room);
    setFormData({ ...room });
    setEquipmentInput(room.equipment.join('、'));
    setShowEditModal(true);
    setErrorMessage('');
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!window.confirm('确定要删除此研讨间吗？')) return;

    const result = await deleteRoom(roomId);
    if (result.success) {
      setSuccessMessage('研讨间已删除');
      fetchRooms();
      setTimeout(() => setSuccessMessage(''), 3000);
    }
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.location) {
      setErrorMessage('请填写研讨间名称和位置');
      return;
    }

    const equipmentList = equipmentInput
      .split(/[,，、]/)
      .map(s => s.trim())
      .filter(s => s.length > 0);

    const roomData = {
      ...formData,
      equipment: equipmentList
    };

    let result;
    if (isNewRoom) {
      result = await createRoom(roomData as Omit<Room, 'id'>);
    } else if (editingRoom) {
      result = await updateRoom(editingRoom.id, roomData);
    }

    if (result?.success) {
      setSuccessMessage(isNewRoom ? '研讨间创建成功' : '研讨间更新成功');
      setShowEditModal(false);
      fetchRooms();
      setTimeout(() => setSuccessMessage(''), 3000);
    } else {
      setErrorMessage(result?.error || '操作失败');
    }
  };

  const toggleRoomStatus = async (room: Room) => {
    const newStatus = room.status === 'available' ? 'maintenance' : 'available';
    const result = await updateRoom(room.id, { status: newStatus });
    if (result.success) {
      fetchRooms();
    }
  };

  const timeOptions = Array.from({ length: 15 }, (_, i) => {
    const hour = 8 + i;
    return `${hour.toString().padStart(2, '0')}:00`;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Building2 size={20} className="text-blue-600" />
            研讨间管理
          </h2>
          <button
            onClick={handleAddRoom}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/25"
          >
            <Plus size={18} />
            新增研讨间
          </button>
        </div>
        <div className="mt-4 relative">
          <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="搜索研讨间名称或位置..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          />
        </div>
      </div>

      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3">
          <CheckCircle2 size={20} className="text-emerald-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-emerald-800">操作成功</p>
            <p className="text-sm text-emerald-600">{successMessage}</p>
          </div>
          <button
            onClick={() => setSuccessMessage('')}
            className="ml-auto text-emerald-400 hover:text-emerald-600"
          >
            <XCircle size={18} />
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-medium text-slate-500">研讨间</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-slate-500">位置</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-slate-500">容量</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-slate-500">设备</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-slate-500">开放时间</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-slate-500">状态</th>
                <th className="text-right py-4 px-6 text-sm font-medium text-slate-500">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRooms.map((room: Room) => (
                <tr key={room.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-4 px-6">
                    <div className="font-medium text-slate-800">{room.name}</div>
                    {room.description && (
                      <div className="text-xs text-slate-500 mt-0.5">{room.description}</div>
                    )}
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2 text-slate-600 text-sm">
                      <MapPin size={14} className="text-slate-400" />
                      {room.location}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2 text-slate-600 text-sm">
                      <Users size={14} className="text-slate-400" />
                      {room.capacity} 人
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex flex-wrap gap-1">
                      {room.equipment.slice(0, 3).map((eq, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded">
                          {eq}
                        </span>
                      ))}
                      {room.equipment.length > 3 && (
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-xs rounded">
                          +{room.equipment.length - 3}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2 text-slate-600 text-sm">
                      <Clock size={14} className="text-slate-400" />
                      {room.openTime} - {room.closeTime}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <button
                      onClick={() => toggleRoomStatus(room)}
                      className="inline-flex items-center gap-2"
                    >
                      {room.status === 'available' ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-medium rounded-full">
                          <CheckCircle2 size={12} />
                          可预约
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
                          <XCircle size={12} />
                          维护中
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleEditRoom(room)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteRoom(room.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-semibold text-slate-800 mb-6">
              {isNewRoom ? '新增研讨间' : '编辑研讨间'}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  研讨间名称 *
                </label>
                <input
                  type="text"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="如：研讨间 A101"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  位置 *
                </label>
                <input
                  type="text"
                  value={formData.location || ''}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="如：图书馆 1楼 A区"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  容纳人数
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={formData.capacity || 4}
                  onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  状态
                </label>
                <select
                  value={formData.status || 'available'}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as 'available' | 'maintenance' })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                >
                  <option value="available">可预约</option>
                  <option value="maintenance">维护中</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  开放时间
                </label>
                <select
                  value={formData.openTime || '08:00'}
                  onChange={(e) => setFormData({ ...formData, openTime: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                >
                  {timeOptions.map(time => (
                    <option key={time} value={time}>{time}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  关闭时间
                </label>
                <select
                  value={formData.closeTime || '22:00'}
                  onChange={(e) => setFormData({ ...formData, closeTime: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                >
                  {timeOptions.map(time => (
                    <option key={time} value={time}>{time}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  设备配置（用顿号、逗号或空格分隔）
                </label>
                <input
                  type="text"
                  value={equipmentInput}
                  onChange={(e) => setEquipmentInput(e.target.value)}
                  placeholder="如：投影仪、白板、视频会议、音响"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
                <p className="text-xs text-slate-500 mt-1">
                  已添加：{equipmentInput.split(/[,，、]/).filter(s => s.trim()).length} 项设备
                </p>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  描述
                </label>
                <textarea
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="简要描述研讨间特点..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                  rows={3}
                />
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 mb-4">
                {errorMessage}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setErrorMessage('');
                }}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
              >
                <X size={18} />
                取消
              </button>
              <button
                onClick={handleSubmit}
                disabled={isLoading || !formData.name || !formData.location}
                className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Save size={18} />
                {isNewRoom ? '创建' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
