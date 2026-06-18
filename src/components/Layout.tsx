import { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Home, 
  Calendar, 
  Clock, 
  Package, 
  Settings, 
  BarChart3, 
  LogOut,
  Menu,
  X,
  Building2,
  Wallet
} from 'lucide-react';
import { useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, isAuthenticated } = useAuthStore();

  const menuItems = [
    { path: '/', icon: Home, label: '首页', roles: ['reader', 'department_admin', 'system_admin'] },
    { path: '/rooms', icon: Building2, label: '研讨间', roles: ['reader', 'department_admin', 'system_admin'] },
    { path: '/my-bookings', icon: Calendar, label: '我的预约', roles: ['reader', 'department_admin', 'system_admin'] },
    { path: '/equipment', icon: Package, label: '设备借用', roles: ['reader', 'department_admin', 'system_admin'] },
    { path: '/admin/quota', icon: Wallet, label: '额度管理', roles: ['department_admin', 'system_admin'] },
    { path: '/admin/rooms', icon: Settings, label: '研讨间管理', roles: ['system_admin'] },
    { path: '/admin/statistics', icon: BarChart3, label: '统计分析', roles: ['department_admin', 'system_admin'] },
  ];

  const filteredMenuItems = menuItems.filter(item => 
    user && item.roles.includes(user.role)
  );

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!isAuthenticated) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="flex h-screen overflow-hidden">
        <aside
          className={`${
            sidebarOpen ? 'w-64' : 'w-20'
          } bg-gradient-to-b from-slate-900 to-slate-800 text-white transition-all duration-300 flex flex-col shadow-xl`}
        >
          <div className="p-4 border-b border-slate-700 flex items-center justify-between">
            <div className={`flex items-center gap-3 overflow-hidden transition-all ${sidebarOpen ? 'w-40' : 'w-0'}`}>
              <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-lg">图</span>
              </div>
              <span className="font-serif text-lg whitespace-nowrap">研讨间预约</span>
            </div>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {filteredMenuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path || 
                (item.path !== '/' && location.pathname.startsWith(item.path));
              
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg'
                      : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
                  }`}
                >
                  <Icon size={20} className="flex-shrink-0" />
                  <span className={`whitespace-nowrap transition-all ${sidebarOpen ? 'opacity-100' : 'opacity-0 w-0'}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-700">
            <div className={`flex items-center gap-3 mb-3 overflow-hidden transition-all ${sidebarOpen ? 'opacity-100' : 'opacity-0'}`}>
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-medium">{user?.name?.charAt(0) || '用'}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{user?.name}</p>
                <p className="text-xs text-slate-400 truncate">
                  {user?.role === 'reader' ? '读者' : user?.role === 'department_admin' ? '院系管理员' : '系统管理员'}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
            >
              <LogOut size={20} className="flex-shrink-0" />
              <span className={`whitespace-nowrap transition-all ${sidebarOpen ? 'opacity-100' : 'opacity-0 w-0'}`}>
                退出登录
              </span>
            </button>
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto">
          <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-10">
            <div className="px-6 py-4 flex items-center justify-between">
              <div>
                <h1 className="text-xl font-serif font-semibold text-slate-800">
                  {filteredMenuItems.find(item => 
                    location.pathname === item.path || 
                    (item.path !== '/' && location.pathname.startsWith(item.path))
                  )?.label || '首页'}
                </h1>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right hidden sm:block">
                  <p className="text-sm text-slate-500">当前时间</p>
                  <p className="font-medium text-slate-700">
                    {new Date().toLocaleDateString('zh-CN', { 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric',
                      weekday: 'long'
                    })}
                  </p>
                </div>
              </div>
            </div>
          </header>
          <div className="p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
