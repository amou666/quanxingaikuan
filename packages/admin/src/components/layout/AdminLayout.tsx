import { type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ListChecks,
  Images,
  ServerCog,
  Settings2,
  Coins,
  LogOut,
  RefreshCw,
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: '数据看板' },
  { to: '/users', icon: Users, label: '用户管理' },
  { to: '/tasks', icon: ListChecks, label: '任务管理' },
  { to: '/images', icon: Images, label: '图片管理' },
  { to: '/models', icon: ServerCog, label: '模型管理' },
  { to: '/feature-pricing', icon: Coins, label: '积分定价' },
  { to: '/options', icon: Settings2, label: '选项管理' },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const handleLogout = () => {
    localStorage.removeItem('fashion_admin_token');
    window.location.reload();
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* 侧边栏 */}
      <aside className="w-56 bg-[#17202a] text-white flex flex-col flex-shrink-0">
        <div className="p-5 border-b border-white/10">
          <h1 className="text-lg font-bold">FashionAI 管理</h1>
          <p className="text-xs text-slate-400">后台管理系统</p>
        </div>
        <nav className="flex-1 py-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-5 py-3 text-sm transition-colors ${
                  isActive
                    ? 'text-white bg-white/10 border-r-3 border-blue-500'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* 主体 */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
          <h2 className="text-lg font-semibold text-gray-900">管理后台</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="p-2 text-gray-400 hover:text-gray-700"
              title="刷新"
            >
              <RefreshCw size={18} />
            </button>
            <button
              onClick={handleLogout}
              className="p-2 text-gray-400 hover:text-red-600"
              title="退出登录"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
