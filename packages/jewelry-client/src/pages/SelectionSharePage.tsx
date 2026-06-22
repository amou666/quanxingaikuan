import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getPublicSelectionItem, unwrapApiData, type SelectionBoardItem } from '../api/client';
import {
  CompetitorResult,
  CostRiskResult,
  DetailBlock,
  ListingResult,
  ScoreResult,
} from '../components/selection/SelectionAnalysisBlocks';
import { getBossVerdict, VERDICT_CLASS } from '../utils/bossVerdict';
import { imageAssetUrl } from '../utils/imageUrl';

const STATUS_LABELS: Record<string, string> = {
  candidate: '待判断',
  shortlisted: '已看中',
  sampling: '打样中',
  listing: '待上架',
  rejected: '已放弃',
};

export default function SelectionSharePage() {
  const { token } = useParams<{ token: string }>();
  const [item, setItem] = useState<SelectionBoardItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!token) {
        setError('分享链接无效');
        setLoading(false);
        return;
      }
      try {
        const res = await getPublicSelectionItem(token);
        const data = unwrapApiData<SelectionBoardItem>(res);
        if (mounted) setItem(data);
      } catch (err: any) {
        if (mounted) setError(err?.message || '分享内容不存在');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
        <Loader2 size={24} className="mr-2 animate-spin text-blue-500" />
        正在打开款式详情...
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <div className="text-lg font-semibold text-slate-950">无法打开分享</div>
          <div className="mt-2 text-sm text-slate-500">{error || '分享内容不存在'}</div>
        </div>
      </div>
    );
  }

  const imageUrl = imageAssetUrl(item.image, 'preview');
  const competitorResult = item.competitorAnalyses?.[0]?.result;
  const verdict = getBossVerdict(item);
  const sellingPoints = Array.isArray(item.listingContent?.sellingPoints)
    ? item.listingContent.sellingPoints.slice(0, 3)
    : [];

  return (
    <div className="min-h-screen bg-slate-50">
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 lg:px-6">
        <header className="rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur">
          <div className="text-xs font-medium text-blue-600">选款资料</div>
          <h1 className="mt-1 text-2xl font-bold text-slate-950">
            {item.styleProject?.name || item.image?.originalName || '未命名款式'}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
            <span className="rounded-full bg-slate-100 px-2.5 py-1">{STATUS_LABELS[item.status] || item.status}</span>
            {item.decisionTag && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">{item.decisionTag}</span>}
            {item.image?.category && <span className="rounded-full bg-slate-100 px-2.5 py-1">{item.image.category}</span>}
            {item.styleProject?.styleNo && <span className="rounded-full bg-slate-100 px-2.5 py-1">款号 {item.styleProject.styleNo}</span>}
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="aspect-[4/5] bg-slate-100">
              {imageUrl ? (
                <img src={imageUrl} alt="选款详情图" className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">暂无图片</div>
              )}
            </div>
          </section>

          <div className="space-y-5">
            <DetailBlock title="老板结论" className="shadow-sm">
              <div className="space-y-3">
                <span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${VERDICT_CLASS[verdict.tone]}`}>
                  {verdict.label}
                </span>
                <p className="text-sm leading-relaxed text-slate-600">{verdict.reason}</p>
                {item.scoreResult?.totalScore != null && (
                  <div className="text-sm font-semibold text-blue-700">{item.scoreResult.totalScore} 分</div>
                )}
                {sellingPoints.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900">关键卖点</div>
                    {sellingPoints.map((point: string, index: number) => (
                      <div key={`${point}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{point}</div>
                    ))}
                  </div>
                )}
              </div>
            </DetailBlock>
            {item.scoreResult && (
              <DetailBlock title="好卖判断" className="shadow-sm">
                <ScoreResult result={item.scoreResult} />
              </DetailBlock>
            )}
            {item.costRiskResult && (
              <DetailBlock title="成本风险" className="shadow-sm">
                <CostRiskResult result={item.costRiskResult} />
              </DetailBlock>
            )}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {item.listingContent && (
            <DetailBlock title="上架文案" className="shadow-sm">
              <ListingResult result={item.listingContent} />
            </DetailBlock>
          )}
          {competitorResult && (
            <DetailBlock title="竞品对比" className="shadow-sm">
              <CompetitorResult result={competitorResult} />
            </DetailBlock>
          )}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 shadow-sm">
          资料由 AI 辅助生成，仅供选款和打样沟通参考。
        </div>
      </main>
    </div>
  );
}
