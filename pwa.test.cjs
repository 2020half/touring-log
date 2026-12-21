"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),os=require("node:os"),cp=require("node:child_process");
const read=file=>fs.readFileSync(path.join(__dirname,file),"utf8"),worker=read("sw.js"),html=read("index.html"),manifest=JSON.parse(read("manifest.webmanifest"));
const scope="https://2020half.github.io/touring-log/";
assert.equal(new URL(manifest.start_url,scope).href,scope);assert.equal(new URL(manifest.scope,scope).href,scope);assert.equal(manifest.display,"standalone");assert.match(html,/rel="manifest" href="manifest.webmanifest"/);
for(const icon of [...manifest.icons,{src:"assets/icons/icon-180.png",sizes:"180x180"}]){
 const b=fs.readFileSync(path.join(__dirname,icon.src)),size=Number(icon.sizes.split("x")[0]);assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);
}
const handlers={},stored=new Map(),cachePrefix="touring-log-pwa:"+scope+":",other=cachePrefix+"old",unrelated="another-app";stored.set(other,new Map());stored.set(unrelated,new Map());
let online=true,claimed=false,skipped=false,price="fuel yesterday";
class FakeRequest{constructor(url,options={}){this.url=String(url);this.method=options.method||"GET";this.mode=options.mode||"cors"}}
class FakeResponse{constructor(body,options={}){this.body=body;this.status=options.status||200;this.ok=this.status>=200&&this.status<300}clone(){return new FakeResponse(this.body,{status:this.status})}}
async function fetchMock(request){if(!online)throw Error("offline");const url=new URL(request.url);return new FakeResponse(url.pathname.endsWith("fuel-data.js")?price:"online:"+url.pathname)}
const caches={async open(name){if(!stored.has(name))stored.set(name,new Map());const m=stored.get(name);return {async addAll(requests){for(const r of requests){const p=new URL(r.url).pathname.replace("/touring-log/","");assert.ok(fs.existsSync(path.join(__dirname,p)),"missing offline file: "+p);m.set(r.url,await fetchMock(r))}},async match(k){return m.get(k)},async put(k,r){m.set(k,r)}}},async keys(){return [...stored.keys()]},async delete(k){return stored.delete(k)}};
const self={registration:{scope},addEventListener:(n,fn)=>handlers[n]=fn,skipWaiting:async()=>{skipped=true},clients:{claim:async()=>{claimed=true}}};
vm.runInNewContext(worker,{self,caches,fetch:fetchMock,URL,Request:FakeRequest,Response:FakeResponse});
const life=async name=>{let p;handlers[name]({waitUntil:x=>p=x});await p};
const request=(url,opts)=>{let p;handlers.fetch({request:new FakeRequest(url,opts),respondWith:x=>p=x});return p};
(async()=>{
 await life("install");assert.ok(skipped);await life("activate");assert.ok(claimed);assert.ok(!stored.has(other));assert.ok(stored.has(unrelated));
 const current=stored.get(cachePrefix+"dev");assert.ok(current.has(scope+"assets/NEXONLv1Gothic-Bold.otf"));assert.ok(current.has(scope+"assets/brand-assets.js"));
 for(const [,src] of html.matchAll(/<script\s+[^>]*src="([^"]+)"/g))if(!src.startsWith("http"))assert.ok(current.has(new URL(src.split("?")[0],scope).href),"not precached: "+src);
 online=false;assert.equal((await request(scope,{mode:"navigate"})).status,200);assert.equal((await request(scope+"app.js?v=123")).status,200);assert.equal((await request(scope+"fuel-data.js")).body,"fuel yesterday");
 assert.equal((await request(scope+"fuel-data.js?refresh=123")).status,503,"manual refresh must not pretend cached data is fresh");
 online=true;price="fuel today";assert.equal((await request(scope+"fuel-data.js?refresh=123")).body,"fuel today");online=false;assert.equal((await request(scope+"fuel-data.js")).body,"fuel today");
 assert.equal(request("https://cdn.example.com/ocr.js"),undefined);assert.equal(request("https://2020half.github.io/other/index.html"),undefined);assert.equal(request(scope+"index.html",{method:"POST"}),undefined);
 // Stamp changes when app contents change, but not when a scheduled fuel file changes.
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"touring-pwa-test-"));
 try{const stamp=()=>{fs.writeFileSync(path.join(tmp,"sw.js"),worker);cp.execFileSync(process.execPath,[path.join(__dirname,"pwa-stamp.cjs"),tmp]);return fs.readFileSync(path.join(tmp,"sw.js"),"utf8")};fs.writeFileSync(path.join(tmp,"index.html"),"first");fs.writeFileSync(path.join(tmp,"fuel-data.js"),"price1");const first=stamp();assert.notEqual(first,worker);fs.writeFileSync(path.join(tmp,"fuel-data.js"),"price2");assert.equal(stamp(),first);fs.writeFileSync(path.join(tmp,"index.html"),"updated");assert.notEqual(stamp(),first)}finally{for(const name of fs.readdirSync(tmp))fs.unlinkSync(path.join(tmp,name));fs.rmdirSync(tmp)}
 // Manual refresh reads a fresh snapshot and never applies it to user input.
 const app=read("app.js"),fn=app.slice(app.indexOf("async function reloadFuelData("),app.indexOf('$("refreshFuel").hidden'));
 const FuelStatus=require("./fuel-status.js"),today=new Date(Date.now()+9*3600000).toISOString().slice(0,10).replace(/-/g,""),old=new Date(Date.now()-86400000+9*3600000).toISOString().slice(0,10).replace(/-/g,""),currentData={date:old,gasoline:1700,diesel:1600,lpg:1000};
 let message="",urlFetched="",next={date:today,gasoline:1710,diesel:1610,lpg:1010};const state={fuelType:"gasoline",gasPrice:"1234"};
 const sandbox={FuelStatus,URL,location:{protocol:"https:",href:scope},window:{OPINET_DATA:currentData},s:state,updatePriceLabel(){},toast:x=>message=x,fetch:async u=>{urlFetched=u.href;return {ok:true,text:async()=>`window.OPINET_DATA = ${JSON.stringify(next)};`}}};
 vm.runInNewContext(fn,sandbox);await sandbox.reloadFuelData(true);assert.match(urlFetched,/refresh=/);assert.equal(sandbox.window.OPINET_DATA.date,today);assert.match(message,/오늘 날짜/);assert.equal(state.gasPrice,"1234");next=currentData;await sandbox.reloadFuelData(true);assert.equal(sandbox.window.OPINET_DATA.date,today);assert.equal(state.gasPrice,"1234");
 console.log("PASS: PWA manifest/icons, offline scope, cached assets, live fuel refresh, deployment version, manual refresh preserves inputs");
})().catch(e=>{console.error(e);process.exitCode=1});
