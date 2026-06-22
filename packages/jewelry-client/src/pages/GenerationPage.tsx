import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { AnalysisResult, GenerationFeature, GenerationTask, ImageAsset } from '@fashionai/shared';
import { JEWELRY_CATEGORY_OPTIONS, JEWELRY_MATERIAL_OPTIONS } from '@fashionai/shared/src/constants';
import {
  aiAnalyzeVariants,
  analyzeImage,
  createTask,
  getImage,
  getTask,
  listTasks,
  listStyleProjectImages,
  uploadImage,
  unwrapApiData,
} from '../api/client';
import BackButton from '../components/common/BackButton';
import ImagePreviewPortal from '../components/common/ImagePreviewPortal';
import StyleFlowProgress from '../components/common/StyleFlowProgress';
import { useActiveStyle } from '../contexts/ActiveStyleContext';
import { useAuth } from '../contexts/AuthContext';
import { useGenerationHistory } from '../contexts/GenerationHistoryContext';
import { useFeaturePricing } from '../hooks/useFeaturePricing';
import { useToast } from '../components/common/ToastProvider';
import { imageAssetUrl } from '../utils/imageUrl';
import {
  getJewelryChangeOptions,
  getJewelryFusionSourceLabels,
  getJewelryPhotoSceneOptions,
  getJewelryPreserveOptions,
  getJewelrySellingOptions,
  getJewelrySeriesMixOptions,
} from '../features/generation/jewelryCategoryOptions';
import {
  ArrowLeft,
  BadgeDollarSign,
  Box,
  Camera,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Coins,
  Download,
  Gem,
  Gift,
  GitCompareArrows,
  Globe2,
  History,
  ImagePlus,
  Layers3,
  Loader2,
  Megaphone,
  PackageCheck,
  RotateCcw,
  Scissors,
  Settings2,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Wand2,
  XCircle,
} from 'lucide-react';

type JewelryFeature = Extract<GenerationFeature, 'reshape' | 'add_element' | 'fusion' | 'jewelry_series' | 'jewelry_photoshoot'>;
type Mode = 'auto' | 'manual';
type Option = { key: string; label: string; desc: string; prompt: string };
type AnalysisStatus = 'idle' | 'analyzing' | 'ready' | 'failed';
type RouteState = {
  preselectImage?: ImageAsset;
  preselectImageId?: string;
  activeProjectId?: string;
} | null;

const INFLIGHT_TASK_STORAGE_PREFIX = 'jewelry_generation_inflight_tasks_';
const TERMINAL_TASK_STATUSES = ['succeeded', 'failed', 'refunded', 'cancelled'];

type StoredTaskMap = Record<string, { taskId: string; referenceImageId?: string; styleProjectId?: string; createdAt?: number }>;

function isTerminalTaskStatus(status?: string | null) {
  return !!status && TERMINAL_TASK_STATUSES.includes(status);
}

