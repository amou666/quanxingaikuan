-- ============================================================================
-- P1-1: 为 StyleProject 增加 activeReferenceImageId 与 workbenchState 字段
--
-- 背景：
-- 之前这两个字段只在前端 localStorage 维护，老板换设备 / 换浏览器就会丢。
-- 现在加到 StyleProject 表里，配合 PATCH /style-projects/:id/active-reference
-- 与 /workbench-state 路由实现跨设备共享。
--
-- 兼容性：
-- 两列都允许 NULL，老项目 / 旧版本前端都不会受影响；只是新版本前端
-- 拿不到这两个字段时会按 null 处理。
--
-- 运行方式（任选其一）：
--   1. `npx prisma migrate dev --name add_active_reference_and_workbench_state`
--      （Prisma 会自动从 schema.prisma 生成迁移）
--   2. `npx prisma db push`
--      （开发期快速同步 schema 到 db，不产生迁移历史）
--   3. 手动执行本 SQL：
--      `sqlite3 packages/api/prisma/dev.db < packages/api/scripts/migration-add-active-reference.sql`
-- ============================================================================

ALTER TABLE "StyleProject" ADD COLUMN "activeReferenceImageId" TEXT;
ALTER TABLE "StyleProject" ADD COLUMN "workbenchState" TEXT;
