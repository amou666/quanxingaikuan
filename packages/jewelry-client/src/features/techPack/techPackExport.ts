import { loadImage } from '../../utils/image';

const MAX_SIZE_COLUMNS = 5;

const FIELD_LABELS: Record<string, string> = {
  part: '部位',
  description: '说明',
  position: '位置',
  factoryNote: '工厂注意',
  method: '做法',
  spec: '规格',
  qualityCheck: '质检',
  item: '物料',
  material: '材质',
  color: '颜色',
  quantity: '用量',
  note: '备注',
  craft: '工艺',
  size: '尺寸',
  process: '做法',
  referenceFile: '参考文件',
  risk: '风险',
  name: '尺寸项',
  measurePoint: '测量点',
  tolerance: '公差',
  styleNo: '款号',
  productName: '品名',
  season: '季节/波段',
  sampleSize: '打样规格',
  sizeRange: '规格范围',
  sampleQuantity: '打样数量',
  dueDate: '交样日期',
  designer: '设计师',
  merchandiser: '跟单',
  factory: '工厂/供应商',
  purpose: '打样目的',
  designDescription: '整体设计说明',
  frontDescription: '正面说明',
  backDescription: '背面说明',
  sideDescription: '侧面说明',
  fabricRequirement: '主材质要求',
  accessoryRequirement: '辅料要求',
  craftRequirement: '工艺要求',
  fittingFocus: '佩戴/结构重点',
  confirmationPoints: '确认事项',
  revisionNotes: '修改记录',
};

export const SAMPLE_REQUEST_FIELDS = [
  'styleNo',
  'productName',
  'season',
  'sampleSize',
  'sizeRange',
  'sampleQuantity',
  'dueDate',
  'designer',
  'merchandiser',
  'factory',
  'purpose',
  'designDescription',
  'frontDescription',
  'backDescription',
  'sideDescription',
  'fabricRequirement',
  'accessoryRequirement',
  'craftRequirement',
  'fittingFocus',
  'confirmationPoints',
  'revisionNotes',
] as const;

export type TechPackBuildOptions = {
  imageSrc: string;
  styleLabel: string;
  styleNo?: string;
  productionSheet?: {
    styleNo?: string;
    productName?: string;
    orderDate?: string;
    dueDate?: string;
    sampleSize?: string;
    sizeRange?: string;
    designer?: string;
    merchandiser?: string;
    designDescription?: string;
    processText?: string;
    bomText?: string;
    sizeTable?: {
      unit?: string;
      sizes?: string[];
      rows?: Array<{
        name?: string;
        values?: Record<string, string>;
      }>;
    };
  };
  audience: string;
  sampleSize: string;
  sizeRange: string;
  params: any;
};

export type TechPackCoverOptions = {
  styleLabel: string;
  sourceImageSrc: string;
  techPackViewSrc?: string;
  styleViewSrc?: string;
  cadViewSrc?: string;
  sampleSheetSrc?: string;
  audience: string;
  sampleSize: string;
  sizeRange: string;
  params?: any;
};

export const toArray = (value: unknown) => (Array.isArray(value) ? value : []);

export const getFieldLabel = (key: string) => FIELD_LABELS[key] || key;

export const formatValue = (value: unknown): string => {
  if (value == null || value === '') return '';
  if (Array.isArray(value)) {
    return value.map(formatValue).filter(Boolean).join('\n');
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v != null && v !== '')
      .map(([key, v]) => `${getFieldLabel(key)}：${formatValue(v)}`)
      .join('；');
  }
  return String(value);
};

export const getSampleRequestRows = (
  sheet: any,
  fallback?: { sampleSize?: string; sizeRange?: string },
) => {
  if (!sheet || typeof sheet !== 'object') return [];
  const normalizedSheet = {
    ...sheet,
    sampleSize: sheet.sampleSize || fallback?.sampleSize,
    sizeRange: sheet.sizeRange || fallback?.sizeRange,
  };
  return SAMPLE_REQUEST_FIELDS
    .map((key) => [getFieldLabel(key), formatValue(normalizedSheet[key])] as const)
    .filter(([, value]) => value);
};

