import { type ReactNode, useState } from 'react';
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
  Menu,
  RefreshCw,
  X,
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
  const [navOpen, setNavOpen] = useState(false);
  const handleLogout = () => {
    localStorage.removeItem('fashion_admin_token');
    window.location.reload();
  };

  const sidebar = (
    <aside className="flex h-full w-56 flex-shrink-0 flex-col bg-[#17202a] text-white">
      <div className="border-b border-white/10 p-5">
        <h1 className="text-lg font-bold">FashionAI 管理</h1>
        <p className="text-xs text-slate-400">后台管理系统</p>
      </div>
      <nav className="flex-1 py-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => setNavOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-5 py-3 text-sm transition-colors ${
                isActive
                  ? 'border-r-3 border-blue-500 bg-white/10 text-white'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <item.icon size={18} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* 侧边栏 */}
      <div className="hidden md:block">{sidebar}</div>
      {navOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="关闭菜单"
            className="absolute inset-0 bg-black/40"
            onClick={() => setNavOpen(false)}
          />
          <div className="relative h-full w-64 max-w-[80vw]">
            {sidebar}
            <button
              type="button"
              aria-label="关闭菜单"
              onClick={() => setNavOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}

      {/* 主体 */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex flex-shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 py-3 md:px-6 md:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 md:hidden"
              aria-label="打开菜单"
            >
              <Menu size={20} />
            </button>
            <h2 className="truncate text-lg font-semibold text-gray-900">管理后台</h2>
          </div>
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
        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
