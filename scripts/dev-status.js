#!/usr/bin/env node
const { COLORS, SERVICES, checkUrl } = require('./dev-utils');

async function main() {
  let allOk = true;
  for (const service of SERVICES) {
    const result = await checkUrl(service.url, 3000);
    if (result.ok) {
      console.log(`${COLORS[service.name] || ''}✓ ${service.label} 正常 ${service.url} (${result.status})${COLORS.reset}`);
    } else {
      allOk = false;
      console.log(`${COLORS.red}✗ ${service.label} 未启动 ${service.url} (${result.status})${COLORS.reset}`);
    }
  }

  if (!allOk) {
    console.log('\n请运行 npm run dev:all 启动完整本地开发环境。');
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
