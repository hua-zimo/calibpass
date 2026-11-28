const fs=require('node:fs');const path=require('node:path');const {ethers}=require('ethers');const {root}=require('../scripts/compile.cjs');
const GENESIS='0x25a5cc106eea7138acab33231d7160d69cb777ee0c2c553fcddf5138993e6dd9';
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const save=(name,value)=>fs.writeFileSync(path.join(root,'deployment',name),JSON.stringify(value,null,2)+'\n');
async function assertSepolia(provider){
 if((await provider.getNetwork()).chainId!==11155111n)throw Error('Only Sepolia chain 11155111 is accepted.');
 const genesis=await provider.getBlock(0);if(genesis?.hash.toLowerCase()!==GENESIS)throw Error('RPC genesis is not canonical Sepolia. Local chains cannot be imported as public evidence.');
}
async function connection(){
 if(!process.env.RPC_URL)throw Error('Set RPC_URL locally to a Sepolia HTTPS JSON-RPC endpoint. Never include credentials in submitted files.');
 const provider=new ethers.JsonRpcProvider(process.env.RPC_URL);
 try{await assertSepolia(provider);return provider;}catch(e){provider.destroy();throw e;}
}
async function validateDeployment(provider,address,hash){
 const a=read('build/CalibPass.json');const code=await provider.getCode(address);
 if(code.toLowerCase()!==('0x'+a.evm.deployedBytecode.object).toLowerCase())throw Error('Deployed runtime does not match the final build.');
 const r=await provider.getTransactionReceipt(hash);const t=await provider.getTransaction(hash);
 if(!r||r.status!==1||!r.contractAddress||r.contractAddress.toLowerCase()!==address.toLowerCase()||!t||t.to!==null||t.chainId!==11155111n)throw Error('Deployment receipt/transaction does not match.');
 const prefix='0x'+a.evm.bytecode.object;if(!t.data.toLowerCase().startsWith(prefix.toLowerCase()))throw Error('Deployment creation bytecode differs from the final compiler input.');
 const suffix='0x'+t.data.slice(prefix.length);const decoded=ethers.AbiCoder.defaultAbiCoder().decode(['address'],suffix);const admin=ethers.getAddress(decoded[0]);
 if(suffix.toLowerCase()!==ethers.AbiCoder.defaultAbiCoder().encode(['address'],[admin]).toLowerCase())throw Error('Unexpected constructor data.');
 if(admin===ethers.ZeroAddress)throw Error('Invalid admin');
 const block=await provider.getBlock(r.blockNumber);
 return {network:'Sepolia',chainId:11155111,genesisHash:GENESIS,address:ethers.getAddress(address),deployer:t.from,admin,
  transactionHash:hash,blockNumber:r.blockNumber,blockHash:r.blockHash,deployedAt:new Date(block.timestamp*1000).toISOString(),
  constructorArguments:suffix.slice(2),compiler:a.compiler,optimizer:{enabled:true,runs:200,details:{yul:false}},evmVersion:'shanghai',openZeppelin:'5.4.0',
  runtimeMatches:true,build:read('build/build-info.json'),etherscanUrl:`https://sepolia.etherscan.io/address/${address}#code`,
  validatedAt:new Date().toISOString()};
}
function fail(e){let message=e.shortMessage||e.message||String(e);for(const value of[process.env.RPC_URL,process.env.ETHERSCAN_API_KEY])if(value)message=message.split(value).join('[redacted]');console.error(message);process.exitCode=1;}
module.exports={GENESIS,read,save,assertSepolia,connection,validateDeployment,fail};