export const getSizeSpec = (params: any) => params?.sizeSpec || params?.sizeSuggestions || null;

export const getSizeMeasurements = (params: any) =>
  toArray(getSizeSpec(params)?.measurements || getSizeSpec(params)?.actualMeasurements);

export const limitSizeColumns = (sizes: unknown[]) =>
  sizes
    .map((size) => String(size))
    .filter(Boolean)
    .slice(0, MAX_SIZE_COLUMNS);

export const getTechPackTextSections = (params: any, fallback?: { sampleSize?: string; sizeRange?: string }) => {
  if (Array.isArray(params?.manualDetailSections)) {
    const manualSections = params.manualDetailSections
      .map((section: any) => {
        if (Array.isArray(section)) return [String(section[0] || '').trim(), String(section[1] || '').trim()];
        return [String(section?.title || '').trim(), String(section?.body || '').trim()];
      })
      .filter(([title, body]: [string, string]) => title && body);
    if (manualSections.length > 0) return manualSections as Array<[string, string]>;
  }

  const sizeSpec = getSizeSpec(params) || {};
  const measurements = getSizeMeasurements(params);
  const sizeText =
    measurements.length > 0
      ? measurements
          .map((m: any) => {
            if (m.values && typeof m.values === 'object') {
              return `${m.name || m.item || ''}：${Object.entries(m.values).map(([size, value]) => `${size} ${value}`).join(' / ')}${m.tolerance ? `（${m.tolerance}）` : ''}${m.note ? `；${m.note}` : ''}`;
            }
            return `${m.name || m.item || ''}：${m.value || '-'}${m.note ? `（${m.note}）` : ''}`;
          })
          .join('\n')
      : `打样规格：${sizeSpec.sampleSize || fallback?.sampleSize || '-'}\n规格范围：${formatValue(sizeSpec.sizeRange) || fallback?.sizeRange || '-'}\n关键尺寸：${toArray(sizeSpec.keyMeasurements).join('、') || '主石/主体尺寸、总长/直径、链长/圈口、厚度/宽度、重量范围需打样确认'}`;

  return [
    ['款式图/结构参考图说明', formatValue(params?.techPackViews)],
    ['尺寸规格表 Size Spec', sizeText],
    ['结构细节', formatValue(params?.structureDetails)],
    ['制作工艺单', formatValue(params?.constructionSpec || params?.craftDetails)],
    ['BOM辅料表', formatValue(params?.bomItems || params?.bomNotes)],
    ['特殊工艺说明', formatValue(params?.specialCrafts)],
    ['结构打样注意', toArray(params?.patternMakingNotes).join('\n')],
    ['生产风险与验货重点', toArray(params?.productionRisks).join('\n')],
    ['工厂沟通说明', params?.factoryBrief],
    ['重要说明', params?.disclaimer],
  ].filter(([, value]) => value) as Array<[string, string]>;
};

export const drawWrappedText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 8,
) => {
  const chars = String(text || '').replace(/\s+/g, ' ').split('');
  let line = '';
  let lineCount = 0;
  let cursorY = y;

  for (const char of chars) {
    const nextLine = line + char;
    if (ctx.measureText(nextLine).width > maxWidth && line) {
      if (maxLines <= 1) {
        let clipped = line;
        while (clipped && ctx.measureText(`${clipped}...`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(`${clipped || line.slice(0, 1)}...`, x, cursorY);
        return cursorY + lineHeight;
      }
      ctx.fillText(line, x, cursorY);
      line = char;
      cursorY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        ctx.fillText(`${line}...`, x, cursorY);
        return cursorY + lineHeight;
      }
    } else {
      line = nextLine;
    }
  }

  if (line) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
};

export const drawContainedImage = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) => {
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH);
};

