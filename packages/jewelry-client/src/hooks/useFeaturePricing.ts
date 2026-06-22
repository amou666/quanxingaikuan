
import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getFeaturePricing, unwrapApiData } from '../api/client';
import type { FeaturePricing, FeaturePricingMap, PricedFeatureKey } from '@fashionai/shared';

const CACHE_TTL_MS = 60_000;

let _cache: { data: FeaturePricing[] | null; at: number } = { data: null, at: 0 };

/**
 * 客户端 hook：从普通用户可读的 /feature-pricing 拉取积分定价。
 * 缓存 60 秒；网络失败时回退到默认值。
 */
export function useFeaturePricing() {
  const { user } = useAuth();
  const [data, setData] = useState<FeaturePricing[]>(_cache.data || []);
  const [loading, setLoading] = useState(_cache.data === null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await getFeaturePricing();
      const pricing = unwrapApiData<FeaturePricing[]>(res) || [];
      _cache = { data: pricing, at: Date.now() };
      setData(pricing);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (Date.now() - _cache.at > CACHE_TTL_MS) {
      refresh();
    } else {
      setData(_cache.data || []);
      setLoading(false);
    }
  }, [refresh]);

  const map: FeaturePricingMap = data.reduce((acc, p) => {
    acc[p.featureKey] = { pointsCost: p.pointsCost, isEnabled: p.isEnabled };
    return acc;
  }, {} as FeaturePricingMap);

  return { data, map, loading, error, refresh };
}

export function useFeatureCost(key: PricedFeatureKey, fallback: number): number {
  const { map } = useFeaturePricing();
  return map[key]?.pointsCost ?? fallback;
}
