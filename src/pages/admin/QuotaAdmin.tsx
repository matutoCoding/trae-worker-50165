import { useEffect, useState } from 'react';
import { 
  Wallet, 
  TrendingUp, 
  TrendingDown,
  Users,
  Clock,
  Plus,
  Minus,
  Save,
  AlertCircle,
  CheckCircle2,
  XCircle,
  History,
  Calendar
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useBookingStore } from '../../store/useBookingStore';
import { QuotaPool } from '../../../shared/types';

export default function QuotaAdmin() {
  const { user } = useAuthStore();
  const { 
    quotaPool, 
    quotaPools, 
    quotaHistory,
    fetchQuotaPool, 
    fetchAllQuotaPools,
    fetchQuotaHistory,
    adjustQuota,
    isLoading 
  } = useBookingStore();
  const [editingPool, setEditingPool] = useState<QuotaPool | null>(null);
  const [adjustAmount, setAdjustAmount] = useState(0);
  const [adjustReason, setAdjustReason] = useState('');
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (user?.role === 'system_admin') {
      fetchAllQuotaPools();
    } else if (user?.departmentId) {
      fetchQuotaPool(user.departmentId);
    }
  }, [user?.role, user?.departmentId, fetchAllQuotaPools, fetchQuotaPool]);

  const handleViewHistory = (departmentId: string) => {
    fetchQuotaHistory(departmentId);
  };

  const handleAdjustClick = (pool: QuotaPool) => {
    setEditingPool(pool);
    setAdjustAmount(0);
    setAdjustReason('');
    setShowAdjustModal(true);
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleConfirmAdjust = async () => {
    if (!editingPool || adjustAmount === 0) return;

    const result = await adjustQuota(
      editingPool.departmentId,
      { amount: adjustAmount, reason: adjustReason }
    );

    if (result.success) {
      setSuccessMessage('额度调整成功');
      setShowAdjustModal(false);
      if (user?.role === 'system_admin') {
        fetchAllQuotaPools();
      } else if (user?.departmentId) {
        fetchQuotaPool(user.departmentId);
      }
      setTimeout(() => setSuccessMessage(''), 3000);
    } else {
      setErrorMessage(result.error || '调整失败');
    }
  };

  const displayPools = user?.role === 'system_admin' ? quotaPools : (quotaPool ? [quotaPool] : []);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
          <Wallet size={20} className="text-blue-600" />
          {user?.role === 'system_admin' ? '全院系额度管理' : '本院系额度管理'}
        </h2>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {displayPools.map((pool: QuotaPool) => {
          const usageRate = (pool.usedQuota / pool.totalQuota) * 100;
          const remainingRate = (pool.remainingQuota / pool.totalQuota) * 100;

          return (
            <div key={pool.departmentId} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h3 className="text-xl font-semibold text-slate-800">{pool.departmentName}</h3>
                  <p className="text-sm text-slate-500">额度周期：{pool.period}</p>
                </div>
                <button
                  onClick={() => handleAdjustClick(pool)}
                  disabled={isLoading}
                  className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <Save size={14} />
                  调整额度
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="text-center p-4 bg-blue-50 rounded-xl">
                  <p className="text-3xl font-bold text-blue-600">{pool.totalQuota}</p>
                  <p className="text-sm text-slate-500 mt-1">总额度</p>
                </div>
                <div className="text-center p-4 bg-amber-50 rounded-xl">
                  <p className="text-3xl font-bold text-amber-600">{pool.usedQuota}</p>
                  <p className="text-sm text-slate-500 mt-1">已使用</p>
                </div>
                <div className="text-center p-4 bg-emerald-50 rounded-xl">
                  <p className="text-3xl font-bold text-emerald-600">{pool.remainingQuota}</p>
                  <p className="text-sm text-slate-500 mt-1">剩余</p>
                </div>
              </div>

              <div className="space-y-3 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">使用率</span>
                  <span className={`font-medium ${
                    usageRate > 80 ? 'text-red-600' : usageRate > 60 ? 'text-amber-600' : 'text-blue-600'
                  }`}>
                    {usageRate.toFixed(1)}%
                  </span>
                </div>
                <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      usageRate > 80
                        ? 'bg-gradient-to-r from-red-500 to-orange-500'
                        : usageRate > 60
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                        : 'bg-gradient-to-r from-blue-500 to-blue-600'
                    }`}
                    style={{ width: `${Math.min(usageRate, 100)}%` }}
                  ></div>
                </div>
              </div>

              {usageRate > 80 && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
                  <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">
                    额度使用率已超过80%，请注意控制使用或申请追加额度
                  </p>
                </div>
              )}

              <button
                onClick={() => handleViewHistory(pool.departmentId)}
                className="mt-4 w-full py-2 text-slate-600 hover:bg-slate-50 rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
              >
                <History size={14} />
                查看调整历史
              </button>
            </div>
          );
        })}
      </div>

      {quotaHistory.length > 0 && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <History size={18} className="text-blue-600" />
            额度调整历史
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">调整时间</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">调整额度</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">调整原因</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-500">操作人</th>
                </tr>
              </thead>
              <tbody>
                {quotaHistory.map((record: any, index: number) => (
                  <tr key={index} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-3 px-4 text-sm text-slate-700">
                      <div className="flex items-center gap-2">
                        <Calendar size={14} className="text-slate-400" />
                        {record.adjustDate}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-sm font-medium ${
                        record.adjustAmount > 0
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {record.adjustAmount > 0 ? <Plus size={12} /> : <Minus size={12} />}
                        {Math.abs(record.adjustAmount)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-600">{record.reason}</td>
                    <td className="py-3 px-4 text-sm text-slate-600">{record.operatorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAdjustModal && editingPool && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-xl font-semibold text-slate-800 mb-4">调整额度</h3>
            <div className="p-4 bg-slate-50 rounded-xl mb-6">
              <p className="font-medium text-slate-800 mb-1">{editingPool.departmentName}</p>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">当前总额度</span>
                <span className="font-medium text-slate-800">{editingPool.totalQuota} 小时</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">已使用</span>
                <span className="font-medium text-amber-600">{editingPool.usedQuota} 小时</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">剩余额度</span>
                <span className="font-medium text-emerald-600">{editingPool.remainingQuota} 小时</span>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-3">
                调整额度
              </label>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setAdjustAmount(adjustAmount - 1)}
                  className="w-14 h-14 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-2xl transition-colors"
                >
                  <Minus size={24} />
                </button>
                <div className="flex-1 text-center">
                  <span className={`text-4xl font-bold ${
                    adjustAmount > 0 ? 'text-emerald-600' : adjustAmount < 0 ? 'text-red-600' : 'text-slate-400'
                  }`}>
                    {adjustAmount > 0 ? '+' : ''}{adjustAmount}
                  </span>
                  <p className="text-slate-500 text-sm mt-1">小时</p>
                  <p className="text-xs text-slate-400 mt-2">
                    调整后总额度：{editingPool.totalQuota + adjustAmount} 小时
                  </p>
                </div>
                <button
                  onClick={() => setAdjustAmount(adjustAmount + 1)}
                  className="w-14 h-14 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-2xl transition-colors"
                >
                  <Plus size={24} />
                </button>
              </div>
              <div className="flex justify-center gap-2 mt-4">
                {[5, 10, 20, -5, -10].map(val => (
                  <button
                    key={val}
                    onClick={() => setAdjustAmount(val)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      adjustAmount === val
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {val > 0 ? '+' : ''}{val}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                调整原因
              </label>
              <textarea
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="请输入调整原因..."
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                rows={3}
                required
              />
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 mb-4">
                {errorMessage}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAdjustModal(false);
                  setErrorMessage('');
                }}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleConfirmAdjust}
                disabled={isLoading || adjustAmount === 0 || !adjustReason.trim()}
                className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50"
              >
                {isLoading ? '处理中...' : '确认调整'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
