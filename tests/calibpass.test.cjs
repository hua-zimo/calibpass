const test=require('node:test');
const fs=require('node:fs');const path=require('node:path');
const {root}=require('../scripts/compile.cjs');
const caseEvidence=require('./case-evidence.json');
const {assert,ethers,compiled,equipment,report,Status,tx,fixture,now,at,event,issue,state,reject,deployFixture}=require('./support.cjs');
const records=[];
function check(id,purpose,expected,run) {
  test(`${id} ${purpose}`,async()=>{
    let c;const started=Date.now();
    const {preconditions,steps,actual}=caseEvidence[id];
    const record={id,purpose,preconditions,steps,expected};
    try{c=await fixture();await run(c);record.actual=actual;record.status='Pass';}
    catch(e){record.actual=e.message;record.status='Fail';throw e;}
    finally{record.durationMs=Date.now()-started;records.push(record);if(c)await c.close();}
  });
}
process.on('exit',()=>{
 fs.mkdirSync(path.join(root,'audit'),{recursive:true});
 fs.writeFileSync(path.join(root,'audit/test-results.json'),JSON.stringify({executedAt:new Date().toISOString(),node:process.version,
 network:'Ganache local chain 1337 (not Sepolia)',passed:records.filter(r=>r.status==='Pass').length,failed:records.filter(r=>r.status==='Fail').length,
 tests:records.sort((a,b)=>a.id.localeCompare(b.id))},null,2)+'\n');
});
check('T01','Constructor roles and empty collection','Admin is not automatically an issuer; IDs start at 1; zero NFT balances.',async c=>{
 assert.equal(await c.cp.hasRole(ethers.ZeroHash,c.addresses[0]),true);assert.equal(await c.cp.hasRole(c.role,c.addresses[0]),false);
 assert.equal(await c.cp.nextTokenId(),1n);assert.equal(await c.cp.balanceOf(c.addresses[3]),0n);
 assert.equal(await c.cp.name(),'CalibPass Calibration Certificate');assert.equal(await c.cp.symbol(),'CALIB');
});
check('T02','Reject zero admin','Constructor reverts with InvalidAdmin.',async c=>{
 const f=new ethers.ContractFactory(compiled.artifact.abi,compiled.artifact.evm.bytecode.object,c.signers[0]);let name;
 try{await f.deploy(ethers.ZeroAddress);}catch(e){name=c.cp.interface.parseError(e.data||e.info?.error?.data?.result)?.name;}
 assert.equal(name,'InvalidAdmin');
});
check('T03','Interface detection','ERC-165, ERC-721, metadata, AccessControl and ERC-5192 supported; invalid IDs false.',async c=>{
 for(const id of ['0x01ffc9a7','0x80ac58cd','0x5b5e139f','0x7965db0b','0xb45a3c0e'])assert.equal(await c.cp.supportsInterface(id),true);
 for(const id of ['0xffffffff','0x00000000'])assert.equal(await c.cp.supportsInterface(id),false);
});
check('T04','Admin grants and revokes issuer role','RoleGranted/RoleRevoked identify account, role and sender.',async c=>{
 const g=event(c.cp,await tx(c.cp.grantRole(c.role,c.addresses[4])),'RoleGranted');assert.equal(g.account,c.addresses[4]);assert.equal(g.sender,c.addresses[0]);assert.equal(g.role,c.role);
 const r=event(c.cp,await tx(c.cp.revokeRole(c.role,c.addresses[4])),'RoleRevoked');assert.equal(r.account,c.addresses[4]);assert.equal(await c.cp.hasRole(c.role,c.addresses[4]),false);
});
check('T05','Reject unauthorized role changes','AccessControlUnauthorizedAccount; no role changes.',async c=>{
 for(const m of ['grantRole','revokeRole'])await reject(c,m,[c.role,c.addresses[2]],'AccessControlUnauthorizedAccount',4);
});
check('T06','Reject role grant to zero address','InvalidRoleAccount; usable permissions remain unchanged.',c=>reject(c,'grantRole',[c.role,ethers.ZeroAddress],'InvalidRoleAccount',0));
check('T07','Issue certificate and inspect exact state','ID, owner, hashes, issuer, timestamps, key and balance match; Valid and locked.',async c=>{
 const {id,certificate:a,args,receipt}=await issue(c);assert.equal(id,1n);assert.equal(await c.cp.nextTokenId(),2n);
 assert.equal(await c.cp.ownerOf(id),c.addresses[3]);assert.equal(await c.cp.balanceOf(c.addresses[3]),1n);
 assert.equal(a.issuer,c.addresses[1]);assert.equal(a.equipmentHash,equipment);assert.equal(a.reportHash,report);assert.equal(a.revoked,false);
 assert.equal(a.issuedAt,BigInt((await c.provider.getBlock(receipt.blockNumber)).timestamp));assert.equal(a.validUntil,a.issuedAt+3600n);
 assert.equal(args.recipient,c.addresses[3]);assert.equal(await c.cp.status(id),Status.Valid);assert.equal(await c.cp.locked(id),true);
 const key=await c.cp.certificateKey(c.addresses[1],equipment,report);assert.equal(await c.cp.usedCertificateKeys(key),true);
 assert.equal(key,ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address','bytes32','bytes32'],[c.addresses[1],equipment,report])));
});
check('T08','Mint event arguments and indexed topics','One Transfer, Issued, Locked; exact recipient/evidence; three indexed Issued fields.',async c=>{
 const {id,receipt,args}=await issue(c);const t=event(c.cp,receipt,'Transfer');assert.equal(t.from,ethers.ZeroAddress);assert.equal(t.to,c.addresses[3]);assert.equal(t.tokenId,id);
 assert.equal(args.issuer,c.addresses[1]);assert.equal(args.equipmentHash,equipment);assert.equal(args.reportHash,report);
 assert.equal(event(c.cp,receipt,'Locked').tokenId,id);
 const log=receipt.logs.find(l=>l.topics[0]===c.cp.interface.getEvent('Issued').topicHash);assert.equal(log.topics.length,4);
});
check('T09','Reject issuance by outsider and unprivileged admin','Both require ISSUER_ROLE; no token, key or balance change.',async c=>{
 for(const signer of [0,4])await reject(c,'issue',[c.addresses[3],equipment,report,await now(c)+3600n],'AccessControlUnauthorizedAccount',signer);
});
for(const [id,label,to] of [['T10','zero recipient',()=>ethers.ZeroAddress],['T11','contract itself',c=>c.address]])
 check(id,`Reject ${label}`,'InvalidRecipient; ID/key/balances preserved.',async c=>reject(c,'issue',[to(c),equipment,report,await now(c)+3600n],'InvalidRecipient'));
check('T12','Reject zero equipment or report hash','InvalidHash for each zero hash.',async c=>{
 for(const [e,r]of[[ethers.ZeroHash,report],[equipment,ethers.ZeroHash]])await reject(c,'issue',[c.addresses[3],e,r,await now(c)+3600n],'InvalidHash');
});
check('T13','Reject expiry at or before current time','InvalidExpiry for zero, now minus one and now.',async c=>{
 const t=await now(c);for(const d of[0n,t-1n,t])await reject(c,'issue',[c.addresses[3],equipment,report,d],'InvalidExpiry');
});
check('T14','Minimum future expiry','Issuance at now plus one second succeeds, then expires exactly at deadline.',async c=>{
 const t=await now(c);const {id}=await issue(c,{expiry:t+1n});assert.equal(await c.cp.status(id),Status.Valid);await at(c,t+1n);assert.equal(await c.cp.status(id),Status.Expired);
});
check('T15','Maximum uint256 expiry','Accepted without casting/overflow; no policy maximum beyond a future timestamp.',async c=>{
 const {id,certificate:a}=await issue(c,{expiry:ethers.MaxUint256});assert.equal(a.validUntil,ethers.MaxUint256);assert.equal(await c.cp.status(id),Status.Valid);
});
check('T16','Duplicate evidence cannot be reminted to another recipient or expiry','DuplicateCertificate; original ownership and key remain.',async c=>{
 await issue(c);await reject(c,'issue',[c.addresses[4],equipment,report,await now(c)+7200n],'DuplicateCertificate');
});
check('T17','Different report creates a new certificate','Renewal has a new ID; old record remains unchanged.',async c=>{
 const a=await issue(c);const b=await issue(c,{report:ethers.id('report v2')});assert.equal(b.id,2n);assert.deepEqual(Array.from(await c.cp.getCertificate(a.id)),Array.from(a.certificate));assert.equal(await c.cp.balanceOf(c.addresses[3]),2n);
});
check('T18','Different equipment or issuer has an independent key','Same report may describe another device; another issuer attests independently.',async c=>{
 const a=await issue(c);const b=await issue(c,{equipment:ethers.id('BAL-002')});const d=await issue(c,{signer:2});assert.deepEqual([a.id,b.id,d.id],[1n,2n,3n]);assert.equal(d.certificate.issuer,c.addresses[2]);
});
check('T19','Matching evidence verifies; either mismatch fails','True only for both exact hashes on a Valid certificate.',async c=>{
 const {id}=await issue(c);assert.equal(await c.cp.verify(id,equipment,report),true);
 for(const[e,r]of[[ethers.ZeroHash,report],[equipment,ethers.ZeroHash],[ethers.id('other'),report],[equipment,ethers.id('altered')]])assert.equal(await c.cp.verify(id,e,r),false);
});
check('T20','Reject unknown IDs in every certificate query','ERC721NonexistentToken for 0, next ID and uint256 maximum.',async c=>{
 for(const id of[0n,1n,ethers.MaxUint256])for(const[m,args]of[['getCertificate',[id]],['status',[id]],['locked',[id]],['ownerOf',[id]],['tokenURI',[id]],['verify',[id,equipment,report]]])await reject(c,m,args,'ERC721NonexistentToken');
});
for(const[id,offset,expected]of[['T21',-1n,Status.Valid],['T22',0n,Status.Expired],['T23',1n,Status.Expired]])
 check(id,`Computed expiry at deadline ${offset}`,'Exact complementary time boundary; NFT ownership and locked status unchanged.',async c=>{
 const {id,certificate:a}=await issue(c);await at(c,a.validUntil+offset);assert.equal(await c.cp.status(id),expected);assert.equal(await c.cp.verify(id,equipment,report),expected===Status.Valid);
 assert.equal(await c.cp.ownerOf(id),c.addresses[3]);assert.equal(await c.cp.locked(id),true);assert.equal((await c.cp.getCertificate(id)).reportHash,report);
 });
check('T24','Original issuer revokes once','Revoked event; false verification; record, owner and NFT balance retained.',async c=>{
 const {id,certificate:a}=await issue(c);const r=event(c.cp,await tx(c.cp.connect(c.signers[1]).revoke(id)),'Revoked');assert.equal(r.tokenId,id);assert.equal(r.caller,c.addresses[1]);
 assert.equal(await c.cp.status(id),Status.Revoked);assert.equal(await c.cp.verify(id,equipment,report),false);assert.equal(await c.cp.balanceOf(c.addresses[3]),1n);
 const b=await c.cp.getCertificate(id);assert.deepEqual(Array.from(b).slice(0,-1),Array.from(a).slice(0,-1));assert.equal(b.revoked,true);
});
check('T25','Admin emergency revocation','Admin can revoke certificates issued by either institution.',async c=>{
 for(const signer of[1,2]){const{id}=await issue(c,{signer});await tx(c.cp.revoke(id));assert.equal(await c.cp.status(id),Status.Revoked);}
});
check('T26','Reject revocation by another issuer, lab or outsider','UnauthorizedRevocation; live certificate unchanged.',async c=>{
 const{id}=await issue(c);for(const signer of[2,3,4])await reject(c,'revoke',[id],'UnauthorizedRevocation',signer);
});
check('T27','Reject repeated revocation','AlreadyRevoked; no second mutation or token deletion.',async c=>{
 const{id}=await issue(c);await tx(c.cp.connect(c.signers[1]).revoke(id));await reject(c,'revoke',[id],'AlreadyRevoked');await reject(c,'revoke',[id],'AlreadyRevoked',0);
});
check('T28','Issuer removal preserves history and blocks issuance/revocation','Certificate remains Valid; removed issuer loses both mutation permissions; admin recovers.',async c=>{
 const{id}=await issue(c);await tx(c.cp.revokeRole(c.role,c.addresses[1]));assert.equal(await c.cp.verify(id,equipment,report),true);
 await reject(c,'issue',[c.addresses[3],equipment,ethers.id('new'),await now(c)+3600n],'AccessControlUnauthorizedAccount');
 await reject(c,'revoke',[id],'UnauthorizedRevocation');await tx(c.cp.revoke(id));assert.equal(await c.cp.status(id),Status.Revoked);
});
check('T29','Revocation precedence and revocation after expiry','Expired can become Revoked; later reads stay Revoked.',async c=>{
 const{id,certificate:a}=await issue(c);await at(c,a.validUntil);assert.equal(await c.cp.status(id),Status.Expired);await tx(c.cp.connect(c.signers[1]).revoke(id));
 await at(c,a.validUntil+1n);assert.equal(await c.cp.status(id),Status.Revoked);
});
check('T30','Duplicate key persists after expiry and revocation','Neither state frees the used key; new report required.',async c=>{
 const{id,certificate:a}=await issue(c);await at(c,a.validUntil);await reject(c,'issue',[c.addresses[3],equipment,report,a.validUntil+3600n],'DuplicateCertificate');
 await tx(c.cp.revoke(id));await reject(c,'issue',[c.addresses[3],equipment,report,a.validUntil+3600n],'DuplicateCertificate');
});
for(const[id,method,tail]of[['T31','transferFrom',[]],['T32','safeTransferFrom(address,address,uint256)',[]],['T33','safeTransferFrom(address,address,uint256,bytes)',['0x1234']]])
 check(id,`Reject ${method}`,'TokenLocked even for owner; state and balances unchanged.',async c=>{const{id}=await issue(c);await reject(c,method,[c.addresses[3],c.addresses[4],id,...tail],'TokenLocked',3);});
check('T34','Per-token approval cannot bypass locking','Approval works as inherited; approved transfer still reverts.',async c=>{
 const{id}=await issue(c);event(c.cp,await tx(c.cp.connect(c.signers[3]).approve(c.addresses[5],id)),'Approval');assert.equal(await c.cp.getApproved(id),c.addresses[5]);
 await reject(c,'transferFrom',[c.addresses[3],c.addresses[4],id],'TokenLocked',5);
});
check('T35','Operator approval cannot bypass locking','ApprovalForAll is preserved; operator transfer still reverts.',async c=>{
 const{id}=await issue(c);event(c.cp,await tx(c.cp.connect(c.signers[3]).setApprovalForAll(c.addresses[5],true)),'ApprovalForAll');assert.equal(await c.cp.isApprovedForAll(c.addresses[3],c.addresses[5]),true);
 await reject(c,'safeTransferFrom(address,address,uint256)',[c.addresses[3],c.addresses[4],id],'TokenLocked',5);
});
check('T36','Locked for self-transfers, burns and terminal states','Transfer to self/zero, expired and revoked transfers all revert.',async c=>{
 const{id,certificate:a}=await issue(c);for(const to of[c.addresses[3],ethers.ZeroAddress])await reject(c,'transferFrom',[c.addresses[3],to,id],to===ethers.ZeroAddress?'ERC721InvalidReceiver':'TokenLocked',3);
 await at(c,a.validUntil);await reject(c,'transferFrom',[c.addresses[3],c.addresses[4],id],'TokenLocked',3);await tx(c.cp.revoke(id));await reject(c,'transferFrom',[c.addresses[3],c.addresses[4],id],'TokenLocked',3);
});
check('T37','Safe-mint callback sees complete state','Recipient observes its ownership, original issuer and locked status.',async c=>{
 const r=await deployFixture(c,'ProbeReceiver',[c.address,0]);const{id}=await issue(c,{recipient:await r.getAddress()});assert.equal(await r.observedOwner(),await r.getAddress());assert.equal(await r.observedIssuer(),c.addresses[1]);assert.equal(await r.observedLocked(),true);assert.equal(await c.cp.ownerOf(id),await r.getAddress());
});
check('T38','Reject receiver without ERC721Receiver','ERC721InvalidReceiver; ID, records, key and recipient balance roll back.',async c=>{
 const r=await deployFixture(c,'NoReceiver');await reject(c,'issue',[await r.getAddress(),equipment,report,await now(c)+3600n],'ERC721InvalidReceiver');
 assert.equal(await c.cp.usedCertificateKeys(await c.cp.certificateKey(c.addresses[1],equipment,report)),false);assert.equal(await c.cp.balanceOf(await r.getAddress()),0n);
});
check('T39','Rejected safe mint can be retried with the same evidence','Failed receipt status 0; no key leak; accepting retry gets ID 1.',async c=>{
 const r=await deployFixture(c,'ProbeReceiver',[c.address,1]);await reject(c,'issue',[await r.getAddress(),equipment,report,await now(c)+3600n],'ERC721InvalidReceiver');
 await tx(r.configure(0));const{id}=await issue(c,{recipient:await r.getAddress()});assert.equal(id,1n);assert.equal(await c.cp.balanceOf(await r.getAddress()),1n);
});
check('T40','Authorized receiver cannot reenter issue or revoke','Both callbacks return ReentrancyGuardReentrantCall; outer issue remains Valid with one token.',async c=>{
 const r=await deployFixture(c,'ProbeReceiver',[c.address,2]);await tx(c.cp.grantRole(c.role,await r.getAddress()));
 const receipt=await tx(r.start(equipment,report,await now(c)+3600n));const{id}= {id:event(c.cp,receipt,'Issued').tokenId};
 assert.equal(await r.mintReentrySucceeded(),false);assert.equal(await r.revokeReentrySucceeded(),false);
 const selector=ethers.id('ReentrancyGuardReentrantCall()').slice(0,10);assert.equal(await r.mintError(),selector);assert.equal(await r.revokeError(),selector);
 assert.equal(await c.cp.nextTokenId(),2n);assert.equal(await c.cp.status(id),Status.Valid);assert.equal(await c.cp.balanceOf(await r.getAddress()),1n);
});
check('T41','Bubbled callback failure rolls back every mint effect','No token, increment or used key; later unrelated user can mint.',async c=>{
 const r=await deployFixture(c,'ProbeReceiver',[c.address,3]);const addr=await r.getAddress();await tx(c.cp.grantRole(c.role,addr));
 await assert.rejects(async()=>{await tx(r.start(equipment,report,await now(c)+3600n,{gasLimit:2000000}));},e=>e.receipt?.status===0);
 assert.equal(await c.cp.nextTokenId(),1n);assert.equal(await c.cp.usedCertificateKeys(await c.cp.certificateKey(addr,equipment,report)),false);assert.equal(await c.cp.balanceOf(addr),0n);
 assert.equal((await issue(c)).id,1n);
});
check('T42','Ordinary Ether and payable issue are rejected','Contract holds no Ether from plain transfers or nonpayable calls.',async c=>{
 await assert.rejects(async()=>{await tx(c.signers[0].sendTransaction({to:c.address,value:1n,gasLimit:50000}));},e=>e.receipt?.status===0);
 await assert.rejects(async()=>{await tx(c.cp.connect(c.signers[1]).issue(c.addresses[3],equipment,report,await now(c)+3600n,{value:1n,gasLimit:2000000}));},e=>e.receipt?.status===0);
 assert.equal((await state(c)).ether,'0x0');assert.equal(await c.cp.nextTokenId(),1n);
});
check('T43','Issuer voluntarily renounces role and can be reauthorized','History survives; renunciation blocks changes; regrant restores original-issuer revocation.',async c=>{
 const{id}=await issue(c);await tx(c.cp.connect(c.signers[1]).renounceRole(c.role,c.addresses[1]));await reject(c,'revoke',[id],'UnauthorizedRevocation');
 assert.equal(await c.cp.status(id),Status.Valid);await tx(c.cp.grantRole(c.role,c.addresses[1]));await tx(c.cp.connect(c.signers[1]).revoke(id));assert.equal(await c.cp.status(id),Status.Revoked);
});
check('T44','Unknown revocation and transfer cannot create records','ERC721NonexistentToken; no new tokens.',async c=>{
 await reject(c,'revoke',[1n],'ERC721NonexistentToken');await reject(c,'transferFrom',[c.addresses[3],c.addresses[4],1n],'ERC721NonexistentToken',3);
});
check('T45','Multiple issuers and certificates remain isolated','Revoking one certificate cannot alter another issuer record or aggregate NFT balances.',async c=>{
 const a=await issue(c);const b=await issue(c,{signer:2,recipient:c.addresses[4]});await tx(c.cp.connect(c.signers[1]).revoke(a.id));
 assert.equal(await c.cp.status(b.id),Status.Valid);assert.equal(await c.cp.verify(b.id,equipment,report),true);assert.equal(await c.cp.balanceOf(c.addresses[3]),1n);assert.equal(await c.cp.balanceOf(c.addresses[4]),1n);
});

check('T46','Canonical equipment normalization','Trim/case aliases map to the same hash, preserving the documented device convention.',async()=>{
 const{evidence,normalizeEquipmentId}=require('../scripts/hash.cjs');const bytes=Buffer.from('synthetic');
 assert.equal(normalizeEquipmentId('  bal-001  '),'BAL-001');assert.deepEqual(evidence(' bal-001 ',bytes),evidence('BAL-001',bytes));
});
check('T47','Reject ambiguous equipment identifiers','Empty strings, embedded whitespace, non-ASCII and leading punctuation rejected.',async()=>{
 const{normalizeEquipmentId}=require('../scripts/hash.cjs');for(const value of['',' ','BAL 001','BAL\t001','BÄL-001','ß','-BAL'])assert.throws(()=>normalizeEquipmentId(value));
});
check('T48','Equipment identifier length boundary','64 ASCII characters accepted; 65 rejected.',async()=>{
 const{normalizeEquipmentId}=require('../scripts/hash.cjs');assert.equal(normalizeEquipmentId('a'.repeat(64)),'A'.repeat(64));assert.throws(()=>normalizeEquipmentId('a'.repeat(65)));
});
check('T49','Exact raw report bytes are hashed with SHA-256','Known independent SHA-256 matches; line-ending or content changes change report hash.',async()=>{
 const{evidence}=require('../scripts/hash.cjs');const crypto=require('node:crypto');const bytes=Buffer.from('REPORT\n');
 assert.equal(evidence('BAL-001',bytes).reportHash,'0x'+crypto.createHash('sha256').update(bytes).digest('hex'));
 assert.notEqual(evidence('BAL-001',bytes).reportHash,evidence('BAL-001',Buffer.from('REPORT\r\n')).reportHash);
 assert.notEqual(evidence('BAL-001',bytes).reportHash,ethers.keccak256(bytes));
});
check('T50','Deployment helper serves only public allowlisted files','CSP enabled; unknown files, wrong Host/Origin and POST denied; malformed Origin cannot crash server.',async()=>{
 const{makeServer}=require('../deployment/wallet-server.cjs');const http=require('node:http');const server=makeServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const port=server.address().port;const request=(route,options={})=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port,path:route,...options},res=>{res.resume();res.on('end',()=>resolve({status:res.statusCode,headers:res.headers}));});req.on('error',reject);req.end();});
 try{const r=await request('/');assert.equal(r.status,200);assert.ok(r.headers['content-security-policy'].includes("frame-ancestors 'none'"));
 for(const route of['/.env','/package.json','/contracts/CalibPass.sol','/api/credentials'])assert.equal((await request(route)).status,404);
 assert.equal((await request('/',{headers:{Host:'example.com'}})).status,403);
 assert.equal((await request('/',{headers:{Origin:'not-a-url'}})).status,403);
 assert.equal((await request('/',{method:'POST'})).status,405);assert.equal((await request('/api/artifact')).status,200);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
check('T51','Public evidence rejects local chain IDs','Ganache chain 1337 cannot satisfy public deployment validation.',async c=>{
 const{assertSepolia}=require('../deployment/common.cjs');await assert.rejects(()=>assertSepolia(c.provider),/Only Sepolia/);
});
check('T52','Chain ID alone cannot mislabel a local chain as Sepolia','A provider claiming 11155111 with another genesis block is rejected.',async()=>{
 const{assertSepolia}=require('../deployment/common.cjs');const fake={async getNetwork(){return{chainId:11155111n};},async getBlock(){return{hash:ethers.ZeroHash};}};
 await assert.rejects(()=>assertSepolia(fake),/genesis is not canonical Sepolia/);
});
