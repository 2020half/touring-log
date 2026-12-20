"use strict";
const assert=require("node:assert/strict");
const {officialRefresh,kst}=require("./refresh-prices.cjs");
const ui=require("./fuel-status.js");
const now=new Date(),date=kst(),older=new Date(Date.now()-86400000+9*3600000).toISOString().slice(0,10).replace(/-/g,"");
const previous={date,gasoline:1800,diesel:1700,lpg:1100,lpgDate:date,lastSuccessAt:new Date(now-86400001).toISOString()};
const response=(d=date,lpg=1150)=>JSON.stringify({RESULT:{OIL:[{PRODCD:"B027",TRADE_DT:d,PRICE:1820},{PRODCD:"D047",TRADE_DT:d,PRICE:1720},...(lpg===null?[]:[{PRODCD:"K015",TRADE_DT:d,PRICE:lpg}])]}});
(async()=>{
 let calls=0,waits=[];
 const options={key:"example-private-key",previous,now:()=>now,wait:async ms=>waits.push(ms)};
 const failed=await officialRefresh({...options,get:async()=>{calls++;throw Error("network")}});
 assert.equal(calls,3);assert.deepEqual(waits,[2000,4000]);assert.equal(failed.ok,false);
 for(const field of ["date","gasoline","diesel","lpg","lastSuccessAt"])assert.equal(failed.data[field],previous[field]);
 assert.equal(failed.data.refreshStatus,"error");assert.equal(failed.data.lastAttemptAt,now.toISOString());
 for(const invalid of ["garbage",response(date,null),response(date,999999),response(older)]){
  const result=await officialRefresh({...options,get:async()=>invalid});assert.equal(result.ok,false);assert.equal(result.data.lpg,1100);
 }
 const missing=await officialRefresh({...options,key:"",get:async()=>assert.fail("missing key must not make a request")});assert.equal(missing.ok,false);
 assert.equal(missing.reason,"missing-secret");
 const timeout=await officialRefresh({...options,get:async()=>{throw Error("timeout")}});assert.equal(timeout.reason,"timeout");
 const privateError=await officialRefresh({...options,get:async()=>{throw Error(options.key)}});assert.equal(privateError.reason,"connection-error");assert.ok(!JSON.stringify(privateError).includes(options.key));
 calls=0;const success=await officialRefresh({...options,get:async()=>++calls===1?"invalid":response()});
 assert.equal(success.ok,true);assert.equal(calls,2);assert.equal(success.data.lpg,1150);assert.equal(success.data.lastSuccessAt,now.toISOString());assert.equal(success.data.refreshStatus,"ok");assert.ok(!JSON.stringify(success).includes(options.key));
 const status=ui.status(failed.data,"lpg",+now,true);assert.equal(status.available,true);assert.equal(status.stale,true);assert.equal(status.warnings.length>=2,true);
 assert.equal(ui.status(success.data,"lpg",+now,true).warnings.length,0);
 assert.equal(ui.nextRun(Date.parse("2026-12-21T00:17:00Z")),Date.parse("2026-12-21T06:17:00Z"));
 assert.deepEqual(ui.parse("window.OPINET_DATA = "+JSON.stringify(success.data)+";"),success.data);
 assert.equal(ui.parse("window.OPINET_DATA = {}; alert(1);"),null);
 assert.equal(ui.accept(previous,failed.data,+now),true);assert.equal(ui.accept(success.data,{...success.data,lastAttemptAt:previous.lastSuccessAt},+now),false);
 assert.equal(ui.accept(success.data,{...success.data,date:older},+now),false);
 assert.equal(ui.accept(success.data,{...success.data,lpg:0},+now),false);
 console.log("PASS: official API retries, validation, last-good cache, KST schedule and stale UI");
})().catch(e=>{console.error(e);process.exitCode=1});
