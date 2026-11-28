const fs=require('node:fs');const path=require('node:path');const{spawnSync}=require('node:child_process');
const{root,build,sha256}=require('./compile.cjs');build();
const testedFiles=['scripts/compile.cjs','scripts/test.cjs','scripts/hash.cjs','tests/calibpass.test.cjs','tests/case-evidence.json','tests/support.cjs','tests/fixtures/Receivers.sol','deployment/common.cjs','deployment/wallet-server.cjs'];
const testInputs=Object.fromEntries(testedFiles.map(name=>[name,sha256(fs.readFileSync(path.join(root,name)))]));
const r=spawnSync(process.execPath,['--test','--test-concurrency=1','--test-reporter=tap','tests/calibpass.test.cjs'],{cwd:root,encoding:'utf8',timeout:240000,maxBuffer:8*1024*1024});
fs.mkdirSync(path.join(root,'audit'),{recursive:true});fs.writeFileSync(path.join(root,'audit/test-output.txt'),(r.stdout||'')+(r.stderr||''));
process.stdout.write(r.stdout||'');process.stderr.write(r.stderr||'');
if(r.error){console.error(r.error.message);process.exit(1);}
const file=path.join(root,'audit/test-results.json');
if(fs.existsSync(file)){
 const report=JSON.parse(fs.readFileSync(file));
 report.command='npm test';
 report.testInputs=testInputs;
 report.runnerExitCode=r.status;
 report.executed=Number((r.stdout||'').match(/^# tests (\d+)/m)?.[1]||0);
 report.complete=r.status===0&&report.executed===report.tests.length&&report.failed===0;
 report.build=JSON.parse(fs.readFileSync(path.join(root,'build/build-info.json')));
 fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
 const summary=`# Automated test-case records\n\n${report.passed} passed, ${report.failed} failed. Command: \`npm test\`. Run ended: ${report.executedAt} (UTC).\n\nActual observations summarize assertions confirmed during this run. The TAP log is in [test-output.txt](test-output.txt), and the source and build fingerprints are in [test-results.json](test-results.json).\n\n`;
 const cases=report.tests.map(t=>`## ${t.id}: ${t.purpose}\n\n- Preconditions: ${t.preconditions}\n- Input/steps: ${t.steps}\n- Expected: ${t.expected}\n- Actual: ${t.actual}\n- Status: ${t.status}; ${t.durationMs} ms\n`).join('\n');
 fs.writeFileSync(path.join(root,'audit/test-cases.md'),summary+cases);
}
process.exit(r.status??1);
