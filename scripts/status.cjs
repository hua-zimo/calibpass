const fs=require('node:fs');const path=require('node:path');const {root,sha256}=require('./compile.cjs');
function status(){
 const read=name=>{try{return JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));}catch{return null;}};
 const build=read('build/build-info.json'),tests=read('audit/test-results.json'),audit=read('audit/tool-versions.json'),local=read('deployment/local-demo.json');
 const findings=read('audit/findings.json');
 const pub=read('deployment/sepolia.json'),verification=read('deployment/verification.json'),smoke=read('deployment/public-smoke.json');
 const current=!!build&&build.buildScriptSha256===sha256(fs.readFileSync(path.join(root,'scripts/compile.cjs')))&&Object.entries(build.sources).every(([name,hash])=>{try{return sha256(fs.readFileSync(name.startsWith('@')?require.resolve(name):path.join(root,name),'utf8'))===hash;}catch{return false;}});
 const testedInputsMatch=!!tests?.testInputs&&Object.entries(tests.testInputs).every(([name,hash])=>{try{return sha256(fs.readFileSync(path.join(root,name)))===hash;}catch{return false;}});
 const same=b=>!!build&&b?.runtimeSha256===build.runtimeSha256&&JSON.stringify(b?.sources)===JSON.stringify(build.sources);
 const sameAddress=x=>!!pub&&x?.address?.toLowerCase()===pub.address?.toLowerCase();
 const checks={currentBuild:current,tests:!!tests&&tests.passed>=25&&tests.failed===0&&tests.complete===true&&tests.runnerExitCode===0&&testedInputsMatch&&same(tests.build),
  securityAnalysis:!!audit&&same(audit.build)&&same(findings?.build)&&findings?.slitherSha256===sha256(fs.readFileSync(path.join(root,'audit/slither.json')))&&fs.existsSync(path.join(root,'audit/security-review.md')),
  localDemo:local?.runtimeMatches===true&&same(local.build),
  publicDeployment:pub?.chainId===11155111&&pub.runtimeMatches===true&&same(pub.build),
  explorerVerification:verification?.status==='verified'&&sameAddress(verification),publicSmoke:smoke?.complete===true&&sameAddress(smoke)};
 return{project:'CalibPass',checks,readyForFinalSubmission:Object.values(checks).every(Boolean),remaining:Object.entries(checks).filter(([,ok])=>!ok).map(([name])=>name)};
}
if(require.main===module)console.log(JSON.stringify(status(),null,2));module.exports={status};
