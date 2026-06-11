import type { AnalysisResult } from '@fashionai/shared';
import { CATEGORY_OPTIONS, FEATURE_CONFIGS } from '@fashionai/shared/src/constants';
import { loadImage } from '../../utils/image';

export const bossPlanItems = [
  { name: '基础走量款', channel: '批发 / 档口 / 电商', difficulty: '低', priority: '优先打样' },
  { name: '直播吸睛款', channel: '直播间 / 短视频', difficulty: '中', priority: '重点测试' },
  { name: '高级质感款', channel: '高客单 / 精品店', difficulty: '中', priority: '看面料打样' },
  { name: '差异卖点款', channel: '上新引流 / 小批量', difficulty: '中高', priority: '谨慎小单' },
];

export type SalesKitOptions = {
  feature: string;
  category: string;
  material: string;
  analysis: AnalysisResult | null;
  isSeries: boolean;
  isRecolor: boolean;
  isAutoAddElement: boolean;
  isAutoReshape: boolean;
  targetColorSummary: string;
  targetColors: string[];
  selectedSeriesDirectionLabel: string;
  genderGroup: string;
};

export const buildSalesKit = (options: SalesKitOptions) => {
  const categoryLabel = CATEGORY_OPTIONS.find((c) => c.key === (options.category || options.analysis?.category))?.label
    || options.analysis?.category
    || '服装';
  const materialLabel = options.material || options.analysis?.material || '舒适面料';
  const colorLabel = options.isRecolor
    ? options.targetColorSummary || options.targetColors.join('、') || '新配色'
    : options.analysis?.color || '耐看配色';
  const styleLabel = options.analysis?.style || options.selectedSeriesDirectionLabel || '好卖风格';
  const featureLabel = options.isSeries
    ? '一组爆款方案'
    : options.isRecolor
      ? '多色可选'
      : options.isAutoAddElement
        ? '卖点升级'
        : options.isAutoReshape
          ? '版型升级'
          : FEATURE_CONFIGS.find((item) => item.key === options.feature)?.label || options.feature;
  const sellingPoints = [
    `${categoryLabel}版型清晰，适合直接做选款和打样参考`,
    `${colorLabel}搭配${materialLabel}，上架表达更完整`,
    `${featureLabel}方向明确，方便老板快速判断走量、直播和利润款`,
  ];

  return {
    title: `${categoryLabel}${featureLabel}`,
    sellingPoints,
    liveScript: `这款主打${styleLabel}，版型和卖点都比较好讲，适合做${options.isSeries ? '系列上新' : '新款测试'}，客户一眼能看懂差异。`,
    shortDescription: `${categoryLabel} / ${materialLabel} / ${colorLabel} / ${featureLabel}`,
    audience: options.genderGroup === 'men'
      ? '男装客群'
      : options.genderGroup === 'boys' || options.genderGroup === 'girls'
        ? '童装客群'
        : '女装及大众客群',
    channel: options.isSeries
      ? '直播、档口、电商上新'
      : options.isRecolor
        ? '电商测色、直播选色'
        : '直播讲款、客户选款、工厂打样',
  };
};

export const drawTextBlock = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4,
) => {
  const chars = String(text || '').split('');
  let line = '';
  let cursorY = y;
  let count = 0;
  for (const char of chars) {
    const next = line + char;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      cursorY += lineHeight;
      count += 1;
      if (count >= maxLines - 1) {
        ctx.fillText(`${char}...`, x, cursorY);
        return cursorY + lineHeight;
      }
      line = char;
    } else {
      line = next;
    }
  }
  if (line) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
};

export const downloadCustomerCard = async (imagePath: string, salesKit: ReturnType<typeof buildSalesKit>) => {
  const img = await loadImage(`/uploads/${imagePath}`);
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(56, 56, 1088, 1488);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(salesKit.title, 96, 128);
  ctx.font = '24px Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText(salesKit.shortDescription, 96, 170);

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(96, 220, 1008, 760);
  const scale = Math.min(1008 / img.naturalWidth, 760 / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  ctx.drawImage(img, 96 + (1008 - drawW) / 2, 220 + (760 - drawH) / 2, drawW, drawH);

  let y = 1050;
  ctx.fillStyle = '#2563eb';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillText('主卖点', 96, y);
  y += 42;
  ctx.font = '25px Arial, sans-serif';
  ctx.fillStyle = '#334155';
  salesKit.sellingPoints.forEach((point, index) => {
    ctx.fillText(`${index + 1}. ${point}`, 116, y);
    y += 40;
  });
  y += 24;
  ctx.fillStyle = '#ecfeff';
  ctx.fillRect(96, y - 28, 1008, 120);
  ctx.fillStyle = '#155e75';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('直播/客户话术', 120, y + 6);
  ctx.font = '23px Arial, sans-serif';
  drawTextBlock(ctx, salesKit.liveScript, 120, y + 44, 940, 34, 2);
  y += 160;
  ctx.fillStyle = '#64748b';
  ctx.font = '22px Arial, sans-serif';
  ctx.fillText(`适合渠道：${salesKit.channel}`, 96, y);
  ctx.fillText(`适合人群：${salesKit.audience}`, 96, y + 36);
  ctx.fillText('价格 / 起订量 / 面料：可按客户需求填写', 96, y + 72);

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `customer_showcase_${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};
