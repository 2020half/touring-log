"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),os=require("node:os"),cp=require("node:child_process");
const read=file=>fs.readFileSync(path.join(__dirname,file),"utf8"),worker=read("sw.js"),html=read("index.html"),manifest=JSON.parse(read("manifest.webmanifest"));
const scope="https://2020half.github.io/touring-log/";
assert.equal(new URL(manifest.start_url,scope).href,scope);assert.equal(new URL(manifest.scope,scope).href,scope);assert.equal(manifest.display,"standalone");assert.match(html,/rel="manifest" href="manifest.webmanifest"/);
for(const icon of [...manifest.icons,{src:"assets/icons/icon-180.png",sizes:"180x180"}]){
 const b=fs.readFileSync(path.join(__dirname,icon.src)),size=Number(icon.sizes.split("x")[0]);assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);
}
const handlers={},stored=new Map(),cachePrefix="touring-log-pwa:"+scope+":",other=cachePrefix+"old",unrelated="another-app";stored.set(other,new Map());stored.set(unrelated,new Map());
let online=true,claimed=false,skipped=false;
class FakeRequest{constructor(url,options={}){this.url=String(url);this.method=options.method||"GET";this.mode=options.mode||"cors"}}
class FakeResponse{constructor(body,options={}){this.body=body;this.status=options.status||200;this.ok=this.status>=200&&this.status<300}clone(){return new FakeResponse(this.body,{status:this.status})}}
async function fetchMock(request){if(!online)throw Error("offline");const url=new URL(request.url);return new FakeResponse("online:"+url.pathname)}
const caches={async open(name){if(!stored.has(name))stored.set(name,new Map());const m=stored.get(name);return {async addAll(requests){for(const r of requests){const p=new URL(r.url).pathname.replace("/touring-log/","");assert.ok(fs.existsSync(path.join(__dirname,p)),"missing offline file: "+p);m.set(r.url,await fetchMock(r))}},async match(k){return m.get(k)},async put(k,r){m.set(k,r)}}},async keys(){return [...stored.keys()]},async delete(k){return stored.delete(k)}};
const self={registration:{scope},addEventListener:(n,fn)=>handlers[n]=fn,skipWaiting:async()=>{skipped=true},clients:{claim:async()=>{claimed=true}}};
vm.runInNewContext(worker,{self,caches,fetch:fetchMock,URL,Request:FakeRequest,Response:FakeResponse});
const life=async name=>{let p;handlers[name]({waitUntil:x=>p=x});await p};
const request=(url,opts)=>{let p;handlers.fetch({request:new FakeRequest(url,opts),respondWith:x=>p=x});return p};
(async()=>{
 await life("install");assert.ok(skipped);await life("activate");assert.ok(claimed);assert.ok(!stored.has(other));assert.ok(stored.has(unrelated));
 const current=stored.get(cachePrefix+"dev");assert.ok(current.has(scope+"assets/NEXONLv1Gothic-Bold.otf"));assert.ok(current.has(scope+"assets/brand-assets.js"));
 for(const [,src] of html.matchAll(/<script\s+[^>]*src="([^"]+)"/g))if(!src.startsWith("http"))assert.ok(current.has(new URL(src.split("?")[0],scope).href),"not precached: "+src);
 online=false;assert.equal((await request(scope,{mode:"navigate"})).status,200);assert.equal((await request(scope+"app.js?v=123")).status,200);
 assert.ok(!current.has(scope+"fuel-data.js"));assert.ok(!current.has(scope+"fuel-status.js"));assert.equal(request(scope+"fuel-data.js"),undefined);
 online=true;assert.equal((await request(scope+"app.js?v=update")).body,"online:/touring-log/app.js");
 assert.equal(request("https://www.opinet.co.kr/user/main/mainView.do"),undefined,"official external page must not be intercepted");
 assert.equal(request("https://cdn.example.com/ocr.js"),undefined);assert.equal(request("https://2020half.github.io/other/index.html"),undefined);assert.equal(request(scope+"index.html",{method:"POST"}),undefined);
 // Stamp changes when app contents change, but not when a scheduled fuel file changes.
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"touring-pwa-test-"));
 try{const stamp=()=>{fs.writeFileSync(path.join(tmp,"sw.js"),worker);cp.execFileSync(process.execPath,[path.join(__dirname,"pwa-stamp.cjs"),tmp]);return fs.readFileSync(path.join(tmp,"sw.js"),"utf8")};fs.writeFileSync(path.join(tmp,"index.html"),"first");fs.writeFileSync(path.join(tmp,"fuel-data.js"),"price1");const first=stamp();assert.notEqual(first,worker);fs.writeFileSync(path.join(tmp,"fuel-data.js"),"price2");assert.equal(stamp(),first);fs.writeFileSync(path.join(tmp,"index.html"),"updated");assert.notEqual(stamp(),first)}finally{for(const name of fs.readdirSync(tmp))fs.unlinkSync(path.join(tmp,name));fs.rmdirSync(tmp)}
 // Both report pages link directly to Opinet, regardless of the chosen vehicle mode.
 const app=read("app.js"),monthly=html.slice(html.indexOf('<main id="monthlyPage"'),html.indexOf('<main id="annualPage"')),annual=html.slice(html.indexOf('<main id="annualPage"'),html.indexOf('<footer'));
 for(const page of [monthly,annual])assert.equal((page.match(/href="https:\/\/www\.opinet\.co\.kr\/user\/main\/mainView\.do" target="_blank" rel="noopener noreferrer">전국 평균 유가 확인하기<\/a>/g)||[]).length,1);
 for(const token of ["avgFuel","priceUpdated","refreshFuel","applyFuel","fuel-data.js","fuel-status.js","OPINET_DATA","reloadFuelData"])assert.ok(!html.includes(token)&&!app.includes(token),"retired price widget: "+token);
 assert.match(html,/id="fuelType"/);assert.match(html,/id="gasPrice"/);assert.match(app,/s\[fuelKey\(\)\]=\$\("gasPrice"\)\.value/);
 const workflow=read(".github/workflows/update-fuel.yml");assert.ok(!workflow.includes("schedule:")&&!workflow.includes("OPINET_API_KEY")&&!workflow.includes("refresh-prices.cjs"));
 assert.ok(!html.includes("chatgpt-credit"),"footer credit removed");
 // Changelog is newest first, starts at 0.0, and opens/closes from the footer.
 const releases=require("./changelog.js");assert.equal(releases.at(-1).version,"0.0");assert.equal(new Set(releases.map(r=>r.version)).size,releases.length);assert.ok(releases.every((r,i)=>r.version===`0.${releases.length-1-i}`&&r.changes.length&&r.changes.length<=3));
 assert.ok(html.indexOf('id="updateLogButton"')<html.indexOf('class="button ghost feedback-link"'));assert.match(html,/<dialog id="updateLogDialog"/);assert.ok(current.has(scope+"changelog.js"));
 class Element{constructor(){this.children=[];this.events={};this.open=false;this.scrollTop=99}append(...children){this.children.push(...children)}addEventListener(name,fn){this.events[name]=fn}showModal(){this.open=true}close(){this.open=false}focus(){this.focused=true}}
 const logNodes=Object.fromEntries(["updateLogButton","updateLogDialog","updateLogList","updateLogClose","updateLogVersion"].map(id=>[id,new Element()]));
 vm.runInNewContext(read("changelog.js"),{document:{getElementById:id=>logNodes[id],createElement:()=>new Element(),createTextNode:text=>text}});
 assert.equal(logNodes.updateLogList.children.length,releases.length);assert.equal(logNodes.updateLogVersion.textContent,"현재 버전 v"+releases[0].version);logNodes.updateLogButton.events.click();assert.equal(logNodes.updateLogDialog.open,true);assert.equal(logNodes.updateLogDialog.scrollTop,0);logNodes.updateLogClose.events.click();assert.equal(logNodes.updateLogDialog.open,false);assert.ok(logNodes.updateLogButton.focused);
 console.log("PASS: PWA manifest/icons, offline scope, deployment version, Opinet links and changelog dialog");
})().catch(e=>{console.error(e);process.exitCode=1});
