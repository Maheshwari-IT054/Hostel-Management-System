const { spawn } = require('child_process');
const path = require('path');

const isWindows = process.platform === 'win32';
const npmBin = isWindows ? 'npm.cmd' : 'npm';

function launch(name, cwd, args) {
  const child = spawn(npmBin, args, {
    cwd,
    stdio: 'inherit',
    shell: isWindows,
  });

  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

const backend = launch('backend', path.join(__dirname, 'backend'), ['run', 'dev']);
const frontend = launch('frontend', path.join(__dirname, 'frontend'), ['run', 'dev']);

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
