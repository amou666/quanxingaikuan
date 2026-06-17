#!/usr/bin/env node
const { COLORS, PORTS, killPorts, stopLegacyScreenSessions } = require('./dev-utils');

async function main() {
  const legacySessions = await stopLegacyScreenSessions();
  if (legacySessions.length > 0) {
    console.log(`${COLORS.yellow}已停止旧 screen 会话: ${legacySessions.join(', ')}${COLORS.reset}`);
  }

  const killed = await killPorts(PORTS);
  if (killed.length === 0 && legacySessions.length === 0) {
    console.log('没有发现正在运行的本地开发服务。');
    return;
  }

  if (killed.length > 0) {
    for (const item of killed) {
      console.log(`已停止端口 ${item.port} 上的进程 ${item.pid}`);
    }
  }
  console.log('本地开发服务已停止。');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
