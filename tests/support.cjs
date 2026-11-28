const assert = require('node:assert/strict');
const ganache = require('ganache');
const { ethers } = require('ethers');
const { compile } = require('../scripts/compile.cjs');
const compiled = compile(true);
const equipment = ethers.id('BAL-001');
const report = ethers.sha256(ethers.toUtf8Bytes('SYNTHETIC calibration report v1\n'));
const Status = { Valid: 0n, Expired: 1n, Revoked: 2n };
async function tx(promise) { return (await promise).wait(); }
async function fixture() {
  const rpc = ganache.provider({logging:{quiet:true},wallet:{totalAccounts:6,defaultBalance:100},
    chain:{chainId:1337,hardfork:'shanghai',time:new Date('2026-11-09T12:00:00Z')},miner:{timestampIncrement:0}});
  const provider = new ethers.BrowserProvider(rpc,undefined,{cacheTimeout:-1,pollingInterval:10});
  const signers = await Promise.all([0,1,2,3,4,5].map(i=>provider.getSigner(i)));
  const addresses = await Promise.all(signers.map(s=>s.getAddress()));
  const a = compiled.artifact;
  const cp = await new ethers.ContractFactory(a.abi,a.evm.bytecode.object,signers[0]).deploy(addresses[0]);
  await cp.waitForDeployment();
  const role = await cp.ISSUER_ROLE();
  await tx(cp.grantRole(role,addresses[1])); await tx(cp.grantRole(role,addresses[2]));
  return {rpc,provider,signers,addresses,cp,role,address:await cp.getAddress(),
    async close(){provider.destroy();await rpc.disconnect();}};
}
async function now(c) { return BigInt((await c.rpc.request({method:'eth_getBlockByNumber',params:['latest',false]})).timestamp); }
async function at(c,t) {
  await c.rpc.request({method:'evm_setTime',params:[Number(t)*1000]});
  await c.rpc.request({method:'evm_mine',params:[]}); assert.equal(await now(c),BigInt(t));
}
function event(contract,receipt,name) {
  const matches = receipt.logs.flatMap(l=>{try{return [contract.interface.parseLog(l)];}catch{return [];}}).filter(x=>x?.name===name);
  assert.equal(matches.length,1,`Exactly one ${name} event`);return matches[0].args;
}
async function issue(c,options={}) {
  const recipient=options.recipient??c.addresses[3], signer=options.signer??1;
  const expiry=options.expiry??(await now(c)+3600n);
  const receipt=await tx(c.cp.connect(c.signers[signer]).issue(recipient,options.equipment??equipment,options.report??report,expiry));
  const args=event(c.cp,receipt,'Issued');
  return {id:args.tokenId,args,receipt,certificate:await c.cp.getCertificate(args.tokenId)};
}
async function state(c) {
  const next=await c.cp.nextTokenId(); const records=[];
  for(let id=1n;id<next;id++) records.push([await c.cp.ownerOf(id),Array.from(await c.cp.getCertificate(id)),await c.cp.status(id)]);
  return {next,records,balances:await Promise.all(c.addresses.map(a=>c.cp.balanceOf(a))),
    roles:await Promise.all(c.addresses.map(a=>c.cp.hasRole(c.role,a))),
    ether:await c.rpc.request({method:'eth_getBalance',params:[c.address,'latest']})};
}
async function reject(c,method,args,name,signer=1,overrides={}) {
  const contract=typeof signer==='number'?c.cp.connect(c.signers[signer]):signer;
  const before=await state(c); let parsed;
  try { await contract[method].staticCall(...args,overrides); }
  catch(e) {
    const data=e.data||e.info?.error?.data?.result;
    try { parsed=c.cp.interface.parseError(data); } catch { throw e; }
  }
  assert.equal(parsed?.name,name,`Expected ${name} from ${method}`);
  const fragment=contract.interface.getFunction(method);
  if(!['view','pure'].includes(fragment.stateMutability)) {
    let reverted=false;
    try {await tx(contract[method](...args,{...overrides,gasLimit:2000000}));}
    catch(e){assert.equal(e.receipt?.status,0);reverted=true;}
    assert.ok(reverted,'An actual mined transaction must revert');
  }
  assert.deepEqual(await state(c),before,'Rejected calls preserve recorded state and balances');return parsed;
}
async function deployFixture(c,name,args=[]) {
  const a=compiled.output.contracts['tests/fixtures/Receivers.sol'][name];
  const contract=await new ethers.ContractFactory(a.abi,a.evm.bytecode.object,c.signers[0]).deploy(...args);
  await contract.waitForDeployment();return contract;
}
module.exports={assert,ethers,compiled,equipment,report,Status,tx,fixture,now,at,event,issue,state,reject,deployFixture};
