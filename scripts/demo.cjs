const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const {root,build}=require('./compile.cjs');const{evidence}=require('./hash.cjs');
const {fixture,tx,event,now,at}=require('../tests/support.cjs');const {inspect}=require('../deployment/read.cjs');
async function main(){
 build();const c=await fixture();const entries=[];
 async function record(label,promise){const r=await tx(promise);entries.push({label,transactionHash:r.hash,blockNumber:r.blockNumber,status:r.status,gasUsed:String(r.gasUsed),
  events:r.logs.flatMap(l=>{try{const e=c.cp.interface.parseLog(l);return e?[{name:e.name,args:Array.from(e.args).map(v=>typeof v==='bigint'?String(v):v)}]:[];}catch{return[];}})});return r;}
 try{
 const deployment=await c.cp.deploymentTransaction().wait();
 entries.push({label:'Deploy',transactionHash:deployment.hash,blockNumber:deployment.blockNumber,status:deployment.status,gasUsed:String(deployment.gasUsed)});
 const a=evidence('BAL-001',fs.readFileSync(path.join(root,'examples/calibration-report.pdf')));
 const b=evidence('BAL-001',fs.readFileSync(path.join(root,'examples/calibration-report-v2.pdf')));
 const expiry=await now(c)+3600n;
 const first=event(c.cp,await record('Issue certificate 1',c.cp.connect(c.signers[1]).issue(c.addresses[3],a.equipmentHash,a.reportHash,expiry)),'Issued').tokenId;
 const valid=await c.cp.verify(first,a.equipmentHash,a.reportHash),altered=await c.cp.verify(first,a.equipmentHash,b.reportHash);
 assert.equal(valid,true);assert.equal(altered,false);const readOnly=await inspect(c.provider,c.address,first,a);assert.equal(readOnly.currentlyValidAndMatching,true);assert.equal(readOnly.evidenceMatches,true);
 await record('Revoke certificate 1',c.cp.connect(c.signers[1]).revoke(first));assert.equal(await c.cp.status(first),2n);
 const second=event(c.cp,await record('Issue renewal certificate 2',c.cp.connect(c.signers[1]).issue(c.addresses[3],b.equipmentHash,b.reportHash,expiry)),'Issued').tokenId;
 const beforeExpiry=String(await c.cp.status(second));await at(c,expiry);const afterExpiry=String(await c.cp.status(second));
 assert.equal(beforeExpiry,'0');assert.equal(afterExpiry,'1');assert.equal(await c.cp.verify(second,b.equipmentHash,b.reportHash),false);
 const code=await c.provider.getCode(c.address);const runtimeMatches=code.slice(2)===require('../build/CalibPass.json').evm.deployedBytecode.object;assert.equal(runtimeMatches,true);
 const result={network:'Ganache local only; NOT Sepolia',chainId:1337,executedAt:new Date().toISOString(),address:c.address,deployer:c.addresses[0],issuer:c.addresses[1],lab:c.addresses[3],
  deploymentTransaction:deployment.hash,blockNumber:deployment.blockNumber,runtimeMatches,build:JSON.parse(fs.readFileSync(path.join(root,'build/build-info.json'))),evidence:a,renewalEvidence:b,
  readOnlyInspection:readOnly,observations:{matchingEvidence:valid,modifiedReport:altered,firstCertificateStatus:'Revoked',renewalBeforeExpiry:'Valid',renewalAtExpiry:'Expired',labNFTBalance:String(await c.cp.balanceOf(c.addresses[3]))},entries};
 fs.writeFileSync(path.join(root,'deployment/local-demo.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));
 }finally{await c.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
