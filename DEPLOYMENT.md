# FashionAI 部署检查清单

## 构建

```bash
npm ci
npm run db:generate
npm run build
npm run db:deploy
NODE_ENV=production npm run start:api
```

`db:migrate` 只用于本地开发；服务器发布使用 `db:deploy`。

## 环境变量

生产环境至少检查：

- `NODE_ENV=production`
- `SERVER_PORT=4000`
- `DATABASE_URL=...`
- `JWT_SECRET=32 位以上随机字符串`
- `ADMIN_PHONES=13800000000`
- `APIYI_API_KEY=...`
- `TOAPIS_API_KEY=...`
- `UPLOAD_DIR=/data/fashionai/uploads`
- `CORS_ORIGINS=https://app.example.com,https://admin.example.com`
- `ENABLE_SWAGGER=false`

当前生效的分析/生图模型由后台「模型设置」控制，`.env` 只保存提供商密钥和默认 base url。

## 前端与反向代理

用户端和后台默认请求同源 `/api`，图片走 `/uploads`。生产反向代理需要：

- `/api/*` 转发到 API 服务，并去掉 `/api` 前缀。
- `/uploads/*` 转发到 API 服务或直接映射到 `UPLOAD_DIR`。
- 用户端、后台都需要 SPA fallback：非文件、非 `/api`、非 `/uploads` 的请求回退到对应 `index.html`。

如果后台挂在子路径：

```bash
VITE_PUBLIC_BASE=/admin/ npm run build:admin
```

如果前端直连独立 API 域名：

```bash
VITE_API_BASE_URL=https://api.example.com npm run build:client
VITE_API_BASE_URL=https://api.example.com npm run build:admin
```

## 运行建议

- 单机 SQLite 只能作为早期方案；正式多用户建议切 PostgreSQL。
- 当前内存任务队列只适合单实例部署；多实例或高可用需要 Redis/BullMQ 或数据库租约。
- `UPLOAD_DIR` 必须挂持久化磁盘并纳入备份。
- 生产不要长期启用 `DEV_VERIFY_CODE`；接入真实短信验证码后再开放注册/登录。
