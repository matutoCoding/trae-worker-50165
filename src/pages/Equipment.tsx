import { useEffect, useState } from 'react';
import { 
  Package, 
  Monitor, 
  Wifi, 
  Headphones,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  User,
  ArrowRight,
  Search,
  Filter
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useBookingStore } from '../store/useBookingStore';
import { Equipment as EquipmentType, EquipmentBorrow } from '../../shared/types';

export default function EquipmentPage() {
  const { user } = useAuthStore();
  const { 
    equipment, 
    equipmentBorrows, 
    fetchEquipment, 
    fetchEquipmentBorrows,
    borrowEquipment,
    returnEquipment,
    isLoading 
  } = useBookingStore();
  const [activeTab, setActiveTab] = useState<'available' | 'my'>('available');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentType | null>(null);
  const [borrowDays, setBorrowDays] = useState(1);
  const [borrowSuccess, setBorrowSuccess] = useState(false);
  const [borrowError, setBorrowError] = useState('');

  useEffect(() => {
    fetchEquipment();
    fetchEquipmentBorrows();
  }, [fetchEquipment, fetchEquipmentBorrows]);

  const filteredEquipment = equipment.filter(eq => {
    const matchesSearch = eq.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter ? eq.category === categoryFilter : true;
    const matchesStatus = activeTab === 'available' ? eq.status === 'available' : true;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const myBorrows = equipmentBorrows.filter(b => 
    b.userId === user?.id
  ).sort((a, b) => new Date(b.borrowDate).getTime() - new Date(a.borrowDate).getTime());

  const categories = Array.from(new Set(equipment.map(eq => eq.category)));

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case '显示设备': return Monitor;
      case '网络设备': return Wifi;
      case '音频设备': return Headphones;
      default: return Package;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'available':
        return 'bg-emerald-100 text-emerald-700';
      case 'borrowed':
        return 'bg-amber-100 text-amber-700';
      case 'maintenance':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'available': return '可借用';
      case 'borrowed': return '已借出';
      case 'maintenance': return '维护中';
      default: return status;
    }
  };

  const handleBorrowClick = (eq: EquipmentType) => {
    setSelectedEquipment(eq);
    setShowBorrowModal(true);
    setBorrowDays(1);
    setBorrowError('');
    setBorrowSuccess(false);
  };

  const handleConfirmBorrow = async () => {
    if (!selectedEquipment) return;

    const expectedReturnDate = new Date();
    expectedReturnDate.setDate(expectedReturnDate.getDate() + borrowDays);
    const data = {
      quantity: 1,
      expectedReturnDate: expectedReturnDate.toISOString().slice(0, 10)
    };
    const result = await borrowEquipment(selectedEquipment.id, data);

    if (result.success) {
      setBorrowSuccess(true);
      setShowBorrowModal(false);
      fetchEquipment();
      fetchEquipmentBorrows();
    } else {
      setBorrowError(result.error || '借用失败');
    }
  };

  const handleReturn = async (borrowId: string) => {
    const data = {
      borrowRecordId: borrowId,
      quantity: 1,
      condition: 'good' as const
    };
    const result = await returnEquipment(borrowId, data);
    if (result.success) {
      fetchEquipment();
      fetchEquipmentBorrows();
    }
  };

  const tabs = [
    { key: 'available' as const, label: '可借用设备', count: equipment.filter(e => e.status === 'available').length },
    { key: 'my' as const, label: '我的借用', count: myBorrows.filter(b => b.status === 'borrowed').length },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-lg font-semibold text-slate-800">设备借用</h2>
          <div className="flex gap-2">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-5 py-2.5 rounded-xl font-medium transition-all ${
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

        {activeTab === 'available' && (
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="搜索设备名称..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Filter size={18} className="text-slate-400" />
              <button
                onClick={() => setCategoryFilter(null)}
                className={`px-4 py-2 text-sm rounded-lg transition-colors ${
                  categoryFilter === null
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                全部
              </button>
              {categories.map(cat => {
                const Icon = getCategoryIcon(cat);
                return (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-4 py-2 text-sm rounded-lg transition-colors inline-flex items-center gap-2 ${
                      categoryFilter === cat
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Icon size={14} />
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {borrowSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3">
          <CheckCircle2 size={20} className="text-emerald-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-emerald-800">借用成功</p>
            <p className="text-sm text-emerald-600">请按时归还设备</p>
          </div>
          <button
            onClick={() => setBorrowSuccess(false)}
            className="ml-auto text-emerald-400 hover:text-emerald-600"
          >
            <XCircle size={18} />
          </button>
        </div>
      )}

      {activeTab === 'available' ? (
        isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 animate-pulse">
                <div className="h-12 w-12 bg-slate-200 rounded-xl mb-4"></div>
                <div className="h-5 bg-slate-200 rounded w-2/3 mb-2"></div>
                <div className="h-4 bg-slate-200 rounded w-1/2 mb-4"></div>
                <div className="h-10 bg-slate-200 rounded-xl"></div>
              </div>
            ))}
          </div>
        ) : filteredEquipment.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEquipment.map((eq: EquipmentType) => {
              const Icon = getCategoryIcon(eq.category);
              return (
                <div
                  key={eq.id}
                  className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 hover:shadow-lg transition-all"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className={`w-12 h-12 bg-gradient-to-br ${
                      eq.status === 'available' 
                        ? 'from-blue-500 to-blue-600' 
                        : eq.status === 'borrowed'
                        ? 'from-amber-500 to-orange-600'
                        : 'from-slate-400 to-slate-500'
                    } rounded-xl flex items-center justify-center shadow-lg`}>
                      <Icon size={24} className="text-white" />
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusBadge(eq.status)}`}>
                      {getStatusText(eq.status)}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-800 mb-1">{eq.name}</h3>
                  <p className="text-sm text-slate-500 mb-2">{eq.category}</p>
                  {eq.description && (
                    <p className="text-sm text-slate-400 mb-4 line-clamp-2">{eq.description}</p>
                  )}
                  {eq.status === 'available' && (
                    <button
                      onClick={() => handleBorrowClick(eq)}
                      className="w-full py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-medium rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 flex items-center justify-center gap-2"
                    >
                      申请借用 <ArrowRight size={16} />
                    </button>
                  )}
                  {eq.status === 'borrowed' && eq.currentBorrower && (
                    <p className="text-sm text-amber-600 bg-amber-50 px-3 py-2 rounded-xl text-center">
                      借用人：{eq.currentBorrower}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Package size={32} className="text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-700 mb-2">暂无可用设备</h3>
            <p className="text-slate-500">请尝试调整筛选条件</p>
          </div>
        )
      ) : (
        <div className="space-y-4">
          {myBorrows.length > 0 ? (
            myBorrows.map((borrow: EquipmentBorrow) => {
              const eq = equipment.find(e => e.id === borrow.equipmentId);
              const Icon = eq ? getCategoryIcon(eq.category) : Package;
              const isOverdue = new Date(borrow.expectedReturnDate) < new Date() && borrow.status === 'borrowed';

              return (
                <div
                  key={borrow.id}
                  className={`bg-white rounded-2xl p-6 shadow-sm border ${
                    isOverdue ? 'border-red-200' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className={`w-12 h-12 bg-gradient-to-br ${
                        borrow.status === 'borrowed'
                          ? isOverdue
                            ? 'from-red-500 to-red-600'
                            : 'from-amber-500 to-orange-600'
                          : 'from-slate-400 to-slate-500'
                      } rounded-xl flex items-center justify-center shadow-lg flex-shrink-0`}>
                        <Icon size={24} className="text-white" />
                      </div>
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="text-lg font-semibold text-slate-800">
                            {eq?.name || '未知设备'}
                          </h3>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            borrow.status === 'borrowed'
                              ? isOverdue
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}>
                            {isOverdue ? '已逾期' : borrow.status === 'borrowed' ? '借用中' : '已归还'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                          <div className="flex items-center gap-2 text-slate-600">
                            <Calendar size={14} className="text-slate-400" />
                            借用：{borrow.borrowDate}
                          </div>
                          <div className="flex items-center gap-2 text-slate-600">
                            <Clock size={14} className="text-slate-400" />
                            应还：{borrow.expectedReturnDate}
                          </div>
                          {borrow.actualReturnDate && (
                            <div className="flex items-center gap-2 text-slate-600">
                              <CheckCircle2 size={14} className="text-emerald-500" />
                              归还：{borrow.actualReturnDate}
                            </div>
                          )}
                        </div>
                        {isOverdue && (
                          <p className="mt-2 text-sm text-red-600 flex items-center gap-1">
                            <AlertCircle size={14} />
                            您的设备已逾期，请尽快归还
                          </p>
                        )}
                      </div>
                    </div>
                    {borrow.status === 'borrowed' && (
                      <button
                        onClick={() => handleReturn(borrow.id)}
                        disabled={isLoading}
                        className="px-6 py-3 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors flex items-center gap-2"
                      >
                        <CheckCircle2 size={18} />
                        归还设备
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
              <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Package size={32} className="text-slate-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-700 mb-2">暂无借用记录</h3>
              <p className="text-slate-500 mb-6">您的设备借用记录将显示在这里</p>
              <button
                onClick={() => setActiveTab('available')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 transition-all"
              >
                <Package size={18} />
                浏览设备
              </button>
            </div>
          )}
        </div>
      )}

      {showBorrowModal && selectedEquipment && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-xl font-semibold text-slate-800 mb-4">确认借用</h3>
            <div className="p-4 bg-slate-50 rounded-xl mb-6">
              <div className="flex items-center gap-3 mb-2">
                {(() => {
                  const Icon = getCategoryIcon(selectedEquipment.category);
                  return <Icon size={20} className="text-blue-600" />;
                })()}
                <span className="font-medium text-slate-800">{selectedEquipment.name}</span>
              </div>
              <p className="text-sm text-slate-500">{selectedEquipment.category}</p>
            </div>
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                借用天数
              </label>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setBorrowDays(Math.max(1, borrowDays - 1))}
                  className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xl transition-colors"
                >
                  -
                </button>
                <div className="flex-1 text-center">
                  <span className="text-3xl font-bold text-slate-800">{borrowDays}</span>
                  <span className="text-slate-500 ml-1">天</span>
                </div>
                <button
                  onClick={() => setBorrowDays(Math.min(30, borrowDays + 1))}
                  className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xl transition-colors"
                >
                  +
                </button>
              </div>
              <p className="text-sm text-slate-500 mt-2">
                预计归还日期：{new Date(Date.now() + borrowDays * 24 * 60 * 60 * 1000).toLocaleDateString('zh-CN')}
              </p>
            </div>
            {borrowError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 mb-4">
                {borrowError}
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowBorrowModal(false);
                  setBorrowError('');
                }}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleConfirmBorrow}
                disabled={isLoading}
                className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50"
              >
                {isLoading ? '提交中...' : '确认借用'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
