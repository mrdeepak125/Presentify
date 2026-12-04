const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const procs = [
  { name: 'backend', cwd: path.join(rootDir, 'server'), args: ['run', 'dev'] },
  { name: 'frontend', cwd: path.join(rootDir, 'clint'), args: ['run', 'dev'] },
];

const children = procs.map((proc) => {
  const child = spawn(npmCmd, proc.args, {
    cwd: proc.cwd,
    stdio: 'inherit',
    shell: isWin,
  });
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${proc.name}] exited with code ${code}`);
    }
  });
  return child;
});

const shutdown = () => {
  children.forEach((child) => {
    if (!child.killed) {
      child.kill();
    }
  });
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
