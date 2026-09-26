import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const auth=JSON.parse(fs.readFileSync('.cache/stock-test-auth.json','utf8'));
const base='http://127.0.0.1:15440/api/v1/stock';
let cookie='';let passed=0;
async function call(path,body,{owner=false,worker=false,csrf=true}={}){
 const headers={};if(body!==undefined){headers['Content-Type']='application/json';if(csrf)headers['X-Stock-Request']='1';}
 if(owner)headers.Cookie=cookie;if(worker)headers.Authorization='Bearer '+auth.worker;
 const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
 const t=await r.text();let data;try{data=JSON.parse(t);}catch{data=t;}
 return {status:r.status,data,headers:r.headers};
}
function status(r,n){assert.equal(r.status,n,'unexpected HTTP status');passed++;return r;}
status(await call('/jobs'),401);
status(await call('/login',{password:auth.password},{csrf:false}),403);
status(await call('/worker/claim',{methods:[]}),401);
const login=status(await call('/login',{password:auth.password}),200);
cookie=login.headers.getSetCookie()[0].split(';')[0];
assert.match(login.headers.getSetCookie()[0],/httponly/i);assert.match(login.headers.getSetCookie()[0],/samesite=strict/i);passed+=2;
const input={requestId:randomUUID(),method:'structure-scanner',ticker:'000032',date:'2026-09-18'};
status(await call('/jobs',input,{owner:true}),409);
status(await call('/worker/claim',{methods:['structure-scanner'],capacityAvailable:true},{worker:true}),204);
const created=status(await call('/jobs',input,{owner:true}),200);
for(const r of await Promise.all(Array.from({length:4},()=>call('/jobs',input,{owner:true})))){status(r,200);assert.equal(r.data.id,created.data.id);passed++;}
status(await call('/jobs',{...input,ticker:'600519'},{owner:true}),409);
status(await call('/jobs/'+created.data.id+'/report',undefined,{owner:true}),404);
const claim=status(await call('/worker/claim',{methods:['structure-scanner'],capacityAvailable:true},{worker:true}),200).data;
status(await call('/worker/claim',{methods:['structure-scanner'],capacityAvailable:true},{worker:true}),204);
status(await call('/worker/'+claim.id+'/heartbeat',{leaseToken:randomUUID()},{worker:true}),409);
status(await call('/worker/'+claim.id+'/heartbeat',{leaseToken:claim.leaseToken},{worker:true}),204);
status(await call('/worker/'+claim.id+'/complete',{leaseToken:randomUUID(),report:'wrong',error:null},{worker:true}),409);
status(await call('/worker/'+claim.id+'/complete',{leaseToken:claim.leaseToken,report:'x'.repeat(512*1024+1),error:null},{worker:true}),400);
const report='# 测试报告\n\n仅用于任务链路验证，不含真实分析结论。';
status(await call('/worker/'+claim.id+'/complete',{leaseToken:claim.leaseToken,report,error:null},{worker:true}),204);
const downloaded=status(await call('/jobs/'+claim.id+'/report',undefined,{owner:true}),200);assert.equal(downloaded.data.report,report);passed++;
status(await call('/worker/'+claim.id+'/complete',{leaseToken:claim.leaseToken,report,error:null},{worker:true}),409);
const concurrent=await Promise.all(Array.from({length:5},()=>call('/jobs',{...input,requestId:randomUUID()},{owner:true})));
assert.equal(concurrent.filter(r=>r.status===200).length,3);assert.equal(concurrent.filter(r=>r.status===409&&r.data.error==='queue_full').length,2);passed+=2;
for(const r of concurrent.filter(r=>r.status===200))status(await call('/jobs/'+r.data.id+'/cancel',{}, {owner:true}),204);
status(await call('/logout',{}, {owner:true}),204);
console.log(JSON.stringify({passed,postgres:'real',concurrency:'single',idempotency:'verified',leaseAuthorization:'verified',report:'verified'}));
