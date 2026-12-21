(function(root){
"use strict";
const fields=[
 ["total",/(?:이번달|월간|\d{1,2}월)?유지비총합/,"원"], ["distance",/(?:월|이번달|\d{1,2}월)주행거리/,"km"], ["odo",/누적주행거리|총누적주행거리|총주행거리/,"km"],
 ["eff",/평균(?:전비|연비)/,"km/(?:kWh|L)"], ["gross",/(?:총)?(?:충전비|주유비)(?:[·:：]?차감전)?|차감전(?:충전비|주유비)/,"원"],
 ["quantity",/총(?:충전량|주유량)/,"(?:kWh|L)"], ["rate",/평균(?:충전|주유)?단가/,"원/(?:kWh|L)"],
 ["paid",/(?:충전|주유)실결제|실결제액|실결제/,"원"],["toll",/통행료|하이패스/,"원"], ["points",/포인트[·ㆍ]?할인|포인트/,"원"],
 ["extraTotal",/기타유지비(?:합계|총합)?/,"원"], ["installment",/할부금/,"원"],["insurance",/보험료/,"원"],["carTax",/자동차세/,"원"],["fine",/과태료/,"원"],
 ["fixedTotal",/추가비용합계/,"원"],["grandTotal",/유지비포함차량총비용|차량총비용/,"원"]
];
const compact=s=>String(s||"").replace(/[\s\u200b]/g,"").replace(/，/g,",").replace(/．/g,".");
function parse(text,filename="",geometry=[]){
 const lines=String(text||"").split(/\r?\n/).map(compact).filter(Boolean),row={};
 const num="([0-9]+(?:,[0-9]{3})*(?:\\.[0-9]+)?)";
 for(const [key,label,unit] of fields){
  const valueRx=new RegExp("^[·:：=−–-]*"+num+unit+"(?![a-zA-Z/])","i");
  for(let i=0;i<lines.length;i++){
   const line=lines[i],m=label.exec(line);if(!m)continue;
   const tail=line.slice(m.index+m[0].length);
   let v=valueRx.exec(tail);
   // A value on its own next line is accepted, but never borrow a number from another label.
   if(!v&&!tail.replace(/[·:：]/g,"")&&i+1<lines.length)v=valueRx.exec(lines[i+1]);
   if(v){row[key]=Number(v[1].replace(/,/g,""));break}
  }
  if(row[key]===undefined&&geometry.length){
   for(const l of geometry.filter(l=>l.bbox&&label.test(compact(l.text)))){
    const a=l.bbox,h=Math.max(1,a.y1-a.y0),cy=(a.y1+a.y0)/2;
    const candidates=geometry.filter(g=>g!==l&&g.bbox&&valueRx.test(compact(g.text))).map(g=>{const b=g.bbox,center=(b.y0+b.y1)/2,dy=Math.abs(center-cy),below=b.y0>=a.y0&&b.y0-a.y1<h*5&&b.x0>=a.x0-h*2&&b.x0<=a.x1+h*2,right=b.x0>=a.x1-h&&dy<h*1.4;return {g,score:right?dy*4+Math.max(0,b.x0-a.x1)*.1:below?Math.abs(b.y0-a.y1)*2+Math.abs(b.x0-a.x0):Infinity}}).filter(g=>Number.isFinite(g.score)).sort((a,b)=>a.score-b.score);
    if(candidates.length){const v=valueRx.exec(compact(candidates[0].g.text));row[key]=Number(v[1].replace(/,/g,""));break}
   }
  }
 }
 for(const line of lines){const m=/미운행(\d+)일(?:\/(\d+)일)?/.exec(line);if(m){row.idle=Number(m[1]);if(m[2])row.days=Number(m[2]);break}}
 const all=lines.join("\n"),date=all.match(/(20\d{2})년(0?[1-9]|1[0-2])월/)||String(filename).match(/(20\d{2})[-_.](0?[1-9]|1[0-2])(?:\D|$)/);
 if(row.grandTotal!=null&&row.total!=null&&row.grandTotal>=row.total)row.fixedTotal=row.grandTotal-row.total;delete row.grandTotal;
 // A familiar name can now belong to either category. Do not infer separate
 // expenses from a name alone if their separate subtotal cannot be verified.
 const fixedKeys=["installment","insurance","carTax","fine"],named=fixedKeys.reduce((sum,k)=>sum+(row[k]??0),0);
 if(row.fixedTotal==null||named>row.fixedTotal)for(const k of fixedKeys)delete row[k];
 if(row.total!=null&&row.paid!=null&&row.toll!=null&&row.total>=row.paid+row.toll&&!/유지비총합[·:：]?수정값/.test(all))row.extraTotal=row.total-row.paid-row.toll;
 if(row.points==null&&row.gross!=null&&row.paid!=null&&row.gross>=row.paid)row.points=row.gross-row.paid;
 const mode=/내연\/?HEV/i.test(all)?"ice":/\bEV\b/i.test(all)||/km\/kWh/i.test(all)?"ev":null;
 return {month:date?date[1]+"-"+date[2].padStart(2,"0"):null,mode,row,recognized:Object.keys(row).length};
}
let loader;
function loadEngine(){
 if(root.Tesseract)return Promise.resolve(root.Tesseract);
 if(!loader)loader=new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";script.onload=()=>root.Tesseract?resolve(root.Tesseract):reject(Error("OCR 엔진 초기화 실패"));script.onerror=()=>{script.remove();reject(Error("인터넷 연결 또는 OCR 엔진 다운로드를 확인하세요."))};document.head.append(script)}).catch(e=>{loader=null;throw e});
 return loader;
}
async function recognize(file,onProgress=()=>{}){
 const t=await loadEngine();let worker;
 try{
  worker=await t.createWorker(["kor","eng"],1,{logger:m=>onProgress(m.status,m.progress),workerPath:"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js"});
  await worker.setParameters({tessedit_pageseg_mode:"11",preserve_interword_spaces:"1"});
  const {data}=await worker.recognize(file);return {...parse(data.text,file.name,data.lines||[]),text:data.text,confidence:data.confidence};
 }finally{if(worker)await worker.terminate()}
}
const api={parse,recognize};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.TouringOCR=api;
})(typeof window!=="undefined"?window:globalThis);
