import { type ReactNode, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import StyleSelector from '../style/StyleSelector';
import {
  Coins,
  ClipboardList,
  Home,
  Images,
  LogOut,
} from 'lucide-react';

export default function AppLayout({
  children,
  hideNavigation = false,
}: {
  children: ReactNode;
  hideNavigation?: boolean;
}) {
  const { user, logout } = useAuth();
  const [styleSelectorOpen, setStyleSelectorOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    {
      label: '开始做款',
      path: '/',
      icon: Home,
      active: () => location.pathname === '/',
    },
    {
      label: '我的款',
      path: '/gallery',
      icon: Images,
      active: () => location.pathname.startsWith('/gallery'),
    },
    {
      label: '选款打样',
      path: '/selection-board',
      icon: ClipboardList,
      active: () => location.pathname.startsWith('/selection-board'),
    },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-app-shell text-slate-950">
      {!hideNavigation && (
        <header
          className="z-40 shrink-0 border-b border-white/50"
          style={{
            background: 'rgba(255,255,255,0.52)',
            backdropFilter: 'blur(24px) saturate(1.6)',
            boxShadow: '0 1px 0 rgba(255,255,255,0.65), 0 4px 24px rgba(37,99,235,0.04)',
          }}
        >
          <div className="relative flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-4 lg:px-8">
          {/* Left: Logo + Title */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white shadow-lg cursor-pointer transition-transform hover:scale-105 active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 50%, #38bdf8 100%)',
                boxShadow: '0 4px 16px rgba(37,99,235,0.35), inset 0 1px 0 rgba(255,255,255,0.25)',
              }}
              aria-label="首页"
            >
              <Home size={20} />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-950">AI首饰做款工作台</div>
              <div className="hidden text-xs text-slate-500 sm:block">
                放母款，出系列，挑单款
              </div>
            </div>
          </div>

          {/* Center: Navigation (desktop only) */}
          <nav className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 hidden items-center gap-1 rounded-2xl bg-white/45 p-1 ring-1 ring-white/60 backdrop-blur-xl lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.active();
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                      : 'text-slate-600 hover:bg-white/70 hover:text-blue-700'
                  }`}
                >
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Points + User + Logout */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 lg:gap-3">
            {/* Points */}
            <div
              className="flex h-9 items-center gap-1.5 px-2.5 shadow-sm sm:h-10 sm:gap-2 sm:px-3"
              style={{
                background: 'rgba(255,255,255,0.55)',
                backdropFilter: 'blur(12px) saturate(1.4)',
                borderRadius: '12px',
                border: '1px solid rgba(255,255,255,0.65)',
                boxShadow: '0 1px 4px rgba(37,99,235,0.03), inset 0 1px 0 rgba(255,255,255,0.5)',
              }}
            >
              <Coins size={16} className="text-amber-500" />
              <span className="text-sm font-semibold text-slate-900">
                {user?.pointsBalance ?? 0}
              </span>
              {user && user.frozenPoints > 0 && (
                <span className="hidden text-xs text-slate-500 md:inline">
                  冻结 {user.frozenPoints}
                </span>
              )}
            </div>

            {/* User */}
            <div
              className="hidden h-10 items-center gap-2 px-2.5 shadow-sm sm:flex"
              style={{
                background: 'rgba(255,255,255,0.55)',
                backdropFilter: 'blur(12px) saturate(1.4)',
                borderRadius: '12px',
                border: '1px solid rgba(255,255,255,0.65)',
                boxShadow: '0 1px 4px rgba(37,99,235,0.03), inset 0 1px 0 rgba(255,255,255,0.5)',
              }}
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-xl text-xs font-semibold text-white shadow-sm cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2)',
                }}
              >
                {user?.nickname?.[0] || 'U'}
              </div>
              <span className="hidden max-w-28 truncate text-sm font-medium text-slate-700 sm:block">
                {user?.nickname || '用户'}
              </span>
            </div>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-all duration-200 cursor-pointer hover:text-red-500 hover:bg-red-50/60 sm:h-10 sm:w-10"
              style={{
                background: 'rgba(255,255,255,0.45)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255,255,255,0.55)',
              }}
              title="退出登录"
              aria-label="退出登录"
            >
              <LogOut size={17} />
            </button>
          </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main
        data-app-scroll-root
        className={`min-h-0 flex-1 overflow-y-auto px-4 lg:px-8 ${
          hideNavigation ? 'py-4 lg:py-5' : 'pb-28 pt-5 lg:py-7'
        }`}
        style={{
          background: 'transparent',
        }}
      >
        {children}
      </main>

      {/* Mobile Floating Nav */}
      {!hideNavigation && (
        <nav
          className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 lg:hidden"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
        <div
          className="flex items-center gap-1.5 rounded-full px-2 py-2 backdrop-blur-xl"
          style={{
            background: 'rgba(255,255,255,0.75)',
            boxShadow: '0 8px 32px rgba(37,99,235,0.12), 0 1px 4px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.7)',
            border: '1px solid rgba(255,255,255,0.65)',
          }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.active();
            return (
              <button
                key={item.path}
                type="button"
onClick={() => navigate(item.path)}
                  className={`inline-flex h-10 min-w-[72px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                    : 'text-slate-600 hover:bg-white/80'
                }`}
              >
                <Icon size={16} />
                {item.label}
              </button>
            );
          })}
        </div>
        </nav>
      )}

      <StyleSelector open={styleSelectorOpen} onClose={() => setStyleSelectorOpen(false)} />
    </div>
  );
}
