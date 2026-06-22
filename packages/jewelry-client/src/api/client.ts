import axios from 'axios';
import type { GenerationRequestOptions } from '../features/generation/types';

const API_UNAVAILABLE_MESSAGE = '后端服务未启动，请先运行 npm run dev:all';
const TOKEN_KEY = 'fashionai_jewelry_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
});

function isBackendUnavailable(error: any) {
  const message = String(error?.message || '').toLowerCase();
  const responseText = typeof error?.response?.data === 'string'
    ? error.response.data.toLowerCase()
    : '';
  return (
    !error?.response ||
    error?.code === 'ERR_NETWORK' ||
    message.includes('network error') ||
    message.includes('failed to fetch') ||
    message.includes('econnrefused') ||
    responseText.includes('econnrefused') ||
    responseText.includes('http-proxy error')
  );
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (isBackendUnavailable(error)) {
      return Promise.reject({
        code: 'API_UNAVAILABLE',
        message: API_UNAVAILABLE_MESSAGE,
        originalError: error,
      });
    }
    if (error.response?.status === 401) {
      // 401 = token 失效或缺失。统一行为：
      // 1) 清掉本地 token / user id
      // 2) **不强制 reload** — 之前 reload 会在以下场景翻车：
      //    - 用户刚打开 App，AuthContext 触发初始 getMe()，token 过期 → reload
      //    - 用户在 LoginPage 输完手机号点登录时，初始 getMe 的 401 响应同时到达 → reload
      //    - 用户已被 reload 多次但因为 token 仍在 localStorage 一直被 401 打死
      // 现在改为：清 token + reject error，AuthContext 会把 user 置 null，App 自动渲染 LoginPage
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('fashionai_jewelry_user_id');
    }
    return Promise.reject(error.response?.data || error);
  },
);

export default api;

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

/**
 * 统一解包后端返回结构。约定：
 * - 后端走的是 `TransformInterceptor`，成功响应会被 axios 拦截器解一次
 *   （见本文件第 17 行的 `response => response.data`），所以业务侧拿到的
 *   axios 响应 `res` 其实就是后端的 `data` 字段
 * - 这里再兜一层 `res?.data ?? res`，是为了兼容老代码、第三方返回或
 *   拦截器未生效时的场景
 *
 * 返回值约定：`T | null | undefined`。
 * - 后端业务返回 `null`（如找不到资源）→ `null`
 * - 后端业务返回 `undefined` 或解析失败 → `undefined`
 * 调用方统一用 `if (!data)` 兜底，不要用 `data === null` 区分。
 */
export function unwrapApiData<T = unknown>(res: unknown): T {
  if (res == null) return res as T;
  if (typeof res === 'object' && res !== null && 'data' in res) {
    const data = (res as { data: unknown }).data;
    if (data !== undefined) return data as T;
  }
  return res as T;
}

// Auth
export const login = async (account: string, password: string) => {
  const res = await api.post('/auth/login', { account, password });
  const data = unwrapApiData<any>(res);
  if (data?.token) setToken(data.token);
  return data;
};
export const register = async (
  account: string,
  password: string,
  nickname?: string,
  businessDomain: 'fashion' | 'jewelry' = 'jewelry',
) => {
  const res = await api.post('/auth/register', { account, password, nickname, businessDomain });
  const data = unwrapApiData<any>(res);
  if (data?.token) setToken(data.token);
  return data;
};
export const getMyProviderKeys = () => api.get('/users/me/provider-keys');
export const setMyProviderKey = (provider: string, apiKey: string) =>
  api.put(`/users/me/provider-keys/${provider}`, { apiKey });
export const deleteMyProviderKey = (provider: string) =>
  api.delete(`/users/me/provider-keys/${provider}`);

// Users
export const getMe = () => api.get('/users/me');
export const getPointsLog = (page = 1, pageSize = 20) =>
  api.get('/users/me/points', { params: { page, pageSize } });
export const getFeaturePricing = () => api.get('/feature-pricing');

