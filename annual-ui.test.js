const assert=require("assert").strict,vm=require("vm"),fs=require("fs"),path=require("path");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8"),html=read("index.html"),C=require("./annual-calculator"),MotorCalc=require("./calculator");
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,"duplicate HTML id");
const elements=new Map();
class Element{constructor(){this.children=[];this.value="";this.hidden=false;this.textContent="";this.style={};this.dataset={};this.disabled=false}set id(id){elements.set(id,this)}append(...e){this.children.push(...e)}replaceChildren(...e){this.children=e;this.textContent=""}setAttribute(k,v){this[k]=v}checkValidity(){return true}focus(){}}
for(const id of ids){const e=new Element();e.id=id}elements.get("annualPage").hidden=true;
const modeButtons=[new Element(),new Element()];modeButtons[0].dataset.annualMode="ev";modeButtons[1].dataset.annualMode="ice";
const document={getElementById:id=>elements.get(id),createElement:()=>new Element(),querySelectorAll:selector=>selector==="[data-annual-mode]"?modeButtons:[],fonts:{ready:Promise.resolve()}};
const handlers={},local={},location={hash:"",reload(){reloads++}};let renders=0,reloads=0,records=[{...MotorCalc.blank(),mode:"ev",month:"2026-01",vehicle:"아이오닉 6",fee:"60000",distance:"600",manual:{quantity:"100"}}];
const root={document,location,localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>local[k]=v,removeItem:k=>delete local[k]},AnnualCalc:C,MotorCalc,AnnualReport:{formats:{portrait:{sizes:[[2400,2880],[3000,3600],[4000,4800]]},landscape:{sizes:[[3840,2160],[4800,2700],[5760,3240]]}},format:v=>v==null?"—":String(v),unit:(v,u)=>v==null?"—":v+u,money:v=>v==null?"—":v+"원",render(){renders++}},TouringMonthly:{records:()=>records,current:()=>records[0]||MotorCalc.blank(),clearRecords(){records=[]},readyFont:async()=>true,logo:async()=>null},MANUFACTURERS:[],REPORT_PRESETS:{default:{name:"기본"}},REPORT_COLOR_GROUPS:[],reportPalette:()=>({bg:"#000000",panel:"#111111",accent:"#ffffff",totalBg:"#eeeeee"}),toast:()=>{},confirm:()=>true,scrollTo:()=>{},dispatchEvent:()=>{},Event:class{},addEventListener:(k,v)=>handlers[k]=v};root.window=root;
vm.runInNewContext(read("annual.js"),root);
const $=id=>elements.get(id);
assert.equal($("homePage").hidden,false);assert.equal($("monthlyPage").hidden,true);assert.equal($("annualPage").hidden,true);assert.equal($("saveRecord").hidden,true);assert.equal($("new").hidden,true);assert.equal($("periodSwitch").hidden,true);assert.equal(document.title,"투어링 로그 | 차량 유지비");assert.equal(renders,0);
assert.match(html,/class="brand" href="#home"/);assert.match(html,/class="home-choice home-monthly" href="#monthly"/);assert.match(html,/class="home-choice home-annual" href="#annual"/);
location.hash="#monthly";handlers.hashchange();assert.equal($("homePage").hidden,true);assert.equal($("monthlyPage").hidden,false);assert.equal($("saveRecord").hidden,false);assert.equal($("periodSwitch").hidden,false);
location.hash="#home";handlers.hashchange();assert.equal($("homePage").hidden,false);assert.equal($("monthlyPage").hidden,true);assert.equal($("new").hidden,true);
location.hash="#annual";handlers.hashchange();assert.equal($("homePage").hidden,true);
assert.equal($("annualPage").hidden,false);assert.equal($("monthlyPage").hidden,true);assert.equal($("annualTotalMetric").textContent,"60000원");assert.equal($("annualMonthCount").textContent,"1 / 12개월");assert(renders>0);
assert.equal(document.title,"투어링 로그 | 연간 차량 유지비");assert(C.keys.indexOf("rate")<C.keys.indexOf("quantity"));
const input=(k,value)=>{const el=$("annual-field-"+k);el.value=String(value);el.oninput()};
$("annualMonth").value="2";$("annualMonth").onchange();$("annualInputMode").value="manual";$("annualInputMode").onchange();input("gross",50000);input("rate",250);input("distance",400);input("points",10000);assert.equal($("annual-field-quantity").value,"200");assert.equal($("annual-field-eff").value,"2");assert.equal($("annual-field-total").value,"40000");input("gross",60000);assert.equal($("annual-field-quantity").value,"240");assert.equal($("annual-field-total").value,"50000");input("total",45000);input("gross",50000);assert.equal($("annual-field-total").value,"45000");$("annual-reset-total").onclick();assert.equal($("annual-field-total").value,"40000");$("annualApplyMonth").onclick();assert.equal($("annualTotalMetric").textContent,"100000원");assert.equal($("annualMonthCount").textContent,"2 / 12개월");
$("annualClearInput").onclick();for(const k of C.inputKeys)assert.equal($("annual-field-"+k).value,"");assert.equal($("annualTotalMetric").textContent,"100000원");
$("annualMonth").value="2";$("annualMonth").onchange();assert.equal($("annual-field-quantity").value,"200");input("gross",60000);assert.equal($("annual-field-total").value,"50000");$("annualClearInput").onclick();assert.equal($("annual-field-total").value,"");$("annualInputMode").value="photo";$("annualInputMode").onchange();$("annualClearInput").onclick();assert.equal($("annual-field-gross").value,"");assert.equal($("annualTotalMetric").textContent,"100000원");
console.log("PASS: live annual calculation, editable overrides, reset to auto, clear input in manual and photo modes without deleting applied record");
$("saveRecord").onclick();assert.equal(Object.keys(JSON.parse(local["motorlog-annual-v1"]).saved).length,1);
$("periodSwitch").onclick();assert.equal(location.hash,"monthly");location.hash="#monthly";handlers.hashchange();assert.equal($("monthlyPage").hidden,false);assert.equal(document.title,"투어링 로그 | 월간 차량 유지비");records.push({...records[0],month:"2026-03",fee:"50000"});
$("periodSwitch").onclick();assert.equal(location.hash,"annual");location.hash="#annual";handlers.hashchange();assert.equal($("annualTotalMetric").textContent,"150000원");assert.equal($("annualMonthCount").textContent,"3 / 12개월");
assert.equal($("annualResetAll").hidden,false);$("annualResetAll").onclick();assert.equal($("annualMonthCount").textContent,"0 / 12개월");assert.equal($("annualTotalMetric").textContent,"—");assert.equal(records.length,2,"monthly original records must remain");
const resetState=JSON.parse(local["motorlog-annual-v1"]);assert.equal(Object.values(resetState.drafts)[0].suppressedMonths.length,12);assert.equal(Object.keys(Object.values(resetState.drafts)[0].overrides).length,0);
$("periodSwitch").onclick();location.hash="#monthly";handlers.hashchange();assert.equal($("annualResetAll").hidden,true);$("periodSwitch").onclick();location.hash="#annual";handlers.hashchange();assert.equal($("annualMonthCount").textContent,"0 / 12개월");
$("annualRefresh").onclick();assert.equal($("annualMonthCount").textContent,"2 / 12개월");assert.equal($("annualTotalMetric").textContent,"110000원");
modeButtons[1].onclick();$("annualMonth").value="4";$("annualMonth").onchange();$("annualInputMode").value="manual";$("annualInputMode").onchange();input("gross",128000);input("rate",1600);input("distance",960);assert.equal($("annual-field-quantity").value,"80");assert.equal($("annual-field-eff").value,"12");input("toll",20000);assert.equal($("annual-field-total").value,"148000");$("annualApplyMonth").onclick();assert.equal($("annualTotalMetric").textContent,"148000원");$("annualClearInput").onclick();assert.equal($("annual-field-total").value,"");assert.equal($("annualTotalMetric").textContent,"148000원");modeButtons[0].onclick();assert.equal($("annualTotalMetric").textContent,"110000원");
console.log("PASS: ICE/HEV live refueling calculations and separate EV/ICE records");
console.log("PASS: complete annual reset keeps original monthly records, stays empty after switching, and supports restoration");
console.log("PASS: annual screen routing, automatic import from monthly saves, manual month override, annual save and refresh on switching back");
location.hash="#home";handlers.hashchange();assert.equal($("homePage").hidden,false);assert.equal($("annualPage").hidden,true);assert.equal($("annualResetAll").hidden,true);assert.equal($("saveRecord").hidden,true);
location.hash="#annual";handlers.hashchange();assert.equal($("homePage").hidden,true);assert.equal($("annualTotalMetric").textContent,"110000원");assert.equal($("saveRecord").hidden,false);
console.log("PASS: home entry, logo and choice routes; returning to annual preserves records");
assert.equal((html.match(/한국석유공사 오피넷으로 연결됩니다/g)||[]).length,2);
assert(!html.includes('id="fixedFields"')&&!html.includes('id="annualFixedFields"'));
$("annualMonth").value="5";$("annualMonth").onchange();$("annualInputMode").value="manual";$("annualInputMode").onchange();input("gross",60000);
assert.equal($("annual-label-extraTotal").hidden,true);assert.equal($("annual-label-fixedTotal").hidden,true);assert.equal($("annual-label-total").hidden,false);
// The first add reveals both subtotals, deleting that last item hides them again.
$("annualAddExpense").onclick();assert.equal($("annual-label-extraTotal").hidden,false);assert.equal($("annual-label-fixedTotal").hidden,false);
$("annualExtras").children[0].children[2].onclick();assert.equal($("annual-label-extraTotal").hidden,true);assert.equal($("annual-label-fixedTotal").hidden,true);
$("annualAddExpense").onclick();let item=$("annualExtras").children[0];assert.equal(item.children[0].value,"기타 유지비");item.children[0].value="엔진오일 교체";item.children[0].oninput();item.children[1].value="30000";item.children[1].oninput();
$("annualAddExpense").onclick();item=$("annualExtras").children[1];item.children[0].value="보험료 갱신";item.children[0].oninput();item.children[1].value="90000";item.children[1].oninput();item.children[3].children[0].checked=true;item.children[3].children[0].onchange();
assert.equal($("annual-field-extraTotal").value,"30000");assert.equal($("annual-field-total").value,"90000");assert.equal($("annual-field-fixedTotal").value,"90000");
$("annualApplyMonth").onclick();$("annualMonth").value="5";$("annualMonth").onchange();assert.equal($("annualExtras").children[0].children[0].value,"엔진오일 교체");assert.equal($("annualExtras").children[1].children[3].children[0].checked,true);assert.equal($("annual-label-extraTotal").hidden,false);
$("annualExtras").children[0].children[2].onclick();assert.equal($("annual-field-total").value,"60000");$("annualClearInput").onclick();assert.equal($("annualExtras").children.length,0);assert.equal($("annual-label-extraTotal").hidden,true);assert.equal($("annual-label-fixedTotal").hidden,true);$("annualRestoreMonth").onclick();assert.equal($("annualTotalMetric").textContent,"110000원");
console.log("PASS: annual named expense editing, deletion, automatic subtotals, category persistence and reset");
const drawCalls=[],ctx={setTransform(){},fillRect(){},beginPath(){},roundRect(){},fill(){},save(){},restore(){},fillText(t,x,y,max){drawCalls.push({t,x,y,max})}};
const drawRoot={document,console,TouringMonthly:{drawLogo(){}}};drawRoot.window=drawRoot;
vm.runInNewContext(read("appearance.js")+"\n"+read("annual-report.js"),drawRoot);
for(const layout of ["portrait","landscape"]){const canvas={width:0,height:0,getContext:()=>ctx},row=C.fromMonthly(records[0],MotorCalc.calculate),rs=Array(12).fill(row),total=C.aggregate(rs);drawCalls.length=0;drawRoot.AnnualReport.render(canvas,{year:2026,mode:"ev",vehicle:"아이오닉 6",layout,scale:1,design:"flat",colors:{preset:"default",colors:{}}},rs,total,null,true);assert.equal(canvas.width,layout==="landscape"?4800:3000);assert.equal(canvas.height,layout==="landscape"?2700:3600);assert(drawCalls.some(x=>x.t==="12월"));assert(drawCalls.some(x=>x.t==="연 유지비 총합"));assert(drawCalls.every(x=>x.x>=0&&x.y>=0&&x.x<=(layout==="landscape"?2400:1500)&&x.y<=(layout==="landscape"?1350:1800)));}
console.log("PASS: both annual report formats and requested high-resolution canvas sizes; all 12 months drawn within bounds");
for(const layout of ["portrait","landscape"]){
 const canvas={width:0,height:0,getContext:()=>ctx},expenses=Array.from({length:24},(_,i)=>({name:"사용자 항목 "+i,amount:10000+i,separate:i%2===0})),row=C.deriveInput({gross:100000,expenses},31).row,total=C.aggregate([row]),cfg={year:2026,mode:"ev",vehicle:"테스트 차량",layout,scale:1,design:"flat",colors:{preset:"default",colors:{}}};drawCalls.length=0;
 drawRoot.AnnualReport.render(canvas,cfg,[row,...Array(11).fill(null)],total,null,true);
 for(const e of expenses)assert(drawCalls.some(x=>x.t===e.name),"named annual item missing: "+e.name);
 const d=drawRoot.AnnualReport.dimensions(cfg,total);assert.equal(canvas.height,d.height);assert(canvas.height>(layout==="landscape"?2700:3600));assert(drawCalls.every(x=>x.y<=d.logicalHeight));
}
console.log("PASS: annual report renders each named expense, expands image height for long lists");
// Both pages read the shared manufacturer catalog and the offline embedded asset bundle.
const brandRoot={window:{}};
vm.runInNewContext(read("appearance.js")+"\nwindow.manufacturers=MANUFACTURERS;",brandRoot);
vm.runInNewContext(read("assets/brand-assets.js"),brandRoot);
const brandList=brandRoot.window.manufacturers,brandAssets=brandRoot.window.TOURING_LOGOS;
assert.equal(brandList.length,24);assert.equal(Object.keys(brandAssets).length,24);
assert.equal(new Set(brandList.map(b=>b[0])).size,24);
for(const [id] of brandList)assert.ok(brandAssets[id]?.startsWith("data:image/"),"missing embedded logo: "+id);
const newBrands=[["rollsroyce","롤스로이스","rolls-royce.webp"],["maserati","마세라티","maserati.png"],["lamborghini","람보르기니","lamborghini.svg"],["ferrari","페라리","ferrari.svg"],["bentley","벤틀리","bentley.png"]];
for(const [id,title,file] of newBrands){
 assert.ok(brandList.some(b=>b[0]===id&&b[1]===title));
 const source=fs.readFileSync(path.join(__dirname,"assets","logos",file));
 assert.deepEqual(Buffer.from(brandAssets[id].split(",")[1],"base64"),source);
}
const maserati=fs.readFileSync(path.join(__dirname,"assets/logos/maserati.png"));
assert.equal(maserati.readUInt32BE(16),1280);assert.equal(maserati.readUInt32BE(20),134,"wordmark crop must exclude upper trident");
const ferrari=read("assets/logos/ferrari.svg");assert.match(ferrari,/fill="#000000"/);assert.ok(!ferrari.includes("#FF2800"));
console.log("PASS: 24 shared manufacturer choices and embedded logo assets; cropped Maserati wordmark and monochrome Ferrari");
const appSource=read("app.js"),fontSource=appSource.slice(appSource.indexOf("async function readyReportFont()"),appSource.indexOf('$("imageFormat").value='));
assert.match(html,/id="annualResetAll" hidden>연간 기록 초기화<\/button>/);
assert.match(html,/id="remoteResetAll" hidden>.*?<span>연간 기록 초기화<\/span>/);
assert.match(html,/<footer class="site-footer"><button[^>]*id="completeReset">완전 초기화<\/button><details><summary>글꼴 라이선스 원문/);
// Verify the real monthly reset helper writes only empty records and drafts,
// preserves non-record settings and also clears in-memory state.
const resetSource=appSource.slice(appSource.indexOf("function clearMonthlyRecords()"),appSource.indexOf("window.TouringMonthly="));
const monthlyState={drafts:{ev:records[0],ice:{...records[0],mode:"ice"}},records:{ev:records[0],ice:{...records[0],mode:"ice"}},mode:"ice",siteTheme:"light",siteFontSize:"120",logoUploads:{test:"logo"},imageFormat:"jpeg"};
const initialMonthly=JSON.stringify(monthlyState);
let clearedPhoto=0;
root.TouringMonthly.clearRecords=()=>{
 const mock={DB:"motorlog-v1",storage:JSON.parse(local["motorlog-v1"]),mode:"ice",s:records[0],blank:MotorCalc.blank,localStorage:root.localStorage,clearPhoto:()=>clearedPhoto++};
 vm.runInNewContext(resetSource+"\nclearMonthlyRecords()",mock);
 assert.deepEqual(Object.keys(mock.storage.records),[]);assert.deepEqual(Object.keys(mock.storage.drafts),[]);assert.equal(mock.mode,"ev");assert.equal(mock.s.vehicle,"");
 records=[];
};
local["motorlog-v1"]=initialMonthly;const annualBefore=local["motorlog-annual-v1"];let confirmations=[];
root.confirm=message=>{confirmations.push(message);return false};$("completeReset").onclick();
assert.equal(confirmations.length,1);assert.equal(local["motorlog-v1"],initialMonthly);assert.equal(local["motorlog-annual-v1"],annualBefore);assert.equal(reloads,0);
confirmations=[];root.confirm=message=>{confirmations.push(message);return confirmations.length===1};$("completeReset").onclick();
assert.equal(confirmations.length,2);assert.equal(local["motorlog-v1"],initialMonthly);assert.equal(local["motorlog-annual-v1"],annualBefore);assert.equal(reloads,0);
confirmations=[];root.confirm=message=>{confirmations.push(message);return true};$("completeReset").onclick();
assert.equal(confirmations.length,2);assert.equal(clearedPhoto,1);assert.equal(records.length,0);assert.equal(local["motorlog-annual-v1"],undefined);
const monthlyAfter=JSON.parse(local["motorlog-v1"]);assert.deepEqual(monthlyAfter.records,{});assert.deepEqual(monthlyAfter.drafts,{});assert.equal(monthlyAfter.siteTheme,"light");assert.equal(monthlyAfter.siteFontSize,"120");assert.deepEqual(monthlyAfter.logoUploads,{test:"logo"});assert.equal(monthlyAfter.imageFormat,"jpeg");
assert(local["motorlog-reset-v1"]);assert.equal(location.hash,"#home");assert.equal($("homePage").hidden,false);assert.equal($("annualPage").hidden,true);assert.equal(reloads,1);
handlers.storage({key:"motorlog-reset-v1",newValue:local["motorlog-reset-v1"]});assert.equal(reloads,2);
console.log("PASS: complete reset cancels safely at either confirmation, clears both record stores and drafts, preserves preferences, returns home, and refreshes other tabs");
(async()=>{
 let requested;
 const load=async font=>{requested=font;return [{status:"loaded"}]};
 const check=fn=>vm.runInNewContext(fontSource+"\nreadyReportFont()",{document:{fonts:{load:fn}}});
 assert.equal(await check(load),true);assert.equal(requested,"700 28px Nexon");
 assert.equal(await check(async()=>[]),false);assert.equal(await check(async()=>{throw Error("font unavailable")}),false);
 assert.ok(fs.existsSync(path.join(__dirname,"assets","NEXONLv1Gothic-Bold.otf")));assert.ok(fs.existsSync(path.join(__dirname,"assets","NEXON-LICENSE.txt")));assert.ok(fs.existsSync(path.join(__dirname,"assets","brand-assets.js")));
 console.log("PASS: explicit Nexon font load and required published assets");
})().catch(e=>{console.error(e);process.exitCode=1});
