#!/usr/bin/env node
const path = require('node:path');
const {
  COLORS,
  PORTS,
  SERVICES,
  killPorts,
  spawnService,
  stopLegacyScreenSessions,
  waitForServices,
} = require('./dev-utils');

const root = path.resolve(__dirname, '..');
const children = [];
let shuttingDown = false;

async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${COLORS.dim}正在停止开发服务...${COLORS.reset}`);
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 500);
}

async function main() {
  console.log('启动 FashionAI 本地开发环境...');
  console.log(`${COLORS.dim}会自动清理 4000 / 5173 / 5174 端口残留。按 Ctrl+C 可停止全部服务。${COLORS.reset}`);

  const legacySessions = await stopLegacyScreenSessions();
  if (legacySessions.length > 0) {
    console.log(`${COLORS.yellow}已停止旧 screen 会话: ${legacySessions.join(', ')}${COLORS.reset}`);
  }

  const killed = await killPorts(PORTS);
  if (killed.length > 0) {
    const summary = killed.map((item) => `${item.port}:${item.pid}`).join(', ');
    console.log(`${COLORS.yellow}已清理端口占用: ${summary}${COLORS.reset}`);
  }

  for (const service of SERVICES) {
    children.push(spawnService(service, root));
  }

  const { pending } = await waitForServices(SERVICES, 45_000);
  if (pending.size > 0) {
    console.log(`${COLORS.red}以下服务未按时就绪: ${Array.from(pending.values()).map((service) => service.label).join('、')}${COLORS.reset}`);
    console.log(`${COLORS.dim}请查看上方日志定位原因，或运行 npm run dev:status。${COLORS.reset}`);
  } else {
    console.log('\n本地开发环境已启动：');
    console.log('  前台: http://localhost:5173/');
    console.log('  后台: http://localhost:5174/');
    console.log('  API : http://localhost:4000/health');
  }

  for (const child of children) {
    child.on('exit', (code, signal) => {
      if (shuttingDown) return;
      console.log(`${COLORS.red}有开发服务退出了 code=${code ?? '-'} signal=${signal ?? '-'}，正在停止其它服务。${COLORS.reset}`);
      shutdown(code || 1);
    });
  }
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

main().catch((error) => {
  console.error(error);
  shutdown(1);
});
