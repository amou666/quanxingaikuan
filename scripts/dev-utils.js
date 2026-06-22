const { execFile, spawn } = require('node:child_process');
const http = require('node:http');
const os = require('node:os');

const PORTS = [4000, 5173, 5174, 5175];

const SERVICES = [
  { name: 'api', label: 'API', command: 'npm', args: ['run', 'dev:api'], url: 'http://127.0.0.1:4000/health', port: 4000 },
  { name: 'client', label: '前台', command: 'npm', args: ['run', 'dev:client'], url: 'http://127.0.0.1:5173/', port: 5173 },
  { name: 'admin', label: '后台', command: 'npm', args: ['run', 'dev:admin'], url: 'http://127.0.0.1:5174/', port: 5174 },
  { name: 'jewelry', label: '首饰前台', command: 'npm', args: ['run', 'dev:jewelry'], url: 'http://127.0.0.1:5175/jewelry/', port: 5175 },
];

const COLORS = {
  api: '\x1b[36m',
  client: '\x1b[32m',
  admin: '\x1b[35m',
  jewelry: '\x1b[34m',
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
};

function run(command, args, options = {}) {
  return new Promise((resolve) => {
    execFile(command, args, { encoding: 'utf8', ...options }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        code: error?.code ?? 0,
        stdout: stdout || '',
        stderr: stderr || '',
      });
    });
  });
}

function runShell(command) {
  return new Promise((resolve) => {
    execFile(
      os.platform() === 'win32' ? 'cmd.exe' : 'sh',
      os.platform() === 'win32' ? ['/d', '/s', '/c', command] : ['-lc', command],
      { encoding: 'utf8' },
      (error, stdout, stderr) => {
        resolve({
          ok: !error,
          code: error?.code ?? 0,
          stdout: stdout || '',
          stderr: stderr || '',
        });
      },
    );
  });
}

async function pidsForPort(port) {
  if (os.platform() === 'win32') {
    const result = await runShell(`netstat -ano | findstr :${port}`);
    if (!result.stdout.trim()) return [];
    return Array.from(new Set(
      result.stdout
        .split(/\r?\n/)
        .map((line) => line.trim().split(/\s+/).pop())
        .filter((pid) => pid && /^\d+$/.test(pid)),
    ));
  }

  const result = await run('lsof', ['-t', `-iTCP:${port}`, '-sTCP:LISTEN']);
  if (!result.stdout.trim()) return [];
  return Array.from(new Set(result.stdout.split(/\s+/).filter(Boolean)));
}

async function killPid(pid) {
  if (!pid) return;
  if (os.platform() === 'win32') {
    await run('taskkill', ['/PID', String(pid), '/T', '/F']);
    return;
  }
  try {
    process.kill(Number(pid), 'SIGTERM');
  } catch {
    return;
  }
}

async function killPorts(ports = PORTS) {
  const killed = [];
  for (const port of ports) {
    const pids = await pidsForPort(port);
    for (const pid of pids) {
      await killPid(pid);
      killed.push({ port, pid });
    }
  }

  if (killed.length > 0) {
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
  return killed;
}

async function stopLegacyScreenSessions() {
  if (os.platform() === 'win32') return [];
  const screenPath = await run('command', ['-v', 'screen']);
  if (!screenPath.ok) return [];
  const listed = await run('screen', ['-ls']);
  const sessions = listed.stdout
    .split(/\r?\n/)
    .map((line) => line.match(/\s*(\d+\.fashionai_[^\s]+)/)?.[1])
    .filter(Boolean);

  for (const session of sessions) {
    await run('screen', ['-S', session, '-X', 'quit']);
  }
  return sessions;
}

function checkUrl(url, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      res.resume();
      resolve({ ok: res.statusCode >= 200 && res.statusCode < 500, status: res.statusCode });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, status: 'timeout' });
    });
    req.on('error', () => resolve({ ok: false, status: 'down' }));
  });
}

async function waitForServices(services = SERVICES, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  const pending = new Map(services.map((service) => [service.name, service]));
  const ready = new Map();

  while (pending.size > 0 && Date.now() < deadline) {
    for (const [name, service] of Array.from(pending.entries())) {
      const result = await checkUrl(service.url, 1500);
      if (result.ok) {
        ready.set(name, result);
        pending.delete(name);
        console.log(`${COLORS[service.name] || ''}✓ ${service.label} 已就绪: ${service.url}${COLORS.reset}`);
      }
    }
    if (pending.size > 0) {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }

  return { ready, pending };
}

function spawnService(service, cwd) {
  const child = spawn(service.command, service.args, {
    cwd,
    shell: os.platform() === 'win32',
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const prefix = `${COLORS[service.name] || ''}[${service.label}]${COLORS.reset}`;
  const writeLines = (chunk, writer) => {
    String(chunk).split(/\r?\n/).forEach((line) => {
      if (line.length > 0) writer(`${prefix} ${line}\n`);
    });
  };

  child.stdout.on('data', (chunk) => writeLines(chunk, process.stdout.write.bind(process.stdout)));
  child.stderr.on('data', (chunk) => writeLines(chunk, process.stderr.write.bind(process.stderr)));

  return child;
}

module.exports = {
  COLORS,
  PORTS,
  SERVICES,
  checkUrl,
  killPorts,
  run,
  runShell,
  spawnService,
  stopLegacyScreenSessions,
  waitForServices,
};
