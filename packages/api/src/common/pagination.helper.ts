import { Injectable } from '@nestjs/common';

export interface PageOptions {
  page?: number;
  pageSize?: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface NormalizedPage {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

/**
 * 统一的分页参数解析与 skip/take 计算。
 * 替代原本散落在 4 个 service 中的 normalizePage/normalizePageSize。
 */
@Injectable()
export class PaginationHelper {
  static readonly MAX_PAGE_SIZE = 100;
  static readonly DEFAULT_PAGE_SIZE = 20;

  normalize(options: PageOptions = {}): NormalizedPage {
    const page = Math.max(1, Math.floor(Number(options.page) || 1));
    const pageSize = Math.min(
      PaginationHelper.MAX_PAGE_SIZE,
      Math.max(1, Math.floor(Number(options.pageSize) || PaginationHelper.DEFAULT_PAGE_SIZE)),
    );
    return {
      page,
      pageSize,
      skip: (page - 1) * pageSize,
      take: pageSize,
    };
  }

  result<T>(items: T[], total: number, options: NormalizedPage): PageResult<T> {
    return { items, total, page: options.page, pageSize: options.pageSize };
  }
}
