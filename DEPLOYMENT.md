# FashionAI 部署检查清单

## 构建

```bash
npm ci
npm run db:generate
npm run db:deploy

# 用户端部署到根路径 /
npm run build:client

# 后台部署到 /admin/
VITE_PUBLIC_BASE=/admin/ npm run build:admin

# API
npm run build:api
NODE_ENV=production npm run start:api
```

`db:migrate` 只用于本地开发；服务器发布使用 `db:deploy`。

如果服务器使用 PostgreSQL，使用独立 schema：

```bash
npm run db:generate:postgres -w @fashionai/api
npm run db:push:postgres -w @fashionai/api
```

当前测试部署的 PostgreSQL 走 `db push` 对齐表结构；正式开放前再补独立 PostgreSQL 迁移流。

## 环境变量

生产环境至少检查：

- `NODE_ENV=production`
- `SERVER_PORT=4000`
- `DATABASE_URL=...`
- `REDIS_URL=redis://127.0.0.1:6379`
- `JWT_SECRET=32 位以上随机字符串`
- `USER_API_KEY_SECRET=另一段 32 位以上随机字符串`
- `ADMIN_PHONES=13800000000`
- `APIYI_API_KEY=...`
- `TOAPIS_API_KEY=...`
- `UPLOAD_DIR=/data/fashionai/uploads`
- `CORS_ORIGINS=https://app.example.com,https://admin.example.com`
- `ENABLE_SWAGGER=false`

当前生效的分析/生图模型由后台「模型设置」控制，`.env` 只保存提供商密钥和默认 base url。

PostgreSQL 示例：

```env
DATABASE_URL=postgresql://fashionai:password@127.0.0.1:5432/fashionai?schema=public
```

Redis 配置后，API 会自动把生成任务切到 BullMQ 队列；未配置时仍使用本地内存队列，方便本机测试。

### 服务器测试部署登录配置

如果只是先部署到服务器测试，暂时不接短信网关，可以在服务器 `.env` 里使用固定验证码。固定验证码只用于验证码登录或初始化测试账号，不会自动写成永久密码：

```env
NODE_ENV=production
DEV_VERIFY_CODE=000000
ALLOW_DEV_VERIFY_CODE_IN_PRODUCTION=true
ADMIN_PHONES=13800000000
JWT_SECRET=请换成32位以上随机字符串
USER_API_KEY_SECRET=请换成另一段32位以上随机字符串
```

测试登录方式：

- 用户端：账号 `13800000000`，密码 `000000`（新库可先在前台注册这个测试账号）
- 后台：账号 `13800000000`，密码 `000000`

注意：这只适合测试环境。正式开放给真实用户前，应接入短信网关，并关闭 `ALLOW_DEV_VERIFY_CODE_IN_PRODUCTION` 或移除 `DEV_VERIFY_CODE`。

## 前端与反向代理

用户端和后台默认请求同源 `/api`，图片走 `/uploads`。生产反向代理需要：

- `/api/*` 转发到 API 服务，并去掉 `/api` 前缀。
- `/uploads/*` 转发到 API 服务或直接映射到 `UPLOAD_DIR`。
- 用户端、后台都需要 SPA fallback：非文件、非 `/api`、非 `/uploads` 的请求回退到对应 `index.html`。

如果后台挂在子路径：

```bash
VITE_PUBLIC_BASE=/admin/ npm run build:admin
```

仓库内提供了 Nginx 模板：

```bash
deploy/nginx.example.conf
```

重点不要改错：`location /api/` 的 `proxy_pass` 必须以 `/` 结尾，让 Nginx 去掉 `/api` 前缀后再转发给 Nest API。

如果前端直连独立 API 域名：

```bash
VITE_API_BASE_URL=https://api.example.com npm run build:client
VITE_API_BASE_URL=https://api.example.com npm run build:admin
```

## 运行建议

- 单机 SQLite 只能作为早期方案；正式多用户建议切 PostgreSQL。
- 服务器配置 `REDIS_URL` 后会启用 Redis/BullMQ；不配置时退回内存队列，只适合本地或单实例测试。
- 图片上传和 AI 生成会保存原图、缩略图、预览图；列表优先加载缩略图，放大/下载用原图。
- `UPLOAD_DIR` 必须挂持久化磁盘并纳入备份。
- 生产不要长期启用 `DEV_VERIFY_CODE`；接入真实短信验证码后再开放注册/登录。
- 如果临时用内置静态服务预览生产包：

```bash
HOST=0.0.0.0 API_HOST=127.0.0.1 API_PORT=4000 CLIENT_PORT=5173 ADMIN_PORT=5174 node scripts/serve-frontends.js
```

正式线上仍建议用 Nginx/Caddy 托管静态文件和反向代理。