const drawSampleRequestTable = (
  ctx: CanvasRenderingContext2D,
  sheet: any,
  x: number,
  y: number,
  width: number,
  fallback?: { sampleSize?: string; sizeRange?: string },
) => {
  const rows = getSampleRequestRows(sheet, fallback);
  if (rows.length === 0) return y;

  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(x, y - 34, width, 48);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('首饰打样沟通单', x + 25, y);
  y += 36;

  const labelW = 150;
  const valueW = width / 2 - labelW;
  const rowH = 58;
  const half = Math.ceil(rows.length / 2);
  const maxRows = Math.max(half, rows.length - half);

  ctx.font = '21px Arial, sans-serif';
  for (let i = 0; i < maxRows; i += 1) {
    const rowY = y + i * rowH;
    const pairRows = [rows[i], rows[i + half]];

    ctx.strokeStyle = '#dbeafe';
    ctx.strokeRect(x, rowY, width, rowH);
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(x + 1, rowY + 1, width - 2, rowH - 2);

    pairRows.forEach((row, pairIndex) => {
      if (!row) return;
      const cellX = x + pairIndex * (width / 2);
      ctx.fillStyle = '#eff6ff';
      ctx.fillRect(cellX, rowY, labelW, rowH);
      ctx.strokeStyle = '#dbeafe';
      ctx.strokeRect(cellX, rowY, labelW, rowH);
      ctx.strokeRect(cellX + labelW, rowY, valueW, rowH);

      ctx.fillStyle = '#1e40af';
      ctx.font = 'bold 20px Arial, sans-serif';
      drawWrappedText(ctx, row[0], cellX + 12, rowY + 24, labelW - 24, 23, 2);
      ctx.fillStyle = '#374151';
      ctx.font = '20px Arial, sans-serif';
      drawWrappedText(ctx, row[1], cellX + labelW + 12, rowY + 24, valueW - 24, 23, 2);
    });
  }

  return y + maxRows * rowH + 30;
};

const drawGridText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4,
) => drawWrappedText(ctx, text || '-', x, y, maxWidth, lineHeight, maxLines);

const drawCompactInfoTable = (
  ctx: CanvasRenderingContext2D,
  title: string,
  rows: Array<readonly [string, string]>,
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, width, height);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x + 1, y + 1, width - 2, 40);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillText(title, x + 16, y + 27);

  const visibleRows = rows.filter(([, value]) => value).slice(0, 24);
  const colCount = 2;
  const rowCount = Math.ceil(visibleRows.length / colCount);
  const tableTop = y + 48;
  const rowH = Math.max(28, Math.floor((height - 58) / Math.max(rowCount, 1)));
  const colW = width / colCount;
  const labelW = 118;

  visibleRows.forEach((row, index) => {
    const col = index >= rowCount ? 1 : 0;
    const rowIndex = index % rowCount;
    const cellX = x + col * colW;
    const cellY = tableTop + rowIndex * rowH;
    const cellH = Math.min(rowH, y + height - cellY - 8);
    if (cellH <= 0) return;

    ctx.strokeStyle = '#d1d5db';
    ctx.strokeRect(cellX, cellY, colW, cellH);
    ctx.fillStyle = rowIndex % 2 === 0 ? '#ffffff' : '#f9fafb';
    ctx.fillRect(cellX + 1, cellY + 1, colW - 2, cellH - 2);
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(cellX + 1, cellY + 1, labelW - 2, cellH - 2);

    ctx.fillStyle = '#1e40af';
    ctx.font = 'bold 15px Arial, sans-serif';
    drawWrappedText(ctx, row[0], cellX + 8, cellY + 19, labelW - 16, 17, 2);
    ctx.fillStyle = '#374151';
    ctx.font = '15px Arial, sans-serif';
    drawWrappedText(ctx, row[1], cellX + labelW + 8, cellY + 19, colW - labelW - 16, 17, Math.max(1, Math.floor(cellH / 17)));
  });

  if (visibleRows.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('暂无打样字段，请在生成资料后补充。', x + 20, y + 88);
  }
};

