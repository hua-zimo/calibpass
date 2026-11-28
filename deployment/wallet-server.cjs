const http=require('node:http');const fs=require('node:fs');const path=require('node:path');
const {root}=require('../scripts/compile.cjs');
const routes={
 '/':['deployment/wallet/index.html','text/html; charset=utf-8'],
 '/app.js':['deployment/wallet/app.js','text/javascript; charset=utf-8'],
 '/style.css':['deployment/wallet/style.css','text/css; charset=utf-8'],
 '/ethers.js':['node_modules/ethers/dist/ethers.umd.min.js','text/javascript; charset=utf-8'],
 '/api/artifact':['build/CalibPass.json','application/json'],
 '/verification-input.json':['build/standard-input.json','application/json'],
 '/example.pdf':['examples/calibration-report.pdf','application/pdf'],
 '/example-v2.pdf':['examples/calibration-report-v2.pdf','application/pdf']
};
function makeServer(){return http.createServer((req,res)=>{
 const port=req.socket.localPort;const allowed=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);
 let originOK=true;try{if(req.headers.origin)originOK=allowed.has(new URL(req.headers.origin).host);}catch{originOK=false;}
 if(!allowed.has(req.headers.host)||!originOK){res.writeHead(403);res.end('Local access only');return;}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end('Read-only server');return;}
 let route;try{route=routes[new URL(req.url,'http://127.0.0.1').pathname];}catch{res.writeHead(400);res.end();return;}
 if(!route){res.writeHead(404);res.end('Not found');return;}
 const file=path.join(root,route[0]);
 if(!fs.existsSync(file)){res.writeHead(503);res.end('Run npm run compile first.');return;}
 res.writeHead(200,{'Content-Type':route[1],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
 'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});
 if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
});}
if(require.main===module){const port=Number(process.env.PORT||8766);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('PORT must be 1024–65535');makeServer().listen(port,'127.0.0.1',()=>console.log(`CalibPass deployment helper: http://127.0.0.1:${port} (wallet signs every transaction; no private-key input)`));}
module.exports={makeServer};
