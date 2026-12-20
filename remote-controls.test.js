const assert=require("assert").strict,vm=require("vm"),fs=require("fs"),path=require("path");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8"),nodes={};let width=1920,headerBottom=94,height=900,clicks=0;
for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){nodes[id]={hidden:false,disabled:false,value:"100",textContent:id,title:"",style:{},classList:{toggle(k,v){this[k]=v}},getAttribute(){return null},setAttribute(k,v){this[k]=v},addEventListener(k,v){this[k]=v},dispatchEvent(e){if(this[e.type])this[e.type]()},click(){if(this.onclick)this.onclick()},getBoundingClientRect(){const margin=Math.max(0,(width-1312)/2);return {left:margin,right:width-margin}}}}
nodes.homePage.hidden=true;nodes.annualPage.hidden=true;nodes.annualResetAll.hidden=true;nodes.saveRecord.onclick=()=>clicks++;
const events={},header={getBoundingClientRect:()=>({bottom:headerBottom})},document={getElementById:id=>nodes[id],querySelector:()=>header,documentElement:{get clientWidth(){return width},dataset:{theme:"light"}}};
const ctx={document,get innerHeight(){return height},addEventListener:(event,fn)=>events[event]=fn,MutationObserver:class{observe(){}},requestAnimationFrame:cb=>cb(),Event:class{constructor(type){this.type=type}}};ctx.window=ctx;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"remote-controls.js"),"utf8"),ctx);
assert.equal(nodes.remoteLeft.hidden,true,"header is visible at top");headerBottom=-1;events.scroll();assert.equal(nodes.remoteLeft.hidden,false);assert.equal(nodes.remoteRight.hidden,false);assert.equal(nodes.remoteLeft.style.width,"148px");nodes.remoteSave.onclick();assert.equal(clicks,1);
width=1440;events.resize();assert.equal(nodes.remoteLeft.hidden,false);assert.equal(nodes.remoteLeft.style.width,"52px");assert.equal(nodes.remoteLeft.classList["remote-compact"],true);
width=390;events.resize();assert.equal(nodes.remoteLeft.hidden,true);assert.equal(nodes.remoteRight.hidden,true);assert.equal(nodes.saveRecord.hidden,false);
width=1920;nodes.annualPage.hidden=false;nodes.annualResetAll.hidden=false;events.hashchange();assert.equal(nodes.remoteResetAll.hidden,false);assert.equal(nodes.remotePeriodLabel.textContent,"월간");nodes.remoteFont.value="120";nodes.remoteFont.onchange();assert.equal(nodes.siteFontSize.value,"120");
height=300;events.resize();assert.equal(nodes.remoteRight.hidden,true);
height=900;nodes.homePage.hidden=false;nodes.annualPage.hidden=true;events.hashchange();assert.equal(nodes.remoteLeft.hidden,true);assert.equal(nodes.remoteRight.hidden,true);
console.log("PASS: floating controls follow scroll, resize to available margins, hide on mobile, proxy original controls and sync annual reset/font size");
