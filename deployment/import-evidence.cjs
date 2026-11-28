const fs=require('node:fs');const path=require('node:path');const {ethers}=require('ethers');const {root}=require('../scripts/compile.cjs');
const {read,save,connection,validateDeployment,fail}=require('./common.cjs');
async function main(){
 const file=process.argv[2];if(!file)throw Error('Usage: npm run import:evidence -- /path/to/calibpass-public-evidence.json');
 const candidate=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!ethers.isAddress(candidate.address)||!/^0x[0-9a-fA-F]{64}$/.test(candidate.deploymentTransaction||''))throw Error('Export needs contract address and deployment transaction hash.');
 if(!Array.isArray(candidate.entries)||candidate.entries.length>100)throw Error('Expected at most 100 public transaction records.');
 const provider=await connection();
 try{
 const deployment=await validateDeployment(provider,candidate.address,candidate.deploymentTransaction);
 const cp=new ethers.Contract(deployment.address,read('build/CalibPass.json').abi,provider);
 const receipts=[],issued=[],revoked=[];let granted=false;
 for(const hash of new Set(candidate.entries.map(e=>e.transactionHash))){
 if(!/^0x[0-9a-fA-F]{64}$/.test(hash||''))throw Error('Invalid transaction hash.');
 const r=await provider.getTransactionReceipt(hash);const t=await provider.getTransaction(hash);
 if(!r||r.status!==1||r.to?.toLowerCase()!==deployment.address.toLowerCase()||!t||t.chainId!==11155111n)throw Error('A public transaction failed or belongs to another contract/network.');
 const events=r.logs.filter(l=>l.address.toLowerCase()===deployment.address.toLowerCase()).flatMap(l=>{try{return[cp.interface.parseLog(l)];}catch{return[];}}).filter(Boolean);
 for(const e of events){
 if(e.name==='RoleGranted'&&e.args.role===await cp.ISSUER_ROLE())granted=true;
 if(e.name==='Issued')issued.push({id:e.args.tokenId,equipment:e.args.equipmentHash,report:e.args.reportHash,block:r.blockNumber,hash});
 if(e.name==='Revoked')revoked.push({id:e.args.tokenId,hash});
 }
 receipts.push({transactionHash:hash,blockNumber:r.blockNumber,blockHash:r.blockHash,from:t.from,operation:cp.interface.parseTransaction({data:t.data,value:t.value})?.name,
  gasUsed:String(r.gasUsed),status:r.status,events:events.map(e=>({name:e.name,args:Array.from(e.args).map(v=>typeof v==='bigint'?String(v):v)}))});
 }
 let positive=false,negative=false,revocation=false;const checks=[];
 for(const e of issued){
 const atIssue=await cp.verify(e.id,e.equipment,e.report,{blockTag:e.block});
 const altered=ethers.toBeHex(BigInt(e.report)^1n,32);
 const mismatch=await cp.verify(e.id,e.equipment,altered,{blockTag:e.block});
 positive ||= atIssue;negative ||= !mismatch;
 const wasRevoked=revoked.some(r=>r.id===e.id);
 if(wasRevoked){if(await cp.status(e.id)!==2n||await cp.verify(e.id,e.equipment,e.report)!==false)throw Error('Revocation evidence does not match current state.');revocation=true;}
 checks.push({tokenId:String(e.id),matchingAtIssue:atIssue,alteredAtIssue:mismatch,revoked:wasRevoked});
 }
 const complete=granted&&positive&&negative&&revocation;
 save('sepolia.json',deployment);fs.copyFileSync(path.join(root,'build/standard-input.json'),path.join(root,'deployment/sepolia-standard-input.json'));
 save('public-smoke.json',{address:deployment.address,chainId:11155111,validatedAt:new Date().toISOString(),complete,checks:{issuerGranted:granted,positiveVerification:positive,negativeVerification:negative,revocation},certificates:checks,receipts});
 console.log('Public evidence RPC-validated:',complete?'grant, issue, verify and revoke complete':'some required demo operations are missing');
 console.log(deployment.etherscanUrl);
 }finally{provider.destroy();}
}
main().catch(fail);
