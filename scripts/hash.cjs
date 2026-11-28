const fs=require('node:fs');const {ethers}=require('ethers');
function normalizeEquipmentId(value){
  if(typeof value!=='string')throw Error('Equipment ID must be text');
  const trimmed=value.trim();
  if(!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(trimmed))throw Error('Equipment ID: 1–64 ASCII letters/digits, dot, underscore, colon or hyphen; first character must be a letter/digit.');
  return trimmed.toUpperCase();
}
function evidence(id,bytes){const normalizedId=normalizeEquipmentId(id);return{normalizedId,equipmentHash:ethers.keccak256(ethers.toUtf8Bytes(normalizedId)),reportHash:ethers.sha256(bytes)};}
if(require.main===module){const[id,file]=process.argv.slice(2);if(!id||!file){console.error('Usage: npm run hash -- BAL-001 examples/calibration-report.pdf');process.exit(1);}console.log(JSON.stringify(evidence(id,fs.readFileSync(file)),null,2));}
module.exports={normalizeEquipmentId,evidence};
