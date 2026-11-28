const fs=require('node:fs');const {ethers}=require('ethers');const {read,connection,fail}=require('./common.cjs');const {evidence}=require('../scripts/hash.cjs');
async function inspect(provider,address,id,hashes){
 const artifact=read('build/CalibPass.json');const block=await provider.getBlockNumber();const options={blockTag:block};
 if((await provider.getCode(address,block)).toLowerCase()!==('0x'+artifact.evm.deployedBytecode.object).toLowerCase())throw Error('Contract runtime does not match this build.');
 const c=new ethers.Contract(address,artifact.abi,provider);const record=await c.getCertificate(id,options);const s=Number(await c.status(id,options));
 return{networkChainId:String((await provider.getNetwork()).chainId),blockNumber:block,tokenId:String(id),issuer:record.issuer,recipient:await c.ownerOf(id,options),
 issuedAt:String(record.issuedAt),validUntil:String(record.validUntil),recordedEquipmentHash:record.equipmentHash,recordedReportHash:record.reportHash,
 evidenceMatches:record.equipmentHash===hashes.equipmentHash&&record.reportHash===hashes.reportHash,status:['Valid','Expired','Revoked'][s],
 currentlyValidAndMatching:await c.verify(id,hashes.equipmentHash,hashes.reportHash,options),locked:await c.locked(id,options)};
}
async function main(){const[address,id,equipment,file]=process.argv.slice(2);if(!ethers.isAddress(address)||!id||!equipment||!file)throw Error('Usage: npm run inspect -- 0xContractAddress TokenID BAL-001 report.pdf (RPC_URL required; no wallet).');
 const h=evidence(equipment,fs.readFileSync(file));const provider=await connection();try{console.log(JSON.stringify(await inspect(provider,address,BigInt(id),h),null,2));}finally{provider.destroy();}}
if(require.main===module)main().catch(fail);module.exports={inspect};
