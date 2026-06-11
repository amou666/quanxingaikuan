/**
 * 全局统一 AuthenticatedUser 接口。
 * 由 JwtStrategy 解析 JWT payload 后注入到 request.currentUser。
 */
export interface AuthenticatedUser {
  id: number;
  phone: string;
  nickname?: string | null;
  status?: string;
  pointsBalance?: number;
  frozenPoints?: number;
  createdAt?: Date;
  updatedAt?: Date;
}
