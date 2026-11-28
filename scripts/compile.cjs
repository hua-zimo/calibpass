const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const solc = require('solc');
const root = path.resolve(__dirname, '..');
const sourceName = 'contracts/CalibPass.sol';
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
function compile(fixtures = false) {
  if (!solc.version().startsWith('0.8.26+commit.8a97fa7a')) throw Error('Requires pinned Solidity 0.8.26');
  const sources = {};
  function add(name) {
    if (sources[name]) return;
    const filename = name.startsWith('@') ? require.resolve(name) : path.join(root, name);
    const content = fs.readFileSync(filename, 'utf8');
    sources[name] = { content };
    for (const match of content.matchAll(/import\s+(?:[^;]*?from\s+)?["']([^"']+)["']\s*;/g)) {
      const imported = match[1].startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(name), match[1])) : match[1];
      add(imported);
    }
  }
  add(sourceName);
  if (fixtures) add('tests/fixtures/Receivers.sol');
  const input = { language: 'Solidity', sources, settings: {
    optimizer: { enabled: true, runs: 200, details: { yul: false } }, viaIR: false, evmVersion: 'shanghai',
    outputSelection: { '*': { '*': ['abi','metadata','evm.bytecode','evm.deployedBytecode'], '': ['ast'] } }
  } };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors || []).filter(x => x.severity === 'error');
  if (errors.length) throw Error(errors.map(x => x.formattedMessage).join('\n'));
  return { input, output, artifact: output.contracts[sourceName].CalibPass };
}
function build() {
  const result = compile(); const { input, output, artifact } = result;
  const runtimeBytes = artifact.evm.deployedBytecode.object.length / 2;
  if (runtimeBytes > 24576) throw Error('Exceeds EIP-170 runtime size');
  fs.mkdirSync(path.join(root,'build'),{recursive:true});
  const data = {
    'CalibPass.json': { compiler: solc.version(), ...artifact },
    'standard-input.json': input, 'standard-output.json': output,
    'build-info.json': { compiler: solc.version(), settings: input.settings, runtimeBytes, buildScriptSha256: sha256(fs.readFileSync(__filename)),
      bytecodeSha256: sha256(artifact.evm.bytecode.object), runtimeSha256: sha256(artifact.evm.deployedBytecode.object),
      sources: Object.fromEntries(Object.entries(input.sources).map(([k,v])=>[k,sha256(v.content)])) }
  };
  for (const [name,value] of Object.entries(data)) fs.writeFileSync(path.join(root,'build',name),JSON.stringify(value,null,2)+'\n');
  console.log(`Compiled CalibPass: ${solc.version()}, Shanghai, optimizer 200; ${runtimeBytes} runtime bytes.`);
  return result;
}
if (require.main === module) build();
module.exports = { root, sourceName, sha256, compile, build };