function readStoredTaskMap(storageKey: string): StoredTaskMap {
  try {
    const raw = sessionStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredTaskMap(storageKey: string, value: StoredTaskMap) {
  try {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      sessionStorage.removeItem(storageKey);
      return;
    }
    sessionStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage failures
  }
}

const FEATURE_ORDER: Array<{ key: JewelryFeature; label: string; icon: typeof Gem }> = [
  { key: 'reshape', label: '首饰改款', icon: Gem },
  { key: 'add_element', label: '加卖点', icon: Sparkles },
  { key: 'fusion', label: '两款融合', icon: GitCompareArrows },
  { key: 'jewelry_series', label: '出系列款', icon: Layers3 },
  { key: 'jewelry_photoshoot', label: '做展示图', icon: Camera },
];

const FEATURE_META: Record<JewelryFeature, { title: string; desc: string; action: string; result: string; cost: number }> = {
  reshape: {
    title: '首饰改款',
    desc: '从一张母款改出能卖的新款，默认输出 2x2 四个方向。',
    action: '生成改款',
    result: '4 个改款方案',
    cost: 10,
  },
  add_element: {
    title: '加卖点',
    desc: '不是乱加元素，而是给直播、电商、送礼场景补一个能讲清楚的卖点。',
    action: '生成卖点款',
    result: '4 个卖点方案',
    cost: 10,
  },
  fusion: {
    title: '两款融合',
    desc: '图 A 是当前母款，图 B 提供链条、宝石、轮廓或工艺参考。',
    action: '生成融合款',
    result: '4 个融合方案',
    cost: 15,
  },
  jewelry_series: {
    title: '出系列款',
    desc: '按货盘逻辑一次出走量、利润、直播、差异四个角色。',
    action: '生成货盘',
    result: '一组 2x2 货盘',
    cost: 30,
  },
  jewelry_photoshoot: {
    title: '做展示图',
    desc: '不改款，只把当前单款包装成电商、直播或社媒能用的展示图。',
    action: '生成展示图',
    result: '展示图',
    cost: 20,
  },
};

const RESHAPE_GOALS: Option[] = [
  { key: 'safe_upgrade', label: '保留原款，小改好卖', desc: '适合不想冒险的老板', prompt: '保留母款核心识别点，只改比例、链条、镶嵌或局部细节，让款式更好卖且工厂好做。' },
  { key: 'profit_upgrade', label: '升级质感，做利润款', desc: '提升溢价和礼物价值', prompt: '提升高级感、金属质感、镶嵌精度和礼物价值，做成更适合利润款的首饰。' },
  { key: 'livestream_hook', label: '改成直播爆点款', desc: '镜头里一眼看懂', prompt: '强化镜头可见卖点，让主播 10 秒能讲清楚，适合直播间成交。' },
  { key: 'global_minimal', label: '欧美简约款', desc: '独立站/跨境更干净', prompt: '改成更适合欧美电商和独立站的简洁高级风格，减少复杂廉价感。' },
  { key: 'jp_kr_daily', label: '日韩精致日常', desc: '小巧、细节、耐看', prompt: '改成小巧精致、日常好搭、适合日韩审美的首饰款。' },
  { key: 'middle_east_luxe', label: '中东华丽款', desc: '金色、宝石、套装感', prompt: '强化金色、宝石感和华丽度，适合中东礼品和套装审美。' },
];

const SELLING_GOALS: Option[] = [
  { key: 'ten_second_pitch', label: '直播 10 秒讲清楚', desc: '一眼能讲的爆点', prompt: '增加一个直播间 10 秒能讲明白的核心卖点，镜头里必须明显。' },
  { key: 'gift_story', label: '送礼感增强', desc: '节日、纪念、情侣', prompt: '增强礼物感、纪念属性、节日氛围或情侣寓意，让它更适合送礼。' },
  { key: 'gem_focus', label: '宝石更吸睛', desc: '颜色、大小、排列', prompt: '强化宝石颜色、大小、排列或主副石关系，让首饰更吸睛。' },
  { key: 'premium_craft', label: '工艺高级感', desc: '减少廉价感', prompt: '通过镶嵌、雕刻、拉丝、抛光或表面层次提升高级感。' },
  { key: 'social_memory', label: '小红书记忆点', desc: '更好拍、更好种草', prompt: '增加好拍、好记、有种草感的视觉记忆点，但仍保持可量产。' },
  { key: 'set_combo', label: '组合/叠戴感', desc: '能带动连带销售', prompt: '增加套装、叠戴、可组合或多戴法卖点，方便做连带销售。' },
];

const FUSION_GOALS: Option[] = [
  { key: 'a_main_b_detail', label: 'A 为主，借 B 细节', desc: '稳妥融合', prompt: '以图 A 为主，只借鉴图 B 的局部细节、工艺或装饰节奏。' },
  { key: 'a_body_b_chain', label: 'A 主体 + B 结构', desc: '按品类适配连接件', prompt: '保留图 A 的主体轮廓，用图 B 的品类相关结构、连接件、扣头、戒臂、耳扣或固定方式做融合。' },
  { key: 'a_gem_b_outline', label: 'A 宝石 + B 轮廓', desc: '换形不换识别点', prompt: '保留图 A 的宝石颜色或主石感，融合图 B 的外轮廓或比例。' },
  { key: 'a_style_b_craft', label: 'A 风格 + B 工艺', desc: '质感迁移', prompt: '保持图 A 的风格定位，融合图 B 的镶嵌、纹理、表面处理或精致度。' },
];

const SERIES_GOALS: Option[] = [
  { key: 'livestream_board', label: '直播间 4 款货盘', desc: '引流、走量、利润、差异', prompt: '生成一组适合直播间讲解的 2x2 货盘：引流、走量、利润、差异四个角色。' },
  { key: 'wholesale_board', label: '批发走量货盘', desc: '成本稳、工厂好做', prompt: '生成一组适合批发走量的安全货盘，成本可控、接受面广、生产稳定。' },
  { key: 'gift_board', label: '节日送礼货盘', desc: '礼盒、纪念、情侣', prompt: '生成一组适合节日送礼、纪念、情侣或生日场景的首饰货盘。' },
  { key: 'cross_border_board', label: '跨境电商货盘', desc: '欧美/独立站/社媒', prompt: '生成一组适合跨境电商和社媒上新的货盘，视觉干净、主图清楚、风格统一。' },
];

const PHOTO_GOALS: Option[] = [
  { key: 'white_main', label: '电商白底主图', desc: '清楚、干净、可上架', prompt: '生成干净电商白底主图，保持款式准确，商品轮廓清楚。' },
  { key: 'gift_box', label: '首饰盒礼盒图', desc: '送礼感', prompt: '生成首饰盒或礼盒展示图，强调礼物感和高级感。' },
  { key: 'velvet_tray', label: '丝绒托盘图', desc: '高级柔光', prompt: '生成丝绒托盘或珠宝托盘展示图，柔光、高级、突出材质。' },
  { key: 'wearing_closeup', label: '局部佩戴图', desc: '手/颈/耳局部', prompt: '生成真实局部佩戴展示图，按首饰品类选择手部、颈部、耳部或腕部。' },
  { key: 'social_lifestyle', label: '小红书氛围图', desc: '好拍、种草', prompt: '生成适合小红书/Instagram 的生活方式氛围图，真实、精致、好种草。' },
  { key: 'live_cover', label: '直播封面图', desc: '镜头吸睛', prompt: '生成适合直播封面或直播间展示的高识别度商品图。' },
];

const MARKETS: Option[] = [
  { key: 'auto', label: 'AI判断', desc: '根据母款自动选', prompt: '由 AI 根据母款判断最适合的市场。' },
  { key: 'cn_live', label: '中国直播', desc: '镜头吸睛、话术清楚', prompt: '面向中国直播间，镜头可见、卖点容易讲清楚。' },
  { key: 'western_ecom', label: '欧美电商', desc: '干净、高级、品牌感', prompt: '面向欧美电商或独立站，简洁高级、适合主图。' },
  { key: 'middle_east', label: '中东礼品', desc: '金色、宝石、华丽', prompt: '面向中东市场，强调金色、宝石感、华丽度和礼物价值。' },
  { key: 'sea_wholesale', label: '东南亚批发', desc: '价格敏感、好走量', prompt: '面向东南亚批发，成本可控、生产稳定、款式接受面广。' },
  { key: 'jp_kr_daily', label: '日韩日常', desc: '小巧、精致、日常', prompt: '面向日韩审美，小巧精致、日常好搭、低调耐看。' },
];

const PRICE_BANDS: Option[] = [
  { key: 'auto', label: 'AI判断', desc: '自动平衡价格和质感', prompt: '由 AI 判断合适价格带。' },
  { key: 'traffic', label: '低价引流', desc: '控制成本', prompt: '低价引流款，控制材料和工艺复杂度。' },
  { key: 'volume', label: '中价走量', desc: '好卖、可量产', prompt: '中价走量款，平衡成本、视觉价值和生产稳定性。' },
  { key: 'margin', label: '高利润', desc: '提升溢价', prompt: '高利润款，通过精致感、宝石布局和礼物价值提升溢价。' },
  { key: 'premium', label: '高价质感', desc: '质感优先', prompt: '高价质感款，强调材质、镶嵌精度和品牌感。' },
];

const COST_LEVELS: Option[] = [
  { key: 'factory_safe', label: '工厂好做', desc: '普通工厂能打样', prompt: '普通首饰工厂好打样，避免过细结构和高风险工艺。' },
  { key: 'cost_control', label: '严格控成本', desc: '批发走量优先', prompt: '严格控成本，优先简单结构、小面积点缀和低风险材料。' },
  { key: 'balanced', label: '成本和质感平衡', desc: '默认推荐', prompt: '适度增加细节，但保持可量产和成本可控。' },
  { key: 'craft_first', label: '质感优先', desc: '允许加工艺', prompt: '质感优先，可以提升镶嵌、表面处理、宝石布局和精致工艺。' },
];

const optionPrompt = (items: Option[], key: string) => items.find((item) => item.key === key)?.prompt || key;
const optionLabel = (items: Option[], key: string) => items.find((item) => item.key === key)?.label || key;
const selectedPrompts = (items: Option[], keys: string[]) => keys.map((key) => optionPrompt(items, key));
const selectedLabels = (items: Option[], keys: string[]) => keys.map((key) => optionLabel(items, key));
const cleanSuggestionText = (value: string) => value.replace(/^\s*\d+[.、)\]:]\s*/, '').replace(/^["'“”]+|["'“”]+$/g, '').trim();
const suggestionLabel = (value: string) => cleanSuggestionText(value).replace(/^按这个方向改[:：]?/, '').slice(0, 14);

const parseCachedAnalysis = (value?: string | null): AnalysisResult | null => {
  if (!value) return null;
  try {
    return JSON.parse(value) as AnalysisResult;
  } catch {
    return null;
  }
};

const analysisText = (analysis: AnalysisResult | null) => {
  if (!analysis) return '';
  return [
    analysis.summary,
    analysis.category,
    analysis.silhouette,
    analysis.color,
    analysis.material,
    analysis.style,
    ...(analysis.elements || []),
    ...(analysis.modifiableParts || []),
    ...(analysis.recommendedElements || []),
  ].filter(Boolean).join(' ').toLowerCase();
};

function normalizeAnalysisCategory(analysis: AnalysisResult | null, fallback: string) {
  const text = analysisText(analysis);
  const direct = JEWELRY_CATEGORY_OPTIONS.find((item) => text.includes(item.key) || text.includes(item.label.toLowerCase()));
  if (direct) return direct.key;
  if (/necklace|pendant|吊坠|项链/.test(text)) return 'necklace';
  if (/ring|戒指|指环/.test(text)) return 'ring';
  if (/earring|earrings|ear\s|耳饰|耳环|耳钉/.test(text)) return 'earring';
  if (/bracelet|bangle|手链|手镯/.test(text)) return 'bracelet';
  if (/brooch|胸针/.test(text)) return 'brooch';
  if (/hair|发夹|发饰/.test(text)) return 'hair_accessory';
  if (/set|套装/.test(text)) return 'set';
  return fallback;
}

function normalizeAnalysisMaterial(analysis: AnalysisResult | null, fallback: string) {
  const text = analysisText(analysis);
  const direct = JEWELRY_MATERIAL_OPTIONS.find((item) => text.includes(item.key) || text.includes(item.label.toLowerCase()));
  if (direct) return direct.key;
  if (/white gold|白金|铂金/.test(text)) return 'white_gold';
  if (/gold|黄金|金色|18k|14k/.test(text)) return 'gold';
  if (/silver|银色|925|sterling/.test(text)) return 'silver';
  if (/pearl|珍珠/.test(text)) return 'pearl';
  if (/diamond|钻石|锆石|zircon/.test(text)) return 'diamond';
  if (/gem|sapphire|ruby|emerald|crystal|宝石|彩宝|蓝宝|红宝|祖母绿|水晶/.test(text)) return 'colored_gemstone';
  if (/enamel|珐琅/.test(text)) return 'enamel';
  if (/inlay|setting|镶嵌/.test(text)) return 'inlay';
  if (/chain|链条/.test(text)) return 'chain';
  if (/engraving|雕刻|刻字/.test(text)) return 'engraving';
  if (/brushed|拉丝/.test(text)) return 'brushed';
  if (/polished|抛光/.test(text)) return 'polished';
  return fallback;
}

function inferMarketFromAnalysis(analysis: AnalysisResult | null, fallback: string) {
  const text = analysisText(analysis);
  if (/live|直播|爆款|主播/.test(text)) return 'cn_live';
  if (/middle east|arab|中东|华丽|奢华/.test(text)) return 'middle_east';
  if (/minimal|simple|欧美|western|独立站|ins|instagram/.test(text)) return 'western_ecom';
  if (/korea|japan|日韩|日常|小巧/.test(text)) return 'jp_kr_daily';
  if (/wholesale|批发|走量|低价|成本/.test(text)) return 'sea_wholesale';
  return fallback;
}

function inferPriceBandFromAnalysis(analysis: AnalysisResult | null, fallback: string) {
  const text = analysisText(analysis);
  if (/premium|luxury|高级|高端|礼物|送礼|钻石|宝石/.test(text)) return 'margin';
  if (/wholesale|批发|低价|引流|成本/.test(text)) return 'traffic';
  if (/volume|走量|日常|百搭/.test(text)) return 'volume';
  return fallback;
}

function inferCostLevelFromAnalysis(analysis: AnalysisResult | null, fallback: string) {
  const text = analysisText(analysis);
  if (/复杂|镶嵌|雕刻|宝石|精致|高级|craft|inlay/.test(text)) return 'craft_first';
  if (/批发|低价|成本|简单|量产/.test(text)) return 'cost_control';
  return fallback;
}

function inferGoalFromAnalysis(feature: JewelryFeature, analysis: AnalysisResult | null) {
  const text = analysisText(analysis);
  if (feature === 'add_element') {
    if (/礼物|送礼|gift|情侣|纪念/.test(text)) return 'gift_story';
    if (/宝石|钻石|彩宝|gem|diamond|sapphire|zircon/.test(text)) return 'gem_focus';
    if (/工艺|镶嵌|雕刻|craft|inlay/.test(text)) return 'premium_craft';
    return 'ten_second_pitch';
  }
  if (feature === 'fusion') return 'a_main_b_detail';
  if (feature === 'jewelry_series') {
    if (/批发|走量|wholesale|成本/.test(text)) return 'wholesale_board';
    if (/礼物|送礼|gift|情侣|纪念/.test(text)) return 'gift_board';
    if (/欧美|western|独立站|instagram|ins/.test(text)) return 'cross_border_board';
    return 'livestream_board';
  }
  if (feature === 'jewelry_photoshoot') {
    if (/礼物|送礼|gift/.test(text)) return 'gift_box';
    if (/直播|live/.test(text)) return 'live_cover';
    if (/小红书|instagram|ins|社媒|social/.test(text)) return 'social_lifestyle';
    return 'white_main';
  }
  if (/高级|高端|奢华|礼物|送礼|diamond|宝石|钻石/.test(text)) return 'profit_upgrade';
  if (/直播|live|爆款|主播/.test(text)) return 'livestream_hook';
  if (/欧美|western|minimal|simple|独立站/.test(text)) return 'global_minimal';
  if (/日韩|korea|japan|日常|小巧/.test(text)) return 'jp_kr_daily';
  if (/中东|middle east|华丽/.test(text)) return 'middle_east_luxe';
  return 'safe_upgrade';
}

function recommendedChipsFromAnalysis(analysis: AnalysisResult | null) {
  const text = analysisText(analysis);
  return {
    preserveItems: [
      'outline',
      /宝石|钻石|彩宝|gem|diamond|sapphire|zircon|pearl|珍珠/.test(text) ? 'gem_color' : '',
      /chain|链条|项链|手链/.test(text) ? 'chain' : '',
      /镶嵌|setting|inlay/.test(text) ? 'setting' : '',
      /gold|silver|金色|银色|白金|黄金/.test(text) ? 'metal_tone' : '',
    ].filter(Boolean) as string[],
    sellingPoints: [
      /宝石|钻石|彩宝|gem|diamond|sapphire|zircon/.test(text) ? 'gemstone' : '',
      /礼物|送礼|gift|情侣|纪念/.test(text) ? 'gift' : '',
      /chain|链条|叠戴|stack/.test(text) ? 'stacking' : '',
      /雕刻|刻字|engraving/.test(text) ? 'engraving' : '',
      /纹理|texture|拉丝|抛光/.test(text) ? 'texture' : '',
    ].filter(Boolean) as string[],
  };
}

export default function GenerationPage() {
  const params = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user, refreshUser } = useAuth();
  const { map: featurePricingMap } = useFeaturePricing();
  const { history, showHistory, toggleHistory, clearHistory, addRecord } = useGenerationHistory();
  const { activeStyleId, currentReferenceImageId, activeStyleProject } = useActiveStyle();
  const routeState = location.state as RouteState;
  const feature = normalizeFeature(params.feature);
  const meta = FEATURE_META[feature];

  const [referenceImage, setReferenceImage] = useState<ImageAsset | null>(routeState?.preselectImage || null);
  const [secondaryImage, setSecondaryImage] = useState<ImageAsset | null>(null);
  const [mode, setMode] = useState<Mode>('auto');
  const [reshapeAdvancedOpen, setReshapeAdvancedOpen] = useState(false);
  const [addElementAdvancedOpen, setAddElementAdvancedOpen] = useState(false);
  const [seriesAdvancedEnabled, setSeriesAdvancedEnabled] = useState(false);
  const [category, setCategory] = useState('ring');
  const [material, setMaterial] = useState('gold');
  const [businessGoal, setBusinessGoal] = useState(defaultGoal(feature));
  const [market, setMarket] = useState('auto');
  const [priceBand, setPriceBand] = useState('auto');
  const [costLevel, setCostLevel] = useState('balanced');
  const [variation, setVariation] = useState('normal');
  const [requirements, setRequirements] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [task, setTask] = useState<GenerationTask | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(parseCachedAnalysis(routeState?.preselectImage?.analysisResult));
  const [analysisStatus, setAnalysisStatus] = useState<AnalysisStatus>(analysis ? 'ready' : 'idle');
  const [analysisError, setAnalysisError] = useState('');
  const autoAnalyzeImageIdRef = useRef<string | null>(analysis && routeState?.preselectImage?.id ? routeState.preselectImage.id : null);
  const appliedAnalysisImageIdRef = useRef<string | null>(null);

  const [preserveItems, setPreserveItems] = useState<string[]>(['outline', 'gem_color']);
  const [changeItems, setChangeItems] = useState<string[]>(['proportion', 'craft']);
  const [sellingPoints, setSellingPoints] = useState<string[]>(['gemstone', 'gift']);
  const [fusionBlendA, setFusionBlendA] = useState(65);
  const [fusionBodySource, setFusionBodySource] = useState<'A' | 'B' | 'AI'>('A');
  const [fusionGemSource, setFusionGemSource] = useState<'A' | 'B' | 'AI'>('A');
  const [fusionChainSource, setFusionChainSource] = useState<'A' | 'B' | 'AI'>('B');
  const [seriesMix, setSeriesMix] = useState('same_category');
  const [photoScenes, setPhotoScenes] = useState<string[]>(['white', 'gift_box', 'wearing']);
  const [photoFidelity, setPhotoFidelity] = useState('strict');
  const [reshapeSuggestions, setReshapeSuggestions] = useState<string[]>([]);
  const [addElementSuggestions, setAddElementSuggestions] = useState<string[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<number[]>([]);
  const [selectedSellingVariants, setSelectedSellingVariants] = useState<number[]>([]);
  const [suggestionLoading, setSuggestionLoading] = useState(false);

  const isFusion = feature === 'fusion';
  const isPhotoshoot = feature === 'jewelry_photoshoot';
  const isSeries = feature === 'jewelry_series';
  const resultImage = (task as any)?.resultImage as ImageAsset | undefined;
  const isGenerating = submitting || !!task?.id && !isTerminalTaskStatus(task.status);
  const canExtractSingle = !isPhotoshoot;
  const featurePricing = featurePricingMap[feature];
  const currentFeatureCost = featurePricing?.pointsCost ?? meta.cost;
  const currentFeatureEnabled = featurePricing?.isEnabled !== false;
  const styleProjectIdForTask = routeState?.activeProjectId || activeStyleId || referenceImage?.styleProjectId || undefined;
  const taskStorageKey = `${INFLIGHT_TASK_STORAGE_PREFIX}${styleProjectIdForTask || 'none'}`;
  const activeGoalOptions = goalOptionsForFeature(feature);
  const materialOptions = useMemo(() => JEWELRY_MATERIAL_OPTIONS, []);
  const preserveOptions = useMemo(() => getJewelryPreserveOptions(category), [category]);
  const changeOptions = useMemo(() => getJewelryChangeOptions(category), [category]);
  const sellingOptions = useMemo(() => getJewelrySellingOptions(category), [category]);
  const photoSceneOptions = useMemo(() => getJewelryPhotoSceneOptions(category), [category]);
  const seriesMixOptions = useMemo(() => getJewelrySeriesMixOptions(category), [category]);
  const fusionSourceOptions = useMemo(() => getJewelryFusionSourceLabels(category), [category]);

  const switchMode = useCallback((nextMode: Mode) => {
    setMode(nextMode);
    setError('');
    if (nextMode === 'auto') {
      setReshapeAdvancedOpen(false);
      setAddElementAdvancedOpen(false);
      setSeriesAdvancedEnabled(false);
      setAdvancedOpen(false);
      return;
    }
    setReshapeAdvancedOpen(feature === 'reshape');
    setAddElementAdvancedOpen(feature === 'add_element');
    setSeriesAdvancedEnabled(feature === 'jewelry_series');
    setAdvancedOpen(!['reshape', 'add_element', 'jewelry_series'].includes(feature));
    setSelectedVariants([]);
    setSelectedSellingVariants([]);
  }, [feature]);

  const rememberFeatureTask = useCallback((featureKey: string, nextTask: GenerationTask | { id: string; referenceImageId?: string; styleProjectId?: string }) => {
    if (!nextTask?.id) return;
    const map = readStoredTaskMap(taskStorageKey);
    map[featureKey] = {
      taskId: nextTask.id,
      referenceImageId: (nextTask as any).referenceImageId || referenceImage?.id,
      styleProjectId: (nextTask as any).styleProjectId || styleProjectIdForTask,
      createdAt: Date.now(),
    };
    writeStoredTaskMap(taskStorageKey, map);
  }, [referenceImage?.id, styleProjectIdForTask, taskStorageKey]);

  const forgetFeatureTask = useCallback((featureKey: string) => {
    const map = readStoredTaskMap(taskStorageKey);
    if (!map[featureKey]) return;
    delete map[featureKey];
    writeStoredTaskMap(taskStorageKey, map);
  }, [taskStorageKey]);

  const recoverRecentCreatedTask = useCallback(async () => {
    if (!referenceImage?.id) return null;
    try {
      const res = await listTasks({
        page: 1,
        pageSize: 10,
        styleProjectId: styleProjectIdForTask,
      });
      const data = unwrapApiData<{ items?: GenerationTask[] }>(res);
      const recentThreshold = Date.now() - 3 * 60 * 1000;
      return (data?.items || []).find((item: any) => {
        const createdAt = new Date(item.createdAt).getTime();
        const isRecent = Number.isFinite(createdAt) && createdAt >= recentThreshold;
        return (
          isRecent &&
          item.feature === feature &&
          item.referenceImageId === referenceImage.id &&
          ['queued', 'processing', 'succeeded'].includes(item.status)
        );
      }) || null;
    } catch {
      return null;
    }
  }, [feature, referenceImage?.id, styleProjectIdForTask]);

  const applyAnalysisRecommendations = useCallback((nextAnalysis: AnalysisResult | null, options: { force?: boolean } = {}) => {
    if (!nextAnalysis) return;
    const imageId = referenceImage?.id || routeState?.preselectImage?.id || '';
    if (!options.force && imageId && appliedAnalysisImageIdRef.current === `${imageId}:${feature}`) return;

    setCategory((current) => normalizeAnalysisCategory(nextAnalysis, current));
    setMaterial((current) => normalizeAnalysisMaterial(nextAnalysis, current));
    setBusinessGoal(inferGoalFromAnalysis(feature, nextAnalysis));
    setMarket((current) => inferMarketFromAnalysis(nextAnalysis, current === 'auto' || options.force ? 'auto' : current));
    setPriceBand((current) => inferPriceBandFromAnalysis(nextAnalysis, current === 'auto' || options.force ? 'auto' : current));
    setCostLevel((current) => inferCostLevelFromAnalysis(nextAnalysis, current));

    const chips = recommendedChipsFromAnalysis(nextAnalysis);
    if (chips.preserveItems.length) setPreserveItems(chips.preserveItems);
    if (chips.sellingPoints.length) setSellingPoints(chips.sellingPoints);
    if (imageId) appliedAnalysisImageIdRef.current = `${imageId}:${feature}`;
  }, [feature, referenceImage?.id, routeState?.preselectImage?.id]);

  useEffect(() => {
    setMode(feature === 'fusion' ? 'manual' : 'auto');
    setReshapeAdvancedOpen(false);
    setAddElementAdvancedOpen(false);
    setBusinessGoal(analysis ? inferGoalFromAnalysis(feature, analysis) : defaultGoal(feature));
    setAdvancedOpen(false);
    setSeriesAdvancedEnabled(false);
    setTask(null);
    setError('');
  }, [feature]);

  useEffect(() => {
    if (!referenceImage?.id) return;
    let cancelled = false;
    const restoreTask = async () => {
      const stored = readStoredTaskMap(taskStorageKey)[feature];
      if (stored?.taskId) {
        try {
          const res = await getTask(stored.taskId);
          const restored = unwrapApiData<GenerationTask>(res);
          if (
            !cancelled &&
            restored?.id &&
            restored.feature === feature &&
            (!restored.referenceImageId || restored.referenceImageId === referenceImage.id)
          ) {
            setTask(restored);
            if (!isTerminalTaskStatus(restored.status)) rememberFeatureTask(feature, restored);
            return;
          }
        } catch {
          if (!cancelled) forgetFeatureTask(feature);
        }
      }

      const recovered = await recoverRecentCreatedTask();
      if (!cancelled && recovered?.id) {
        setTask(recovered);
        if (!isTerminalTaskStatus(recovered.status)) rememberFeatureTask(feature, recovered);
      }
    };
    restoreTask();
    return () => {
      cancelled = true;
    };
  }, [
    feature,
    forgetFeatureTask,
    recoverRecentCreatedTask,
    referenceImage?.id,
    rememberFeatureTask,
    taskStorageKey,
  ]);

  useEffect(() => {
    if (analysis) applyAnalysisRecommendations(analysis);
  }, [analysis, applyAnalysisRecommendations]);

  useEffect(() => {
    let cancelled = false;
    const loadReference = async () => {
      if (routeState?.preselectImage) {
        setReferenceImage(routeState.preselectImage);
        return;
      }
      const imageId = routeState?.preselectImageId || currentReferenceImageId;
      try {
        if (imageId) {
          const res = await getImage(imageId);
          if (!cancelled) setReferenceImage(unwrapApiData<ImageAsset>(res));
          return;
        }
        const projectId = routeState?.activeProjectId || activeStyleId;
        if (projectId) {
          const res = await listStyleProjectImages(projectId, {
            page: 1,
            pageSize: 24,
            role: 'reference,selected_style,original',
          });
          const data = unwrapApiData<{ items: ImageAsset[] }>(res);
          if (!cancelled) setReferenceImage(data?.items?.[0] || null);
          return;
        }
        if (!cancelled) setReferenceImage(null);
      } catch {
        if (!cancelled) setReferenceImage(null);
      }
    };
    loadReference();
    return () => {
      cancelled = true;
    };
  }, [activeStyleId, currentReferenceImageId, routeState?.activeProjectId, routeState?.preselectImage, routeState?.preselectImageId]);

  useEffect(() => {
    if (!referenceImage?.id) {
      setAnalysis(null);
      setAnalysisError('');
      setAnalysisStatus('idle');
      autoAnalyzeImageIdRef.current = null;
      appliedAnalysisImageIdRef.current = null;
      return;
    }

    const cached = parseCachedAnalysis(referenceImage.analysisResult);
    if (cached) {
      setAnalysis(cached);
      setAnalysisError('');
      setAnalysisStatus('ready');
      autoAnalyzeImageIdRef.current = referenceImage.id;
      applyAnalysisRecommendations(cached);
      return;
    }

    if (autoAnalyzeImageIdRef.current === referenceImage.id) return;
    autoAnalyzeImageIdRef.current = referenceImage.id;
    const requestImageId = referenceImage.id;
    setAnalysis(null);
    setAnalysisError('');
    setAnalysisStatus('analyzing');

    void analyzeImage(requestImageId)
      .then((res) => {
        if (autoAnalyzeImageIdRef.current !== requestImageId) return;
        const data = unwrapApiData<AnalysisResult>(res);
        setAnalysis(data);
        setAnalysisStatus('ready');
        applyAnalysisRecommendations(data);
        refreshUser().catch(() => undefined);
      })
      .catch((err: any) => {
        if (autoAnalyzeImageIdRef.current !== requestImageId) return;
        setAnalysis(null);
        setAnalysisStatus('failed');
        setAnalysisError(err?.message || '识别失败，不影响继续生成');
      });
  }, [applyAnalysisRecommendations, referenceImage?.analysisResult, referenceImage?.id, refreshUser]);

  useEffect(() => {
    if (!task?.id || isTerminalTaskStatus(task.status)) return;
    rememberFeatureTask(feature, task);
    const timer = window.setInterval(async () => {
      try {
        const res = await getTask(task.id);
        const updated = unwrapApiData<GenerationTask>(res);
        setTask(updated);
        if (!isTerminalTaskStatus(updated?.status)) {
          rememberFeatureTask(feature, updated);
        }
      } catch {
        window.clearInterval(timer);
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [feature, rememberFeatureTask, task]);

  useEffect(() => {
    if (task?.id && isTerminalTaskStatus(task.status)) {
      forgetFeatureTask(task.feature || feature);
      refreshUser().catch(() => undefined);
    }
  }, [feature, forgetFeatureTask, refreshUser, task?.feature, task?.id, task?.status]);

  useEffect(() => {
    if (!task?.id || task.status !== 'succeeded' || !resultImage || !referenceImage) return;
    addRecord({
      id: task.id,
      feature: task.feature || feature,
      category: task.category || category,
      material: task.material || material,
      silhouette: (task.feature || feature) === 'jewelry_series' ? '货盘 2x2' : (task.feature || feature) === 'jewelry_photoshoot' ? '展示图' : selectedLabels(changeOptions, changeItems).join('、'),
      requirements: task.requirements || requirements,
      selectedElements: [
        optionLabel(goalOptionsForFeature(feature), businessGoal),
        optionLabel(MARKETS, market),
        optionLabel(PRICE_BANDS, priceBand),
      ],
      analysisColor: analysis?.color || selectedLabels(sellingOptions, sellingPoints).join('、'),
      analysisStyle: analysis?.style || optionLabel(COST_LEVELS, costLevel),
      referenceImageId: task.referenceImageId || referenceImage.id,
      referenceImagePath: (task as any).referenceImage?.filePath || referenceImage.filePath,
      resultImagePath: resultImage.filePath,
      createdAt: new Date(task.updatedAt || task.createdAt || Date.now()).toLocaleString(),
      genderGroup: optionLabel(MARKETS, market),
    });
  }, [
    addRecord,
    analysis?.color,
    analysis?.style,
    businessGoal,
    category,
    changeItems,
    changeOptions,
    costLevel,
    feature,
    market,
    material,
    priceBand,
    referenceImage,
    requirements,
    resultImage,
    sellingOptions,
    sellingPoints,
    task?.createdAt,
    task?.feature,
    task?.material,
    task?.category,
    task?.id,
    task?.referenceImageId,
    task?.requirements,
    task?.status,
    task?.updatedAt,
  ]);

  const uploadSecondary = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      const res = await uploadImage(file, {
        styleProjectId: routeState?.activeProjectId || activeStyleId || undefined,
        role: 'reference',
      });
      setSecondaryImage(unwrapApiData<ImageAsset>(res));
    } catch (err: any) {
      setError(err?.message || '图 B 上传失败');
    }
  };

  const buildGenerationOptions = useCallback(() => {
    const goal = optionPrompt(goalOptionsForFeature(feature), businessGoal);
    const reshapeVariantDescriptions = selectedVariants.map((index) => reshapeSuggestions[index]).filter(Boolean);
    const sellingVariantDescriptions = selectedSellingVariants.map((index) => addElementSuggestions[index]).filter(Boolean);
    const isManual = mode === 'manual';
    return {
      mode: mode === 'manual'
        ? feature === 'reshape' && reshapeVariantDescriptions.length > 0
          ? 'variant_grid'
          : feature === 'fusion'
            ? 'fusion_grid'
          : 'manual'
        : feature === 'jewelry_series'
          ? 'jewelry_series_grid'
          : feature === 'jewelry_photoshoot'
            ? 'jewelry_photoshoot_grid'
            : 'auto',
      jewelryWorkflowVersion: 'boss-workbench-v2',
      jewelryMode: isManual ? '手动精细控制' : '老板一键自动',
      autoAnalyzed: !!analysis,
      analysis,
      analysisSummary: analysis?.summary || undefined,
      businessGoal: isManual || feature === 'fusion' ? undefined : goal,
      selectedVariantDescriptions: isManual && reshapeVariantDescriptions.length > 0 ? reshapeVariantDescriptions : undefined,
      sellingPointDirections: isManual && sellingVariantDescriptions.length > 0 ? sellingVariantDescriptions : undefined,
      market: isManual ? optionPrompt(MARKETS, market) : undefined,
      priceBand: isManual ? optionPrompt(PRICE_BANDS, priceBand) : undefined,
      costLevel: isManual ? optionPrompt(COST_LEVELS, costLevel) : undefined,
      variation: isManual ? variation : undefined,
      userRequirements: requirements.trim() || undefined,
      preserveItems: isManual && feature === 'reshape' ? selectedPrompts(preserveOptions, preserveItems) : undefined,
      changeItems: isManual && feature === 'reshape' ? selectedPrompts(changeOptions, changeItems) : undefined,
      sellingPoints: isManual && feature === 'add_element' ? selectedPrompts(sellingOptions, sellingPoints) : undefined,
      fusionBlendA: feature === 'fusion' ? fusionBlendA : undefined,
      fusionBodySource: feature === 'fusion' ? `${fusionSourceOptions.body}：${fusionBodySource === 'AI' ? 'AI 判断' : `来自图 ${fusionBodySource}`}` : undefined,
      fusionGemSource: feature === 'fusion' ? `${fusionSourceOptions.gem}：${fusionGemSource === 'AI' ? 'AI 判断' : `来自图 ${fusionGemSource}`}` : undefined,
      fusionChainSource: feature === 'fusion' ? `${fusionSourceOptions.structure}：${fusionChainSource === 'AI' ? 'AI 判断' : `来自图 ${fusionChainSource}`}；${fusionSourceOptions.categoryHint}` : undefined,
      seriesMix: isManual && feature === 'jewelry_series' ? optionPrompt(seriesMixOptions, seriesMix) : undefined,
      seriesRoles: feature === 'jewelry_series' ? ['引流款', '走量款', '利润款', '差异款'] : undefined,
      photoshootScenes: isManual && feature === 'jewelry_photoshoot' ? selectedPrompts(photoSceneOptions, photoScenes) : undefined,
      photoshootFidelity: isManual && feature === 'jewelry_photoshoot' ? photoFidelity : undefined,
      reshapeIntent: feature === 'reshape' && !isManual ? goal : undefined,
      addElementIntent: feature === 'add_element' ? (isManual && sellingVariantDescriptions.length ? sellingVariantDescriptions.join('；') : !isManual ? goal : undefined) : undefined,
      jewelryDirection: isManual || feature === 'fusion' ? undefined : goal,
      jewelryVariation: isManual ? variation : undefined,
      jewelryChannel: isManual ? optionPrompt(MARKETS, market) : undefined,
      jewelryPriceBand: isManual ? optionPrompt(PRICE_BANDS, priceBand) : undefined,
      jewelryCostLevel: isManual ? optionPrompt(COST_LEVELS, costLevel) : undefined,
    };
  }, [
    addElementSuggestions,
    analysis,
    businessGoal,
    changeItems,
    changeOptions,
    costLevel,
    feature,
    fusionBlendA,
    fusionBodySource,
    fusionChainSource,
    fusionGemSource,
    fusionSourceOptions,
    market,
    mode,
    photoFidelity,
    photoSceneOptions,
    photoScenes,
    preserveItems,
    preserveOptions,
    priceBand,
    requirements,
    reshapeSuggestions,
    sellingOptions,
    sellingPoints,
    selectedSellingVariants,
    selectedVariants,
    seriesMix,
    seriesMixOptions,
    variation,
  ]);

  const submit = async () => {
    if (!referenceImage) {
      setError('请先回首页选择母款图，再进入改款工作台');
      return;
    }
    if (feature === 'fusion' && !secondaryImage) {
      setError('两款融合需要上传图 B');
      return;
    }
    if (feature === 'jewelry_photoshoot' && photoScenes.length === 0) {
      setError('请至少选择一个展示图场景');
      return;
    }
    if (mode === 'manual' && feature === 'reshape' && selectedVariants.length > 0 && selectedVariants.length !== 4) {
      setError('已选择改法方向时，请选满 4 种再生成四宫格');
      return;
    }
    if (mode === 'manual' && feature === 'add_element' && selectedSellingVariants.length > 0 && selectedSellingVariants.length !== 4) {
      setError('已选择卖点方向时，请选满 4 种再生成四宫格');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await createTask({
        feature,
        category,
        material,
        requirements: buildRequirementSummary(feature, mode, {
          businessGoal: optionLabel(goalOptionsForFeature(feature), businessGoal),
          market: optionLabel(MARKETS, market),
          priceBand: optionLabel(PRICE_BANDS, priceBand),
          costLevel: optionLabel(COST_LEVELS, costLevel),
          requirements,
        }),
        referenceImageId: referenceImage.id,
        secondaryImageId: secondaryImage?.id,
        styleProjectId: routeState?.activeProjectId || activeStyleId || referenceImage.styleProjectId || undefined,
        generationOptions: buildGenerationOptions(),
      });
      const created = unwrapApiData<GenerationTask>(res);
      setTask(created);
      rememberFeatureTask(created.feature || feature, created);
      refreshUser().catch(() => undefined);
      toast.success('任务已创建，正在生成');
    } catch (err: any) {
      const message = String(err?.message || '');
      if (message.toLowerCase().includes('timeout') || err?.code === 'ECONNABORTED') {
        const recovered = await recoverRecentCreatedTask();
        if (recovered?.id) {
          setTask(recovered);
          rememberFeatureTask(recovered.feature || feature, recovered);
          setError('');
          toast.success('已找回刚创建的任务，继续同步生成进度');
          refreshUser().catch(() => undefined);
        } else {
          setError('创建任务请求超时，任务可能已经创建，请先去首页最近生成查看，避免重复扣积分。');
        }
      } else {
        setError(message || '创建任务失败');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submitDisabled = submitting || isGenerating || !currentFeatureEnabled;

  useEffect(() => {
    const keepSelected = (selected: string[], options: Option[], fallback: string[]) => {
      const allowed = new Set(options.map((item) => item.key));
      const next = selected.filter((item) => allowed.has(item));
      return next.length > 0 ? next : fallback.filter((item) => allowed.has(item));
    };

    setPreserveItems((current) => keepSelected(current, preserveOptions, ['outline', 'gem_color']));
    setChangeItems((current) => keepSelected(current, changeOptions, ['proportion', 'craft']));
    setSellingPoints((current) => keepSelected(current, sellingOptions, ['gemstone', 'gift']));
    setPhotoScenes((current) => keepSelected(current, photoSceneOptions, ['white', 'gift_box', 'wearing']));
    setSeriesMix((current) => seriesMixOptions.some((item) => item.key === current) ? current : seriesMixOptions[0]?.key || 'same_category');
  }, [changeOptions, photoSceneOptions, preserveOptions, sellingOptions, seriesMixOptions]);

  const loadJewelrySuggestions = async (purpose: 'reshape' | 'add_element') => {
    if (!referenceImage) {
      setError('请先选择母款图');
      return;
    }
    setSuggestionLoading(true);
    setError('');
    if (purpose === 'reshape') {
      setReshapeSuggestions([]);
      setSelectedVariants([]);
    } else {
      setAddElementSuggestions([]);
      setSelectedSellingVariants([]);
    }
    try {
      const res = await aiAnalyzeVariants({
        purpose,
        category,
        material,
        requirements: [
          analysis ? `母款识别：${analysis.summary || ''}；品类=${analysis.category || category}；结构=${analysis.silhouette || ''}；颜色=${analysis.color || ''}；材质=${analysis.material || material}；风格=${analysis.style || ''}；元素=${analysis.elements?.join('、') || ''}` : '',
          `手动参数：类目=${optionLabel(JEWELRY_CATEGORY_OPTIONS.map((item) => ({ ...item, desc: '', prompt: item.label })), category)}；主材质/工艺=${optionLabel(JEWELRY_MATERIAL_OPTIONS.map((item) => ({ ...item, desc: '', prompt: item.label })), material)}；目标市场=${optionLabel(MARKETS, market)}；价格策略=${optionLabel(PRICE_BANDS, priceBand)}；成本工艺=${optionLabel(COST_LEVELS, costLevel)}；变化幅度=${variation}`,
          purpose === 'reshape' ? `手动改款控制：尽量保留=${selectedLabels(preserveOptions, preserveItems).join('、') || 'AI判断'}；主要修改=${selectedLabels(changeOptions, changeItems).join('、') || 'AI判断'}` : '',
          purpose === 'add_element' ? `手动卖点控制：加什么卖点=${selectedLabels(sellingOptions, sellingPoints).join('、') || 'AI判断'}` : '',
          requirements.trim(),
        ].filter(Boolean).join('。'),
      });
      const data = unwrapApiData<{ variants?: string[] }>(res);
      const unique = Array.from(new Set((data?.variants || []).map(cleanSuggestionText).filter(Boolean))).slice(0, 40);
      if (purpose === 'reshape') {
        setReshapeSuggestions(unique);
      } else {
        setAddElementSuggestions(unique);
      }
      refreshUser().catch(() => undefined);
    } catch (err: any) {
      setError(err?.message || '生成首饰方向失败，请稍后重试');
    } finally {
      setSuggestionLoading(false);
    }
  };

  const toggleVariantSelection = (index: number) => {
    setSelectedVariants((current) => {
      if (current.includes(index)) return current.filter((item) => item !== index);
      if (current.length >= 4) {
        setError('最多选择 4 种方向');
        return current;
      }
      setError('');
      return [...current, index];
    });
  };

  const toggleSellingVariantSelection = (index: number) => {
    setSelectedSellingVariants((current) => {
      if (current.includes(index)) return current.filter((item) => item !== index);
      if (current.length >= 4) {
        setError('最多选择 4 种卖点方向');
        return current;
      }
      setError('');
      return [...current, index];
    });
  };

  return (
    <main className="mx-auto max-w-7xl pb-12">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <BackButton to="/" hint="返回首页" />
          <h1 className="mt-4 text-3xl font-bold tracking-normal text-slate-950">{meta.title}</h1>
          <p className="mt-2 text-sm text-slate-500">{meta.desc}</p>
        </div>
        <div
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-white/70 px-4 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-white/70"
          title={`可用积分 ${user?.pointsBalance ?? 0}`}
        >
          <Coins size={17} className="text-amber-500" />
          <span>{user?.pointsBalance ?? 0}</span>
          <span className="text-xs font-medium text-slate-400">积分</span>
        </div>
      </div>

      {!currentFeatureEnabled && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          当前功能已被管理员暂时关闭。
        </div>
      )}

      <StyleFlowProgress current="generate" compact className="mb-5" />

      <nav className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {FEATURE_ORDER.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.key}
              to={`/generate/${item.key}`}
              className={({ isActive }) =>
                `inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  isActive ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25' : 'bg-white/70 text-slate-600 ring-1 ring-slate-200 hover:bg-white'
                }`
              }
            >
              <Icon size={16} />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-white/70 bg-white/65 p-3 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-6 text-slate-500">
          {meta.desc} - {currentFeatureEnabled ? `${currentFeatureCost} 积分` : '功能已关闭'}
        </p>
        <button
          type="button"
          onClick={toggleHistory}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/70 bg-white/70 px-3 py-2 text-sm font-medium text-slate-600 shadow-sm transition-colors hover:text-blue-700"
        >
          <History size={15} />
          生成记录
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-lg bg-blue-100 px-1.5 text-xs font-bold text-blue-700">
            {history.length}
          </span>
          {showHistory ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {showHistory && (
        <HistoryPanel
          history={history}
          onClear={clearHistory}
          onOpenWorkbench={(id) => navigate(`/workbench/${id}`)}
          onOpenTask={(id) => navigate(`/tasks/${id}`)}
        />
      )}

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="min-w-0 space-y-5 lg:col-span-3">
          <ReferencePanel
            activeStyleName={activeStyleProject?.name}
            referenceImage={referenceImage}
            analysis={analysis}
            analysisStatus={analysisStatus}
            analysisError={analysisError}
            onApplyAnalysis={() => applyAnalysisRecommendations(analysis, { force: true })}
            onPreview={(src) => setPreviewSrc(src)}
            onChangeReference={() => navigate('/')}
          />

          <section className="card p-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-950">生成设置</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {isFusion ? '上传图 B，控制新款更像图 A 还是图 B。' : '自动版和手动版二选一；自动让 AI 判断，手动才提交专业参数。'}
                </p>
              </div>
              {!isFusion && (
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button type="button" className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${mode === 'auto' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`} onClick={() => switchMode('auto')}>
                    自动版
                  </button>
                  <button type="button" className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${mode === 'manual' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`} onClick={() => switchMode('manual')}>
                    手动版
                  </button>
                </div>
              )}
            </div>

            <div className={`mb-5 rounded-2xl border p-4 ${mode === 'auto' && !isFusion ? 'border-blue-100 bg-blue-50/60' : 'border-slate-200 bg-slate-50/70'}`}>
              <div className="flex items-start gap-2">
                {mode === 'auto' && !isFusion ? <Sparkles size={18} className="mt-0.5 text-blue-600" /> : <Settings2 size={18} className="mt-0.5 text-slate-600" />}
                <div>
                  <div className="font-semibold text-slate-950">
                    {isFusion ? '融合方式：图 A 做母款，图 B 做参考款' : mode === 'auto' ? '自动版：老板说方向，AI 补专业参数' : '手动版：老板自己锁定专业参数'}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {isFusion
                      ? '像服饰融合一样，先上传第二张参考图，再用比例控制 A/B 影响。不要在这里堆太多专业下拉，具体要求写在下面即可。'
                      : mode === 'auto'
                      ? '不会提交市场、价格、成本、结构、40 条选择等手动字段；只使用母款分析、生意目标和补充要求。'
                      : '会提交类目、材质、市场、价格、成本、变化幅度、本功能手动控制项；也可以先生成 40 条方向后选 4 条。'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mb-5 grid gap-4 sm:grid-cols-2">
              <SelectField label="首饰类目" value={category} onChange={setCategory} options={JEWELRY_CATEGORY_OPTIONS.map((item) => ({ ...item, desc: '', prompt: item.label }))} />
              <SelectField label="主材质 / 工艺" value={material} onChange={setMaterial} options={materialOptions.map((item) => ({ ...item, desc: '', prompt: item.label }))} />
            </div>

            {!isFusion && (mode === 'auto' ? (
              <FeatureGoalPanel
                feature={feature}
                options={activeGoalOptions}
                value={businessGoal}
                onChange={setBusinessGoal}
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="font-semibold text-slate-950">手动控制方向</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  手动版不再叠加生意目标。请直接用下面的专业参数、40 条方向选择和补充要求控制结果。
                </p>
              </div>
            ))}

            {mode === 'manual' && feature === 'reshape' && (
              <ManualBlock title="手动改款控制">
                <ChipSelect label="尽量保留" value={preserveItems} onChange={setPreserveItems} options={preserveOptions} multi />
                <ChipSelect label="主要修改" value={changeItems} onChange={setChangeItems} options={changeOptions} multi />
              </ManualBlock>
            )}

            {mode === 'manual' && feature === 'add_element' && (
              <ManualBlock title="卖点增强控制">
                <ChipSelect label="加什么卖点" value={sellingPoints} onChange={setSellingPoints} options={sellingOptions} multi />
              </ManualBlock>
            )}

            {feature === 'fusion' && (
              <FusionPanel
                secondaryImage={secondaryImage}
                blendA={fusionBlendA}
                onUpload={uploadSecondary}
                onPreview={(src) => setPreviewSrc(src)}
                onBlendChange={setFusionBlendA}
                sourceLabels={fusionSourceOptions}
                bodySource={fusionBodySource}
                gemSource={fusionGemSource}
                structureSource={fusionChainSource}
                onBodySourceChange={setFusionBodySource}
                onGemSourceChange={setFusionGemSource}
                onStructureSourceChange={setFusionChainSource}
              />
            )}

            {feature === 'jewelry_series' && (
              mode === 'manual' && (
                <ManualBlock title="货盘结构">
                  <RadioGrid
                    value={seriesMix}
                    onChange={setSeriesMix}
                    options={seriesMixOptions}
                  />
                </ManualBlock>
              )
            )}

            {mode === 'manual' && feature === 'jewelry_photoshoot' && (
              <ManualBlock title="展示图用途">
                <ChipSelect label="场景" value={photoScenes} onChange={setPhotoScenes} options={photoSceneOptions} multi />
                <RadioGrid
                  value={photoFidelity}
                  onChange={setPhotoFidelity}
                  options={[
                    { key: 'strict', label: '严格保持款式', desc: '不改结构，只换展示方式', prompt: '' },
                    { key: 'beautify', label: '允许轻微美化', desc: '提升光泽和商品质感', prompt: '' },
                  ]}
                />
              </ManualBlock>
            )}

            {mode === 'manual' && !isFusion && (
              <div className="mt-5 grid gap-4">
                <ChipSelect label="目标市场" value={[market]} onChange={(next) => setMarket(next[0] || 'auto')} options={MARKETS} />
                <ChipSelect label="价格策略" value={[priceBand]} onChange={(next) => setPriceBand(next[0] || 'auto')} options={PRICE_BANDS} />
                <ChipSelect label="成本工艺" value={[costLevel]} onChange={(next) => setCostLevel(next[0] || 'balanced')} options={COST_LEVELS} />
                {feature !== 'jewelry_photoshoot' && (
                  <RadioGrid
                    value={variation}
                    onChange={setVariation}
                    options={[
                      { key: 'stable', label: '轻改', desc: '稳妥、保留识别点', prompt: '' },
                      { key: 'normal', label: '中改', desc: '差异明显但能量产', prompt: '' },
                      { key: 'bold', label: '大改', desc: '更大胆、更有记忆点', prompt: '' },
                    ]}
                  />
                )}
              </div>
            )}

            <FieldBlock title={isFusion ? '融合要求（可选）' : mode === 'auto' ? '自动版补充要求（可不填）' : '手动版具体要求'}>
              <textarea
                className="input min-h-[116px] resize-y"
                value={requirements}
                onChange={(event) => setRequirements(event.target.value)}
                placeholder={placeholderForFeature(feature)}
              />
            </FieldBlock>

            {mode === 'manual' && feature === 'reshape' && (
              <SuggestionPicker
                title="适合这款首饰的改法"
                desc="会结合上面已选的类目、材质、市场、价格、成本、保留/修改点和具体要求，生成 40 个真实可打样方向；选 4 个生成四宫格，不选则按手动参数直接生成。"
                actionLabel="生成 40 种改法"
                loading={suggestionLoading}
                suggestions={reshapeSuggestions}
                selected={selectedVariants}
                onGenerate={() => loadJewelrySuggestions('reshape')}
                onToggle={toggleVariantSelection}
              />
            )}

            {mode === 'manual' && feature === 'add_element' && (
              <SuggestionPicker
                title="适合这款首饰的卖点"
                desc="会结合上面已选的类目、材质、市场、价格、成本、卖点控制和具体要求，生成 40 个可点击卖点方向；最多选 4 个。"
                actionLabel="生成 40 种卖点"
                loading={suggestionLoading}
                suggestions={addElementSuggestions}
                selected={selectedSellingVariants}
                onGenerate={() => loadJewelrySuggestions('add_element')}
                onToggle={toggleSellingVariantSelection}
              />
            )}
            {error && <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>}

            <button className="btn btn-primary mt-5 w-full py-3 text-base" onClick={submit} disabled={submitDisabled}>
              {submitting || isGenerating ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              {submitting || isGenerating ? '生成中...' : `${meta.action}（${currentFeatureCost} 积分）`}
            </button>
          </section>
        </div>

        <ResultPanel
          feature={feature}
          meta={meta}
          task={task}
          resultImage={resultImage}
          isGenerating={isGenerating}
          onPreview={(src) => setPreviewSrc(src)}
          onReset={() => setTask(null)}
          onWorkbench={(id) => navigate(`/workbench/${id}`)}
          onTask={(id) => navigate(`/tasks/${id}`)}
        />
      </section>

      <ImagePreviewPortal open={!!previewSrc} src={previewSrc || ''} onClose={() => setPreviewSrc(null)} />
    </main>
  );
}

function normalizeFeature(value?: string): JewelryFeature {
  return FEATURE_ORDER.some((item) => item.key === value) ? (value as JewelryFeature) : 'reshape';
}

function defaultGoal(feature: JewelryFeature) {
  return goalOptionsForFeature(feature)[0].key;
}

function goalOptionsForFeature(feature: JewelryFeature): Option[] {
  if (feature === 'add_element') return SELLING_GOALS;
  if (feature === 'fusion') return FUSION_GOALS;
  if (feature === 'jewelry_series') return SERIES_GOALS;
  if (feature === 'jewelry_photoshoot') return PHOTO_GOALS;
  return RESHAPE_GOALS;
}

function placeholderForFeature(feature: JewelryFeature) {
  if (feature === 'add_element') return '例如：加一个主播好讲的蓝宝石卖点，成本不要高，适合直播间。';
  if (feature === 'fusion') return '例如：主体还是 A，链条和工艺更像 B，整体更高级。';
  if (feature === 'jewelry_series') return '例如：围绕这条项链出一组直播间货盘，走量款成本低，利润款更精致。';
  if (feature === 'jewelry_photoshoot') return '例如：暖光、丝绒托盘、适合小红书和电商上架，严格保持款式。';
  return '例如：保留水滴蓝宝石和银色调，吊坠更高级，链条更细，减少廉价感。';
}

function buildRequirementSummary(
  feature: JewelryFeature,
  mode: Mode,
  values: { businessGoal: string; market: string; priceBand: string; costLevel: string; requirements: string },
) {
  const lines = mode === 'auto' ? [
    FEATURE_META[feature].title,
    `目标：${values.businessGoal}`,
    values.requirements ? `补充：${values.requirements}` : '',
  ] : [
    FEATURE_META[feature].title,
    '模式：手动版',
    `市场：${values.market}`,
    `价格：${values.priceBand}`,
    `成本：${values.costLevel}`,
    values.requirements ? `补充：${values.requirements}` : '',
  ];
  return lines.filter(Boolean).join('；');
}

function ReferencePanel({
  activeStyleName,
  referenceImage,
  analysis,
  analysisStatus,
  analysisError,
  onApplyAnalysis,
  onPreview,
  onChangeReference,
}: {
  activeStyleName?: string;
  referenceImage: ImageAsset | null;
  analysis: AnalysisResult | null;
  analysisStatus: AnalysisStatus;
  analysisError: string;
  onApplyAnalysis: () => void;
  onPreview: (src: string) => void;
  onChangeReference: () => void;
}) {
  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-950">当前母款</h2>
          <p className="text-sm text-slate-500">{activeStyleName || '从首页项目选择带入'}，本页不重新上传图 A</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onChangeReference}>
          <ArrowLeft size={15} /> 换母款
        </button>
      </div>
      {referenceImage ? (
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(180px,220px)_minmax(0,1fr)]">
          <button
            type="button"
            className="aspect-square overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200"
            onClick={() => onPreview(imageAssetUrl(referenceImage, 'preview'))}
          >
            <img src={imageAssetUrl(referenceImage, 'preview')} alt="当前母款" className="h-full w-full object-contain" />
          </button>
          <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <div className="font-semibold text-slate-950">已锁定图 A</div>
            <p className="mt-2">所有改款、卖点、系列、展示图都会基于这张母款图生成。</p>
            <p className="mt-2">要换母款，请回首页或我的款里设为当前参考图，避免生成时误换图。</p>
            <AnalysisSummary
              analysis={analysis}
              status={analysisStatus}
              error={analysisError}
              onApply={onApplyAnalysis}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <Gem size={36} className="mx-auto mb-3 text-slate-300" />
          <p className="font-semibold text-slate-700">还没有选择母款图</p>
          <p className="mt-1 text-sm text-slate-500">请先回首页创建项目或从我的款选择参考图。</p>
        </div>
      )}
    </section>
  );
}

function AnalysisSummary({
  analysis,
  status,
  error,
  onApply,
}: {
  analysis: AnalysisResult | null;
  status: AnalysisStatus;
  error: string;
  onApply: () => void;
}) {
  if (status === 'idle') return null;

  if (status === 'analyzing') {
    return (
      <div className="mt-4 rounded-xl border border-blue-100 bg-white p-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
          <Loader2 size={15} className="animate-spin" />
          AI 正在识别母款
        </div>
        <p className="mt-1 text-xs leading-5 text-slate-500">自动判断品类、材质、宝石、结构和适合的销售方向，不影响你先手动填写。</p>
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs leading-5 text-amber-700">
        AI 识别暂时失败：{error || '不影响继续生成，可以按手动参数提交。'}
      </div>
    );
  }

  if (!analysis) return null;

  const chips = [
    analysis.category,
    analysis.material,
    analysis.color,
    analysis.style,
    ...(analysis.elements || []).slice(0, 3),
  ].filter(Boolean);

  return (
    <div className="mt-4 rounded-xl border border-emerald-100 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
          <CheckCircle size={15} />
          AI 已识别母款参数
        </div>
        <button
          type="button"
          onClick={onApply}
          className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
        >
          采用 AI 推荐
        </button>
      </div>
      {analysis.summary && <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{analysis.summary}</p>}
      {chips.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <span key={chip} className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
              {chip}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function FeatureGoalPanel({
  feature,
  options,
  value,
  onChange,
}: {
  feature: JewelryFeature;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FieldBlock title={feature === 'jewelry_series' ? '选择货盘目标' : feature === 'jewelry_photoshoot' ? '选择展示用途' : '选择生意目标'}>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={`rounded-xl border p-4 text-left transition ${
              value === item.key ? 'border-blue-400 bg-blue-50 text-blue-900' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200'
            }`}
          >
            <span className="block text-sm font-bold">{item.label}</span>
            <span className="mt-1 block text-xs leading-5 text-slate-500">{item.desc}</span>
          </button>
        ))}
      </div>
    </FieldBlock>
  );
}

function SuggestionPicker({
  title,
  desc,
  actionLabel,
  loading,
  suggestions,
  selected,
  onGenerate,
  onToggle,
}: {
  title: string;
  desc: string;
  actionLabel: string;
  loading: boolean;
  suggestions: string[];
  selected: number[];
  onGenerate: () => void;
  onToggle: (index: number) => void;
}) {
  return (
    <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/40 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-semibold text-slate-950">{title}</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">{desc}</p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
          {suggestions.length > 0 ? '重新生成' : actionLabel}
        </button>
      </div>

      {suggestions.length > 0 ? (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
            <span>已选 {selected.length}/4</span>
            <span>选中的方向会直接决定四宫格结果</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {suggestions.map((item, index) => {
              const active = selected.includes(index);
              return (
                <button
                  key={`${item}-${index}`}
                  type="button"
                  onClick={() => onToggle(index)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-sm transition ${
                    active ? 'border-blue-500 bg-white text-blue-800 shadow-sm' : 'border-white bg-white/70 text-slate-700 hover:border-blue-200'
                  }`}
                  title={item}
                >
                  <span className="mr-2 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-slate-100 px-1 text-[11px] font-bold text-slate-500">
                    {index + 1}
                  </span>
                  {suggestionLabel(item)}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-blue-100 bg-white/70 px-3 py-4 text-center text-sm text-slate-400">
          {loading ? 'AI 正在生成适合这件首饰的方向...' : '还没有生成方向，可以先让 AI 生成 40 种可选方案。'}
        </div>
      )}
    </div>
  );
}

function FusionPanel({
  secondaryImage,
  blendA,
  onUpload,
  onPreview,
  onBlendChange,
  sourceLabels,
  bodySource,
  gemSource,
  structureSource,
  onBodySourceChange,
  onGemSourceChange,
  onStructureSourceChange,
}: {
  secondaryImage: ImageAsset | null;
  blendA: number;
  onUpload: (file?: File) => void;
  onPreview: (src: string) => void;
  onBlendChange: (value: number) => void;
  sourceLabels: { body: string; gem: string; structure: string; categoryHint: string };
  bodySource: 'A' | 'B' | 'AI';
  gemSource: 'A' | 'B' | 'AI';
  structureSource: 'A' | 'B' | 'AI';
  onBodySourceChange: (value: 'A' | 'B' | 'AI') => void;
  onGemSourceChange: (value: 'A' | 'B' | 'AI') => void;
  onStructureSourceChange: (value: 'A' | 'B' | 'AI') => void;
}) {
  const ratios = [
    { a: Math.min(90, blendA + 10), b: 100 - Math.min(90, blendA + 10) },
    { a: blendA, b: 100 - blendA },
    { a: Math.max(10, blendA - 10), b: 100 - Math.max(10, blendA - 10) },
    { a: 50, b: 50 },
  ];
  return (
    <div className="mt-5 space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="font-semibold text-slate-950">第二张参考图（图 B）</h3>
        <p className="mt-1 text-xs text-slate-500">上传第二款首饰，提取可融合的结构、元素和风格。</p>
        <div className="mt-4">
          {secondaryImage ? (
            <div className="space-y-3">
              <button type="button" className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200" onClick={() => onPreview(imageAssetUrl(secondaryImage, 'preview'))}>
                <img src={imageAssetUrl(secondaryImage, 'preview')} alt="图 B" className="h-full w-full object-contain" />
              </button>
              <label className="btn btn-secondary w-full cursor-pointer">
                <input type="file" accept="image/*" className="hidden" onChange={(event) => onUpload(event.target.files?.[0])} />
                <Upload size={15} />
                更换图 B
              </label>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 transition hover:border-blue-300 hover:bg-blue-50/40">
              <input type="file" accept="image/*" className="hidden" onChange={(event) => onUpload(event.target.files?.[0])} />
              <ImagePlus size={24} className="mb-2 text-slate-400" />
              上传第二款，提取可融合的结构、元素和风格
              <span className="mt-1 text-xs text-slate-400">支持 JPG、PNG、WEBP</span>
            </label>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="font-semibold text-slate-950">融合比例</h3>
          <p className="mt-1 text-xs text-slate-500">控制新款更像图 A 还是图 B，一次生成 4 个微调后的融合方案。</p>
        </div>
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-sm font-medium text-slate-700">
            <span>图 A {blendA}%</span>
            <span>图 B {100 - blendA}%</span>
          </div>
          <input
            className="w-full accent-blue-600"
            type="range"
            min={10}
            max={90}
            step={5}
            value={100 - blendA}
            onChange={(event) => onBlendChange(100 - Number(event.target.value))}
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>更像图 A</span>
            <span>均衡融合</span>
            <span>更像图 B</span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ratios.map((ratio, index) => (
            <div key={`${ratio.a}-${ratio.b}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
              <div className="text-xs font-medium text-slate-500">方案 {index + 1}</div>
              <div className="mt-1 text-sm font-semibold text-slate-800">A {ratio.a}% / B {ratio.b}%</div>
            </div>
          ))}
        </div>
      </div>

      <details className="rounded-2xl border border-slate-200 bg-white p-4">
        <summary className="cursor-pointer list-none font-semibold text-slate-950">
          高级融合来源
          <span className="ml-2 text-xs font-normal text-slate-400">默认按比例自动融合</span>
        </summary>
        <p className="mt-2 text-xs leading-5 text-slate-500">{sourceLabels.categoryHint}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <SourceSelect label={sourceLabels.body} value={bodySource} onChange={onBodySourceChange} />
          <SourceSelect label={sourceLabels.gem} value={gemSource} onChange={onGemSourceChange} />
          <SourceSelect label={sourceLabels.structure} value={structureSource} onChange={onStructureSourceChange} />
        </div>
      </details>
    </div>
  );
}

function SourceSelect({ label, value, onChange }: { label: string; value: 'A' | 'B' | 'AI'; onChange: (value: 'A' | 'B' | 'AI') => void }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-700">{label}</span>
      <select className="input" value={value} onChange={(event) => onChange(event.target.value as 'A' | 'B' | 'AI')}>
        <option value="A">来自图 A</option>
        <option value="B">来自图 B</option>
        <option value="AI">AI 判断</option>
      </select>
    </label>
  );
}

function HistoryPanel({
  history,
  onClear,
  onOpenWorkbench,
  onOpenTask,
}: {
  history: Array<{
    id: string;
    feature: string;
    category: string;
    material: string;
    requirements: string;
    resultImagePath: string;
  }>;
  onClear: () => void;
  onOpenWorkbench: (id: string) => void;
  onOpenTask: (id: string) => void;
}) {
  return (
    <section className="card mb-5 border-slate-200 bg-slate-50/70 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-slate-950">
          <History size={17} />
          本次生成记录
          <span className="text-xs font-normal text-slate-400">最近 {history.length} 次</span>
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-rose-600"
        >
          <Trash2 size={13} />
          清空记录
        </button>
      </div>
      {history.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {history.map((rec) => (
            <div key={rec.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <button type="button" onClick={() => onOpenWorkbench(rec.id)} className="aspect-[3/4] w-full overflow-hidden bg-slate-100">
                <img src={`/uploads/${rec.resultImagePath}`} alt="生成结果" className="h-full w-full object-contain" loading="lazy" decoding="async" />
              </button>
              <div className="space-y-2 p-2">
                <div className="truncate text-xs font-semibold text-slate-700">{FEATURE_META[rec.feature as JewelryFeature]?.title || rec.feature}</div>
                <div className="truncate text-[11px] text-slate-400">{rec.category} / {rec.material}</div>
                {rec.requirements && <div className="line-clamp-2 text-[11px] leading-4 text-slate-500">{rec.requirements}</div>}
                <div className="grid grid-cols-2 gap-1.5">
                  <a className="rounded-lg bg-slate-100 px-2 py-1.5 text-center text-xs font-medium text-slate-600 hover:bg-slate-200" href={`/uploads/${rec.resultImagePath}`} download>
                    下载
                  </a>
                  <button type="button" onClick={() => onOpenWorkbench(rec.id)} className="rounded-lg bg-blue-50 px-2 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-100">
                    工作台
                  </button>
                </div>
                <button type="button" onClick={() => onOpenTask(rec.id)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-500 hover:border-blue-200 hover:text-blue-700">
                  查看详情
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
          本次还没有生成记录，生成成功后会自动出现在这里。
        </div>
      )}
    </section>
  );
}

function ResultPanel({
  feature,
  meta,
  task,
  resultImage,
  isGenerating,
  onPreview,
  onReset,
  onWorkbench,
  onTask,
}: {
  feature: JewelryFeature;
  meta: { action: string; result: string };
  task: GenerationTask | null;
  resultImage?: ImageAsset;
  isGenerating: boolean;
  onPreview: (src: string) => void;
  onReset: () => void;
  onWorkbench: (id: string) => void;
  onTask: (id: string) => void;
}) {
  return (
    <aside className="min-w-0 lg:col-span-2">
      <div className="sticky top-4 space-y-4">
        {isGenerating && (
          <div className="card flex items-center gap-4 border-blue-200 bg-blue-50/40 p-5">
            <Loader2 size={24} className="shrink-0 animate-spin text-blue-600" />
            <div>
              <p className="font-semibold text-slate-800">正在生成...</p>
              <p className="text-sm text-slate-500">{task?.status === 'queued' ? '排队等待中' : 'AI 正在出图'}</p>
              <p className="mt-1 text-xs text-slate-400">生成成功后会进入本次生成记录。</p>
            </div>
          </div>
        )}

        {task?.status === 'succeeded' && resultImage && (
          <div className="card border-green-200 p-5">
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle size={18} className="text-green-500" />
              <h2 className="text-lg font-bold text-green-700">{feature === 'jewelry_photoshoot' ? '展示图已生成' : `${meta.result} 已生成`}</h2>
            </div>
            <button type="button" className="aspect-[3/4] w-full overflow-hidden rounded-lg bg-slate-100" onClick={() => onPreview(imageAssetUrl(resultImage, 'preview'))}>
              <img src={imageAssetUrl(resultImage, 'preview')} alt="生成结果" className="h-full w-full object-contain" />
            </button>
            <div className="mt-3 space-y-2">
              {feature !== 'jewelry_photoshoot' ? (
                <button className="btn btn-primary w-full" onClick={() => onWorkbench(task.id)}>
                  <Scissors size={15} /> 挑 1 个单款
                </button>
              ) : (
                <a className="btn btn-primary w-full" href={imageAssetUrl(resultImage, 'original')} download>
                  <Download size={15} /> 下载展示图
                </a>
              )}
              <div className="grid grid-cols-2 gap-2">
                <a className="btn btn-secondary" href={imageAssetUrl(resultImage, 'original')} download>
                  <Download size={15} /> 下载结果
                </a>
                <button className="btn btn-secondary" onClick={onReset}>
                  <RotateCcw size={15} /> 调整参数
                </button>
              </div>
              <button className="btn btn-secondary w-full" onClick={() => onTask(task.id)}>
                查看任务详情
              </button>
            </div>
          </div>
        )}

        {task && ['failed', 'refunded', 'cancelled'].includes(task.status) && (
          <div className="card border-rose-200 p-5">
            <div className="mb-3 flex items-center gap-2">
              <XCircle size={18} className="text-rose-500" />
              <h2 className="text-lg font-bold text-rose-700">这次没生成成功</h2>
            </div>
            <p className="text-sm text-slate-600">{(task as any).errorMessage || '请调整参数后重试，积分会按规则处理。'}</p>
          </div>
        )}

        {!task && !isGenerating && (
          <div className="card border-2 border-dashed border-slate-200 bg-slate-50/50 px-5 py-16 text-center">
            <Gem size={40} className="mx-auto mb-3 text-slate-300" />
            <p className="text-sm text-slate-400">选好目标后点击 {meta.action}</p>
            <p className="text-sm text-slate-400">{feature === 'jewelry_photoshoot' ? '展示图会在这里显示' : '2x2 结果会在这里显示，再进入提取单款'}</p>
          </div>
        )}
      </div>
    </aside>
  );
}

function ManualBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <h3 className="mb-3 font-semibold text-slate-900">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function FieldBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <h3 className="mb-2 font-semibold text-slate-900">{title}</h3>
      {children}
    </div>
  );
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Option[] }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-700">{label}</span>
      <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((item) => <option value={item.key} key={item.key}>{item.label}</option>)}
      </select>
    </label>
  );
}

function RadioGrid({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: Option[] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {options.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onChange(item.key)}
          className={`rounded-xl border p-3 text-left transition ${
            value === item.key ? 'border-blue-400 bg-blue-50 text-blue-900' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200'
          }`}
        >
          <span className="block text-sm font-semibold">{item.label}</span>
          <span className="mt-1 block text-xs text-slate-500">{item.desc}</span>
        </button>
      ))}
    </div>
  );
}

function ChipSelect({
  label,
  value,
  onChange,
  options,
  multi = false,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: Option[];
  multi?: boolean;
}) {
  const toggle = (key: string) => {
    if (!multi) {
      onChange([key]);
      return;
    }
    onChange(value.includes(key) ? value.filter((item) => item !== key) : [...value, key]);
  };
  return (
    <div>
      <div className="mb-2 text-sm font-semibold text-slate-700">{label}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((item) => {
          const active = value.includes(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => toggle(item.key)}
              className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                active ? 'border-blue-400 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
