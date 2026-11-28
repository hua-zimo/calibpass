const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { root, build } = require('./compile.cjs');
build();
const executable = process.env.SLITHER_BIN || path.join(root, '.venv/bin/slither');
if (!fs.existsSync(executable)) throw new Error('Install audit tools as described in README.md, or set SLITHER_BIN.');
const output = path.join(root, 'audit/slither.json');
if (fs.existsSync(output)) fs.unlinkSync(output);
fs.chmodSync(path.join(root, 'tools/solc'), 0o755);
const args = ['build/standard-input.json', '--compile-force-framework', 'solc-json', '--json', 'audit/slither.json'];
const env = { ...process.env, VIRTUAL_ENV: path.dirname(path.dirname(executable)),
  PATH: [path.join(root, 'tools'), path.dirname(executable), process.env.PATH].join(path.delimiter) };
const result = spawnSync(executable, args, { cwd: root, env, encoding: 'utf8', timeout: 90000, maxBuffer: 8*1024*1024 });
fs.writeFileSync(path.join(root, 'audit/slither-output.txt'), (result.stdout || '') + (result.stderr || ''));
const version = spawnSync(executable, ['--version'], { cwd: root, env, encoding: 'utf8' });
fs.writeFileSync(path.join(root, 'audit/tool-versions.json'), JSON.stringify({
  slither: version.stdout.trim(), node: process.version, solc: require('solc').version(),
  dependencies: require('../package.json').devDependencies, executedAt: new Date().toISOString(),
  command: 'npm run audit:contracts', adapter: 'tools/solc: pinned solc-js Standard JSON; all default Slither detectors, no exclusions',
  build: JSON.parse(fs.readFileSync(path.join(root, 'build/build-info.json'), 'utf8'))
}, null, 2)+'\n');
process.stdout.write(result.stdout || ''); process.stderr.write(result.stderr || '');
if (result.error || !fs.existsSync(output)) process.exit(1);
const analysis = JSON.parse(fs.readFileSync(output, 'utf8'));
if (!analysis.success) process.exit(1);
console.log(`Slither completed: ${(analysis.results.detectors || []).length} findings. Review audit/security-review.md for interpretation.`);