const drawProductionSampleSheet = async (options: TechPackBuildOptions) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法生成首饰打样沟通单');

  const sheet = options.params?.sampleRequestSheet || {};
  const draft = options.productionSheet || {};
  const sizeSpec = getSizeSpec(options.params) || {};
  const measurements = getSizeMeasurements(options.params);
  const rows = getSampleRequestRows(sheet, {
    sampleSize: options.sampleSize,
    sizeRange: options.sizeRange,
  });

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  const margin = 28;
  const border = 12;
  ctx.strokeRect(border, border, canvas.width - border * 2, canvas.height - border * 2);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 36px Arial, sans-serif';
  ctx.fillText('生产工艺单 / 首饰打样沟通单', margin, 58);

  const gutter = 36;
  const leftX = margin;
  const leftW = 470;
  const rightX = leftX + leftW + gutter;
  const rightW = canvas.width - rightX - margin;
  const topY = 78;
  const rowH = 42;
  const labelW = 112;

  const infoRows: Array<[string, string]> = [
    ['款号', draft.styleNo || options.styleNo || sheet.styleNo || '待定'],
    ['名称', draft.productName || sheet.productName || options.styleLabel],
    ['下单日期', draft.orderDate || '待定'],
    ['完成日期', draft.dueDate || sheet.dueDate || '待定'],
    ['打样规格', draft.sampleSize || sheet.sampleSize || options.sampleSize || '-'],
    ['规格范围', draft.sizeRange || formatValue(sheet.sizeRange) || options.sizeRange || '-'],
    ['设计师', draft.designer || sheet.designer || '待定'],
    ['跟单', draft.merchandiser || sheet.merchandiser || '待定'],
  ];
  ctx.font = '22px Arial, sans-serif';
  infoRows.forEach((row, index) => {
    const y = topY + index * rowH;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(leftX, y, leftW, rowH);
    ctx.strokeRect(leftX, y, labelW, rowH);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(leftX + 1, y + 1, labelW - 1, rowH - 2);
    ctx.fillStyle = '#111827';
    ctx.fillText(`${row[0]}：`, leftX + 12, y + 28);
    drawWrappedText(ctx, row[1], leftX + labelW + 10, y + 28, leftW - labelW - 22, 22, 1);
  });

  const descY = topY + infoRows.length * rowH;
  const descH = 220;
  ctx.strokeRect(leftX, descY, leftW, descH);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(leftX + 1, descY + 1, leftW - 2, 36);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('款式说明', leftX + 12, descY + 25);
  ctx.font = '21px Arial, sans-serif';
  drawGridText(
    ctx,
    draft.designDescription || sheet.designDescription || options.params?.factoryBrief || '根据款式图确认轮廓、材质、镶嵌结构、工艺细节和尺寸规格。',
    leftX + 18,
    descY + 68,
    leftW - 36,
    28,
    6,
  );

  const imageY = descY + descH;
  const imageH = canvas.height - imageY - 58;
  ctx.strokeRect(leftX, imageY, leftW, imageH);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(leftX + 1, imageY + 1, leftW - 2, 42);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('款式图', leftX + 12, imageY + 28);
  const img = await loadImage(options.imageSrc);
  drawContainedImage(ctx, img, leftX + 35, imageY + 70, leftW - 70, imageH - 95);

  const sizeY = topY;
  const editableSizeTable = draft.sizeTable || {};
  ctx.strokeRect(rightX, sizeY, rightW, 390);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(rightX + 1, sizeY + 1, rightW - 2, 42);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText(`号型表   单位：${editableSizeTable.unit || sizeSpec.unit || 'cm'}`, rightX + 16, sizeY + 28);
  const sizeRange = limitSizeColumns(
    Array.isArray(editableSizeTable.sizes) && editableSizeTable.sizes.length > 0
      ? editableSizeTable.sizes
      : Array.isArray(sizeSpec.sizeRange)
        ? sizeSpec.sizeRange
        : ['均码', '戒指12号', '戒指14号', '链长40cm', '链长45cm'],
  );
  const colW = (rightW - 150) / sizeRange.length;
  const tableY = sizeY + 54;
  ctx.font = '19px Arial, sans-serif';
  ctx.strokeRect(rightX + 12, tableY, rightW - 24, 34);
  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(rightX + 13, tableY + 1, rightW - 26, 32);
  ctx.fillStyle = '#111827';
  ctx.fillText('部位', rightX + 34, tableY + 23);
  sizeRange.forEach((size: string, idx: number) => {
    const x = rightX + 150 + idx * colW;
    ctx.strokeRect(x, tableY, colW, 34);
    ctx.fillText(String(size), x + colW / 2 - 10, tableY + 23);
  });
  const measureRows = Array.isArray(editableSizeTable.rows) && editableSizeTable.rows.length > 0
    ? editableSizeTable.rows
    : measurements;
  measureRows.forEach((m: any, rowIdx: number) => {
    if (rowIdx >= 8) return;
    const y = tableY + 34 + rowIdx * 34;
    ctx.strokeRect(rightX + 12, y, rightW - 24, 34);
    ctx.fillStyle = '#111827';
    ctx.fillText(m.name || m.item || '-', rightX + 24, y + 23);
    sizeRange.forEach((size: string, idx: number) => {
      const x = rightX + 150 + idx * colW;
      ctx.strokeRect(x, y, colW, 34);
      const value = m.values?.[size] ?? m.value ?? '-';
      ctx.fillText(String(value), x + 12, y + 23);
    });
  });
  if (measureRows.length === 0) {
    drawGridText(ctx, 'AI 暂未给出完整尺寸表，请工厂按打样规格补充。', rightX + 24, tableY + 72, rightW - 48, 28, 2);
  }

  const processY = sizeY + 410;
  const processH = 720;
  ctx.strokeRect(rightX, processY, rightW, processH);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(rightX + 1, processY + 1, rightW - 2, 42);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('完整工艺说明', rightX + 16, processY + 28);
  ctx.font = '20px Arial, sans-serif';
  const processText = [
    draft.processText || formatValue(options.params?.constructionSpec?.sewingNotes || options.params?.constructionSpec),
    formatValue(options.params?.specialCrafts),
    sheet.craftRequirement,
  ].filter(Boolean).join('\n');
  drawGridText(ctx, processText || '镶嵌、抛光、电镀、开合结构、链扣和验货要求由工厂按确认样补充。', rightX + 20, processY + 72, rightW - 40, 27, 22);

  const bomY = processY + processH + 22;
  const bomH = canvas.height - bomY - 58;
  ctx.strokeRect(rightX, bomY, rightW, bomH);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(rightX + 1, bomY + 1, rightW - 2, 42);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('完整包装/辅料要求', rightX + 16, bomY + 28);
  ctx.font = '20px Arial, sans-serif';
  const bomText = [
    draft.bomText || formatValue(sheet.fabricRequirement),
    !draft.bomText ? formatValue(sheet.accessoryRequirement) : '',
    !draft.bomText ? formatValue(options.params?.bomItems || options.params?.bomNotes) : '',
  ].filter(Boolean).join('\n');
  drawGridText(ctx, bomText || '金属材质、宝石/珍珠、配件、包装方式、吊牌/包装袋等要求由工厂按确认样补充。', rightX + 20, bomY + 72, rightW - 40, 27, 14);

  ctx.fillStyle = '#64748b';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('AI 初稿仅作打样沟通参考，最终尺寸、结构、工艺、物料与色卡需由工厂确认。', margin, canvas.height - 24);

  return canvas.toDataURL('image/png');
};

