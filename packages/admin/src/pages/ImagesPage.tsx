import { useState, useEffect } from 'react';
import { getImages } from '../api/client';
import { ImageIcon } from 'lucide-react';

export default function ImagesPage() {
  const [images, setImages] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadImages = async () => {
    setLoading(true);
    try {
      const params: any = { page, pageSize: 20 };
      if (typeFilter) params.type = typeFilter;
      const res = await getImages(params) as any;
      const data = res.data || res;
      setImages(data.items || []);
      setTotal(data.total || 0);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadImages(); }, [page, typeFilter]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">图片管理</h1>
        <div className="flex items-center gap-2">
          {['', 'uploaded', 'generated'].map((t) => (
            <button
              key={t}
              onClick={() => { setTypeFilter(t); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                typeFilter === t ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {t === '' ? '全部' : t === 'uploaded' ? '参考图' : '生成图'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-gray-500">加载中...</div>
      ) : images.length === 0 ? (
        <div className="card text-center py-12">
          <ImageIcon size={48} className="mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500">暂无图片</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {images.map((img: any) => (
              <div key={img.id} className="card p-3">
                <div className="aspect-square rounded-lg overflow-hidden bg-gray-100 mb-2">
                  <img
                    src={`/uploads/${img.filePath}`}
                    alt={img.originalName || '图片'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className={`badge text-[10px] ${img.type === 'generated' ? 'badge-info' : 'badge-gray'}`}>
                    {img.type === 'generated' ? '生成图' : '参考图'}
                  </span>
                  <span className="text-[10px] text-gray-400">用户 {img.userId}</span>
                </div>
                {img.category && (
                  <div className="text-[10px] text-gray-400 mt-1">{img.category}</div>
                )}
              </div>
            ))}
          </div>

          {total > 20 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="btn btn-secondary text-xs">上一页</button>
              <span className="text-sm text-gray-500">第 {page} 页（共 {total} 条）</span>
              <button onClick={() => setPage(p => p + 1)} disabled={images.length < 20} className="btn btn-secondary text-xs">下一页</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
