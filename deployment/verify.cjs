const {read,save,connection,validateDeployment,fail}=require('./common.cjs');
async function main(){
 const key=process.env.ETHERSCAN_API_KEY;if(!key)throw Error('Set ETHERSCAN_API_KEY locally, or use the Etherscan website. No wallet private key is needed.');
 const info=read('deployment/sepolia.json'),input=read('deployment/sepolia-standard-input.json');const provider=await connection();
 try{
 await validateDeployment(provider,info.address,info.transactionHash);
 if(JSON.stringify(input)!==JSON.stringify(read('build/standard-input.json')))throw Error('Imported deployment input differs from current build.');
 async function request(fields){const response=await fetch('https://api.etherscan.io/v2/api',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
 body:new URLSearchParams({chainid:'11155111',module:'contract',apikey:key,...fields}),signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('Etherscan HTTP '+response.status);return response.json();}
 let result=await request({action:'verifysourcecode',contractaddress:info.address,sourceCode:JSON.stringify(input),codeformat:'solidity-standard-json-input',contractname:'contracts/CalibPass.sol:CalibPass',
 compilerversion:'v0.8.26+commit.8a97fa7a',constructorArguments:info.constructorArguments,licenseType:'3'});
 let verified=/already verified/i.test(String(result.result));
 if(!verified&&result.status!=='1')throw Error('Etherscan submission rejected: '+result.result);
 const guid=verified?null:result.result;
 for(let i=0;!verified&&i<12;i++){
 await new Promise(resolve=>setTimeout(resolve,5000));result=await request({action:'checkverifystatus',guid});
 verified=result.status==='1'&&/pass.*verified|already verified/i.test(String(result.result));
 if(!verified&&!/pending|queue/i.test(String(result.result)))throw Error('Verification failed: '+result.result);
 }
 if(!verified)throw Error('Verification is pending; rerun later.');
 // Independently request the verified source metadata before marking the explorer gate complete.
 const source=await request({action:'getsourcecode',address:info.address});const row=source.result?.[0];
 if(source.status!=='1'||!row?.SourceCode||row.ContractName!=='CalibPass'||!String(row.CompilerVersion).includes('0.8.26+commit.8a97fa7a'))throw Error('Explorer source metadata could not be confirmed.');
 save('verification.json',{status:'verified',address:info.address,chainId:11155111,checkedAt:new Date().toISOString(),etherscanUrl:info.etherscanUrl,response:result.result,compiler:row.CompilerVersion});
 console.log('Explorer source verified:',info.etherscanUrl);
 }finally{provider.destroy();}
}
main().catch(fail);