// Images
export const uploadImage = (
  file: File,
  options?: { styleProjectId?: string; role?: string; createProject?: boolean; sourceTaskId?: string },
) => {
  const formData = new FormData();
  formData.append('file', file);
  if (options?.styleProjectId) formData.append('styleProjectId', options.styleProjectId);
  if (options?.role) formData.append('role', options.role);
  if (options?.sourceTaskId) formData.append('sourceTaskId', options.sourceTaskId);
  if (options?.createProject !== undefined) {
    formData.append('createProject', String(options.createProject));
  }
  return api.post('/images/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
};
export const listImages = (params?: {
  type?: string;
  styleProjectId?: string;
  role?: string;
  q?: string;
  since?: string;
  page?: number;
  pageSize?: number;
}) =>
  api.get('/images', { params });
export const getImage = (id: string) => api.get(`/images/${id}`);
export const copyImageToProject = (id: string, styleProjectId: string) =>
  api.post(`/images/${id}/copy`, { styleProjectId });
export const moveImage = (id: string, styleProjectId: string) =>
  api.patch(`/images/${id}`, { styleProjectId });
export const replaceImageFile = (id: string, sourceImageId: string) =>
  api.post(`/images/${id}/replace-file`, { sourceImageId });
export const deleteImage = (id: string) => api.delete(`/images/${id}`);
export const listStyleProjects = (params?: { page?: number; pageSize?: number; q?: string; since?: string }) =>
  api.get('/style-projects', { params });
export const createStyleProject = (name: string) =>
  api.post('/style-projects', { name });
export const getStyleProject = (id: string) => api.get(`/style-projects/${id}`);
export const listStyleProjectImages = (
  id: string,
  params?: { role?: string; page?: number; pageSize?: number },
) => api.get(`/style-projects/${id}/images`, { params });
export const updateStyleProject = (id: string, data: {
  name?: string;
  styleNo?: string;
  season?: string;
  workflowStatus?: string;
  tags?: string[];
  activeReferenceImageId?: string | null;
  workbenchState?: Record<string, any> | null;
}) =>
  api.patch(`/style-projects/${id}`, data);
export const setActiveReferenceImage = (id: string, imageId: string | null) =>
  api.patch(`/style-projects/${id}/active-reference`, { imageId });
export const setWorkbenchState = (id: string, state: Record<string, any> | null) =>
  api.patch(`/style-projects/${id}/workbench-state`, { state });
export const deleteStyleProject = (id: string) => api.delete(`/style-projects/${id}`);
export const listProjects = (page = 1, pageSize = 12) => listStyleProjects({ page, pageSize });
export const createProject = createStyleProject;
export const getProject = getStyleProject;
export const updateProject = updateStyleProject;
export const listProjectImages = listStyleProjectImages;
export const analyzeImage = (id: string) => api.post(`/images/${id}/analyze`, undefined, { timeout: 120000 });
export const analyzeFactoryParams = (
  id: string,
  data?: { audience?: string; sampleSize?: string; sizeRange?: string; category?: string; material?: string; gender?: string },
) => api.post(`/images/${id}/factory-params`, data || {}, { timeout: 180000 });

// Generation
export interface CreateGenerationTaskPayload {
  feature: string;
  category?: string;
  material?: string;
  requirements?: string;
  referenceImageId?: string;
  secondaryImageId?: string;
  styleProjectId?: string;
  generatedVariants?: string[];
  genderGroup?: string;
  generationOptions?: GenerationRequestOptions;
}

// 任务创建可能涉及 AI 服务排队 + 大体积图片上传 + 提示词构建，
// 沿用默认 30s 容易出现“后端已落库但前端超时”的假失败。
// 失败时由用户点击“去任务中心查看”兜底（usePolling 同样在超时后保留 taskId）。
export const createTask = (data: CreateGenerationTaskPayload) =>
  api.post('/generation/tasks', data, { timeout: 120000 });
export const listTasks = (params?: { status?: string; page?: number; pageSize?: number; styleProjectId?: string }) =>
  api.get('/generation/tasks', { params });
export const getTask = (id: string) => api.get(`/generation/tasks/${id}`);
export const refundTask = (id: string) => api.post(`/generation/tasks/${id}/refund`);
export const generateSalesCopy = (data: { imageId: string; audience?: string; channel?: string }) =>
  api.post('/generation/sales-copy', data, { timeout: 120000 });

// Options (public)
export interface OptionItem {
  key: string;
  label: string;
  category?: string | null;
  /** 是否启用（远端管理后台可控）；缺省视为启用 */
  isEnabled?: boolean;
  /** 排序权重（可选） */
  sortOrder?: number;
  /** 其它未知字段透传 */
  [k: string]: unknown;
}
export const getOptions = (type: string) => api.get<OptionItem[]>('/options', { params: { type } });

// AI Analysis
export const aiAnalyzeVariants = (data: {
  purpose?: 'reshape' | 'add_element';
  genderGroup?: string;
  category: string;
  material?: string;
  requirements?: string;
  selectedStyles?: string[];
  selectedCategories?: string[];
  selectedScenes?: string[];
  selectedMaterials?: string[];
}) => api.post('/generation/ai-analyze', data, { timeout: 120000 });

// Selection board
export interface SelectionBoardItem {
  id: string;
  imageId: string;
  styleProjectId?: string | null;
  sourceTaskId?: string | null;
  status: 'candidate' | 'shortlisted' | 'rejected' | 'sampling' | 'listing';
  decisionTag?: string | null;
  note?: string | null;
  shareToken?: string | null;
  shareEnabled?: boolean;
  shareExpiresAt?: string | null;
  scoreResult?: any;
  costRiskResult?: any;
  listingContent?: any;
  image?: { id: string; filePath: string; originalName?: string | null; category?: string | null };
  styleProject?: { id: string; name: string; styleNo?: string | null; season?: string | null } | null;
  competitorAnalyses?: Array<{
    id: string;
    result: any;
    competitorImageId?: string | null;
    competitorNotes?: string | null;
    createdAt: string;
  }>;
  sampleTasks?: Array<{
    id: string;
    status: string;
    factoryName?: string | null;
    dueDate?: string | null;
    packageSnapshot?: any;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface SampleTask {
  id: string;
  selectionItemId: string;
  status: string;
  factoryName?: string | null;
  quoteAmount?: string | null;
  dueDate?: string | null;
  notes?: string | null;
  packageSnapshot?: any;
  selectionItem?: SelectionBoardItem;
  createdAt: string;
  updatedAt: string;
}

export const addSelectionItem = (data: {
  imageId: string;
  sourceTaskId?: string;
  styleProjectId?: string;
  note?: string;
}) => api.post('/selection-board/items', data);

export const listSelectionItems = (params?: {
  page?: number;
  pageSize?: number;
  status?: string;
  styleProjectId?: string;
  q?: string;
}) => api.get('/selection-board/items', { params });

export const getSelectionItem = (id: string) => api.get(`/selection-board/items/${id}`);

export const createSelectionShare = (id: string) => api.post(`/selection-board/items/${id}/share`);

export const disableSelectionShare = (id: string) => api.delete(`/selection-board/items/${id}/share`);

export const getPublicSelectionItem = (token: string) => api.get(`/selection-board/public/shares/${token}`);

export const updateSelectionItem = (
  id: string,
  data: { status?: string; decisionTag?: string; note?: string },
) => api.patch(`/selection-board/items/${id}`, data);

export const deleteSelectionItem = (id: string) => api.delete(`/selection-board/items/${id}`);

export const analyzeSelectionBusiness = (
  id: string,
  data?: { channel?: string; targetPrice?: string; platform?: string; audience?: string },
) => api.post(`/selection-board/items/${id}/business-analysis`, data || {}, { timeout: 180000 });

export const analyzeSelectionCompetitor = (
  id: string,
  data: { competitorImageId?: string; competitorNotes?: string },
) => api.post(`/selection-board/items/${id}/competitor-analysis`, data, { timeout: 120000 });

export const createSampleTask = (
  id: string,
  data?: {
    status?: string;
    factoryName?: string;
    quoteAmount?: string;
    dueDate?: string;
    notes?: string;
    packageItems?: string[];
    packageSnapshot?: Record<string, any>;
  },
) => api.post(`/selection-board/items/${id}/sample-task`, data || {});

export const listSampleTasks = (params?: { page?: number; pageSize?: number; status?: string }) =>
  api.get('/selection-board/sample-tasks', { params });

export const updateSampleTask = (
  id: string,
  data: {
    status?: string;
    factoryName?: string;
    quoteAmount?: string;
    dueDate?: string;
    notes?: string;
    packageSnapshot?: Record<string, any>;
  },
) => api.patch(`/selection-board/sample-tasks/${id}`, data);
