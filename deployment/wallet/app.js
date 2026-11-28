/* global ethers */
'use strict';
const $=id=>document.getElementById(id);
let provider,signer,contract,artifact;
let evidence={format:'CalibPass public transaction export v1',chainId:11155111,entries:[]};
try{const saved=JSON.parse(localStorage.getItem('calibpass-public-evidence'));if(saved?.format===evidence.format&&saved.chainId===11155111&&Array.isArray(saved.entries))evidence=saved;}catch{}
const log=text=>{$('log').textContent=`${new Date().toLocaleTimeString()} ${text}\n`+$('log').textContent;};
function save(){localStorage.setItem('calibpass-public-evidence',JSON.stringify(evidence));}
async function wallet(){
 if(!window.ethereum)throw Error('请在已安装 MetaMask 的浏览器中打开此页面。');
 provider=new ethers.BrowserProvider(window.ethereum,'any');
 if((await provider.getNetwork()).chainId!==11155111n)throw Error('请切换至 Sepolia；不会在其他网络发送交易。');
 signer=await provider.getSigner();return signer;
}
async function active(){await wallet();if(!ethers.isAddress($('address').value.trim()))throw Error('请先部署或填写合约地址。');
 const addr=ethers.getAddress($('address').value.trim());if(evidence.address&&evidence.address.toLowerCase()!==addr.toLowerCase())throw Error('当前公开记录属于另一合约，请恢复原地址。');
 const code=await provider.getCode(addr);if(code.toLowerCase()!==('0x'+artifact.evm.deployedBytecode.object).toLowerCase())throw Error('此地址的源码版本与当前 CalibPass 不匹配。');
 contract=new ethers.Contract(addr,artifact.abi,signer);return contract;
}
async function record(label,promise){
 const transaction=await promise;log(`${label}：等待确认 ${transaction.hash}`);const r=await transaction.wait();
 if(r.status!==1)throw Error('交易未成功');
 evidence.entries.push({label,transactionHash:r.hash,blockNumber:r.blockNumber});save();log(`${label}成功：${r.hash}`);return r;
}
async function hashes(){
 const raw=$('equipment').value.trim();if(!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(raw))throw Error('设备编号须为 1–64 个 ASCII 字母/数字或 . _ : -，以字母/数字开头。');
 const file=$('file').files[0];if(!file)throw Error('请选择示例 PDF 或你的非敏感测试文件。');
 return {equipmentHash:ethers.keccak256(ethers.toUtf8Bytes(raw.toUpperCase())),reportHash:ethers.sha256(new Uint8Array(await file.arrayBuffer()))};
}
function id(){const n=$('token').value;if(!/^[1-9][0-9]*$/.test(n))throw Error('证书编号必须为正整数');return BigInt(n);}
function button(name,handler){$(name).addEventListener('click',async()=>{const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await handler();}catch(e){log(e.shortMessage||e.message||String(e));}finally{buttons.forEach(b=>b.disabled=false);}});}
button('connect',async()=>{
 if(!window.ethereum)throw Error('请安装 MetaMask 浏览器扩展。');await window.ethereum.request({method:'eth_requestAccounts'});
 if(BigInt(await window.ethereum.request({method:'eth_chainId'}))!==11155111n)await window.ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xaa36a7'}]});
 await wallet();const a=await signer.getAddress();$('account').textContent=`Sepolia · ${a}`;for(const field of ['issuer','recipient'])if(!$(field).value)$(field).value=a;log('钱包已连接。');
});
button('deploy',async()=>{
 await wallet();const admin=await signer.getAddress();const f=new ethers.ContractFactory(artifact.abi,artifact.evm.bytecode.object,signer);
 const c=await f.deploy(admin,{chainId:11155111});log(`部署等待确认：${c.deploymentTransaction().hash}`);await c.waitForDeployment();const r=await c.deploymentTransaction().wait();
 evidence={format:evidence.format,chainId:11155111,address:await c.getAddress(),deploymentTransaction:r.hash,admin,constructorArguments:ethers.AbiCoder.defaultAbiCoder().encode(['address'],[admin]).slice(2),entries:[]};save();
 $('address').value=evidence.address;$('contract').textContent=`已部署 ${evidence.address}`;log(`部署成功：${evidence.address}`);
});
button('attach',async()=>{await active();const a=await contract.getAddress();if(evidence.address&&evidence.address.toLowerCase()!==a.toLowerCase())throw Error('当前导出记录对应另一份部署。请在同一浏览器恢复原地址，或保存记录后清除 calibpass-public-evidence 本地存储。');$('contract').textContent=`已加载 ${a}`;log('合约版本匹配。');});
button('grant',async()=>{await active();await record('Grant issuer',contract.grantRole(await contract.ISSUER_ROLE(),ethers.getAddress($('issuer').value.trim()),{chainId:11155111}));});
button('remove',async()=>{await active();await record('Remove issuer',contract.revokeRole(await contract.ISSUER_ROLE(),ethers.getAddress($('issuer').value.trim()),{chainId:11155111}));});
button('issue',async()=>{await active();const h=await hashes();const hours=Number($('hours').value);if(!Number.isInteger(hours)||hours<1||hours>87600)throw Error('请输入 1–87600 的整数小时数。');
 const block=await provider.getBlock('latest');const r=await record('Issue',contract.issue(ethers.getAddress($('recipient').value.trim()),h.equipmentHash,h.reportHash,BigInt(block.timestamp)+BigInt(hours*3600),{chainId:11155111}));
 const e=r.logs.flatMap(l=>{try{return[contract.interface.parseLog(l)];}catch{return[];}}).find(e=>e?.name==='Issued');$('token').value=String(e.args.tokenId);log(`证书编号 ${e.args.tokenId}`);
});
button('verify',async()=>{await active();const h=await hashes();const n=id();const c=await contract.getCertificate(n);const status=Number(await contract.status(n));const current=await contract.verify(n,h.equipmentHash,h.reportHash);
 $('verification').textContent=JSON.stringify({tokenId:String(n),issuer:c.issuer,recipient:await contract.ownerOf(n),evidenceMatches:c.equipmentHash===h.equipmentHash&&c.reportHash===h.reportHash,status:['Valid / 有效','Expired / 已过期','Revoked / 已撤销'][status],currentlyValidAndMatching:current,permanentlyLocked:await contract.locked(n)},null,2);log('查询完成；不会发送链上交易。');
});
button('revoke',async()=>{await active();await record('Revoke',contract.revoke(id(),{chainId:11155111}));});
button('export',async()=>{if(!evidence.address||!evidence.deploymentTransaction)throw Error('本浏览器尚无部署记录。');const blob=new Blob([JSON.stringify(evidence,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='calibpass-public-evidence.json';a.click();URL.revokeObjectURL(url);log('已下载公开记录。');});
fetch('/api/artifact').then(r=>{if(!r.ok)throw Error('请先运行 npm run compile');return r.json();}).then(a=>{artifact=a;if(evidence.address)$('address').value=evidence.address;}).catch(e=>log(e.message));