const dataUrlToBytes = (dataUrl: string) => {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

export const imageSrcToCanvas = async (src: string) => {
  const img = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建 PDF 页面');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawContainedImage(ctx, img, 0, 0, canvas.width, canvas.height);
  return canvas;
};

export const downloadCanvasesAsPdf = (canvases: HTMLCanvasElement[], filename: string) => {
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const pagePadding = 18;
  const encoder = new TextEncoder();
  const chunks: BlobPart[] = [];
  const offsets: number[] = [];
  let offset = 0;

  const push = (chunk: string | Uint8Array) => {
    if (typeof chunk === 'string') {
      chunks.push(chunk);
    } else {
      chunks.push(chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer);
    }
    offset += typeof chunk === 'string' ? encoder.encode(chunk).length : chunk.length;
  };

  const objects: Array<Array<string | Uint8Array>> = [[], []];
  const addObject = (parts: Array<string | Uint8Array>) => {
    objects.push(parts);
    return objects.length;
  };

  const pageRefs: number[] = [];
  canvases.forEach((canvas) => {
    const availableW = pageWidth - pagePadding * 2;
    const availableH = pageHeight - pagePadding * 2;
    const scale = Math.min(availableW / canvas.width, availableH / canvas.height);
    const drawW = canvas.width * scale;
    const drawH = canvas.height * scale;
    const drawX = (pageWidth - drawW) / 2;
    const drawY = (pageHeight - drawH) / 2;
    const imageBytes = dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92));
    const pageRef = objects.length + 1;
    const imageRef = objects.length + 2;
    const contentRef = objects.length + 3;
    pageRefs.push(pageRef);
    addObject([`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 ${imageRef} 0 R >> >> /Contents ${contentRef} 0 R >>`]);
    addObject([
      `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageBytes.length} >>\nstream\n`,
      imageBytes,
      '\nendstream',
    ]);
    const content = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm\n/Im0 Do\nQ`;
    addObject([`<< /Length ${encoder.encode(content).length} >>\nstream\n${content}\nendstream`]);
  });

  objects[0] = ['<< /Type /Catalog /Pages 2 0 R >>'];
  objects[1] = [`<< /Type /Pages /Kids [${pageRefs.map((ref) => `${ref} 0 R`).join(' ')}] /Count ${pageRefs.length} >>`];

  push('%PDF-1.4\n');
  objects.forEach((parts, index) => {
    offsets[index + 1] = offset;
    push(`${index + 1} 0 obj\n`);
    parts.forEach(push);
    push('\nendobj\n');
  });

  const xrefOffset = offset;
  push(`xref\n0 ${objects.length + 1}\n`);
  push('0000000000 65535 f \n');
  for (let i = 1; i <= objects.length; i += 1) {
    push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const blob = new Blob(chunks, { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const buildTechPackSheetImage = async (options: TechPackBuildOptions) =>
  drawProductionSampleSheet(options);

const wrapTextLines = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
  const lines: string[] = [];
  const paragraphs = String(text || '-').split('\n');
  for (const paragraph of paragraphs) {
    const chars = paragraph.trim().split('');
    let line = '';
    for (const char of chars) {
      const nextLine = line + char;
      if (ctx.measureText(nextLine).width > maxWidth && line) {
        lines.push(line);
        line = char;
      } else {
        line = nextLine;
      }
    }
    if (line) lines.push(line);
    if (!paragraph.trim()) lines.push('');
  }
  return lines.length ? lines : ['-'];
};

export const buildTechPackTextCanvases = (options: {
  styleLabel: string;
  audience: string;
  sampleSize: string;
  sizeRange: string;
  params: any;
}) => {
  const canvases: HTMLCanvasElement[] = [];
  const pageWidth = 1400;
  const pageHeight = 1900;
  const margin = 90;
  const contentWidth = pageWidth - margin * 2;
  const lineHeight = 32;
  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D;
  let y = margin;
  let pageNo = 0;

  const newPage = () => {
    canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const nextCtx = canvas.getContext('2d');
    if (!nextCtx) throw new Error('无法生成打样备选文字页');
    ctx = nextCtx;
    canvases.push(canvas);
    pageNo += 1;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 42px Arial, sans-serif';
    ctx.fillText('打样备选', margin, 70);
    ctx.font = '22px Arial, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`${options.styleLabel} / ${options.audience || '未指定'} / 打样规格 ${options.sampleSize || '-'}`, margin, 110);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText(`Page ${pageNo}`, pageWidth - margin - 70, pageHeight - 40);
    y = 160;
  };

  const ensureSpace = (height: number) => {
    if (y + height > pageHeight - margin) {
      newPage();
    }
  };

  newPage();
  getTechPackTextSections(options.params, {
    sampleSize: options.sampleSize,
    sizeRange: options.sizeRange,
  }).forEach(([title, body]) => {
    const lines = wrapTextLines(ctx, body, contentWidth - 44);
    ensureSpace(58 + lines.length * lineHeight + 28);
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(margin, y, contentWidth, 48);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'bold 25px Arial, sans-serif';
    ctx.fillText(title, margin + 22, y + 32);
    y += 68;
    ctx.fillStyle = '#334155';
    ctx.font = '22px Arial, sans-serif';
    lines.forEach((line) => {
      ensureSpace(lineHeight + 20);
      ctx.fillText(line, margin + 22, y);
      y += lineHeight;
    });
    y += 28;
  });

  return canvases;
};

export const buildTechPackCoverCanvas = async (options: TechPackCoverOptions) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 2200;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法生成首饰打样备选');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(70, 70, 1460, 2060);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 50px Arial, sans-serif';
  ctx.fillText('首饰打样备选', 120, 150);
  ctx.font = '24px Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText(`款式：${options.styleLabel}    生成时间：${new Date().toLocaleString()}`, 120, 194);

  const sources = [
    { title: '选款单款', src: options.sourceImageSrc },
    ...(options.styleViewSrc ? [{ title: '款式效果图', src: options.styleViewSrc }] : []),
    ...(options.cadViewSrc ? [{ title: '结构参考图', src: options.cadViewSrc }] : []),
    ...(!options.styleViewSrc && !options.cadViewSrc && options.techPackViewSrc
      ? [{ title: '款式图/结构参考图', src: options.techPackViewSrc }]
      : []),
    ...(options.sampleSheetSrc ? [{ title: '首饰打样沟通单', src: options.sampleSheetSrc }] : []),
  ];
  const boxes = [
    { x: 120, y: 250, w: 660, h: 500 },
    { x: 820, y: 250, w: 660, h: 500 },
    { x: 120, y: 830, w: 660, h: 500 },
    { x: 820, y: 830, w: 660, h: 500 },
  ];

  for (let i = 0; i < Math.min(sources.length, boxes.length); i += 1) {
    const box = boxes[i];
    const item = sources[i];
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText(item.title, box.x, box.y - 18);
    const img = await loadImage(item.src);
    drawContainedImage(ctx, img, box.x + 16, box.y + 16, box.w - 32, box.h - 32);
  }

  let y = 1420;
  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(120, y - 38, 1360, 230);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('打样说明', 150, y);
  ctx.fillStyle = '#334155';
  ctx.font = '25px Arial, sans-serif';
  const notes = [
    `适用人群：${options.audience || '待确认'}`,
    `打样规格：${options.sampleSize || '待确认'}`,
    `规格范围：${options.sizeRange || '待确认'}`,
    `打样目的：${options.params?.sampleRequestSheet?.purpose || '选款/拍摄/直播测试/大货前确认'}`,
    `工厂重点：${options.params?.factoryBrief || '请根据图片确认轮廓、材质、镶嵌结构、尺寸表、BOM、工艺说明和首饰打样沟通单。'}`,
  ];
  y += 48;
  for (const note of notes) {
    y = drawWrappedText(ctx, note, 150, y, 1280, 34, 2);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = '22px Arial, sans-serif';
  ctx.fillText('AI首饰工作台导出打样备选初稿，仅作打样沟通参考，最终尺寸、工艺和物料需由工厂确认。', 120, 2050);

  return canvas;
};
