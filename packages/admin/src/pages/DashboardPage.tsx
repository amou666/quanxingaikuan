import { useState, useEffect } from 'react';
import { getDashboard } from '../api/client';
import type { DashboardStats } from '@fashionai/shared';
import {
  Users,
  Coins,
  ListChecks,
  CheckCircle,
  XCircle,
  TrendingUp,
} from 'lucide-react';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDashboard()
      .then((res: any) => setStats(res.data || res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-center py-20 text-gray-500">加载中...</div>;
  }

  const cards = [
    { label: '总用户数', value: stats?.users || 0, icon: Users, color: 'bg-blue-500' },
    { label: '今日充值', value: stats?.todayRecharge || 0, icon: Coins, color: 'bg-yellow-500' },
    { label: '今日任务', value: stats?.todayTasks || 0, icon: ListChecks, color: 'bg-purple-500' },
    { label: '生成成功', value: stats?.succeeded || 0, icon: CheckCircle, color: 'bg-green-500' },
    { label: '生成失败', value: stats?.failed || 0, icon: XCircle, color: 'bg-red-500' },
    { label: '积分消耗', value: stats?.pointsConsumed || 0, icon: TrendingUp, color: 'bg-indigo-500' },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">数据看板</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => (
          <div key={card.label} className="card flex items-center gap-4">
            <div className={`w-12 h-12 ${card.color} rounded-xl flex items-center justify-center flex-shrink-0`}>
              <card.icon size={24} className="text-white" />
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900">{card.value}</div>
              <div className="text-sm text-gray-500">{card.label}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
