/**
 * 全局统一 AuthenticatedUser 接口。
 * 由 JwtStrategy 解析 JWT payload 后注入到 request.currentUser。
 */
export interface AuthenticatedUser {
  id: number;
  phone?: string | null;
  username?: string | null;
  nickname?: string | null;
  role?: string | null;
  businessDomain?: 'fashion' | 'jewelry';
  status?: string;
  pointsBalance?: number;
  frozenPoints?: number;
  createdAt?: Date;
  updatedAt?: Date;
}
