(function(root){
"use strict";
const number=v=>v==null||v===""?null:Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
const keys=["distance","odo","days","idle","gross","rate","quantity","eff","points","paid","toll","extraTotal","total","installment","insurance","carTax","fine","otherFixed","fixedTotal"];
const legacyCosts=[["installment","할부금"],["insurance","보험료"],["carTax","자동차세"],["fine","과태료"],["otherFixed","기타 추가 비용"]];
const inputKeys=keys.filter(k=>!legacyCosts.some(([key])=>key===k));
const empty=()=>Object.fromEntries(keys.map(k=>[k,null]));
const derivedKeys=["days","gross","quantity","rate","eff","points","paid","total","fixedTotal"];
// Older annual records/images contained only aggregate upkeep and named fixed fields.
// Keep their values and category; newer records carry the original editable item names.
function expenseInput(input){
 if(Array.isArray(input?.expenses))return input.expenses.map(e=>({name:String(e.name??""),amount:e.amount??"",separate:!!e.separate}));
 const list=[];
 if(number(input?.extraTotal)!==null)list.push({name:"기타 유지비",amount:input.extraTotal,separate:false});
 for(const [k,name] of legacyCosts)if(number(input?.[k])!==null)list.push({name,amount:input[k],separate:true});
 const sum=list.filter(e=>e.separate).reduce((a,e)=>a+number(e.amount),0),fixed=number(input?.fixedTotal);
 if(fixed!==null&&(fixed>sum||!list.some(e=>e.separate)))list.push({name:"기타 추가 비용",amount:Math.max(0,fixed-sum),separate:true});
 return list;
}
function expenseValues(input,errors=[]){
 const list=expenseInput(input),rows=[];
 for(const e of list){
  const amount=number(e.amount);
  if(e.amount!==""&&e.amount!=null&&amount===null)errors.push("기타 유지비 금액을 확인하세요.");
  if(amount!==null)rows.push({name:e.name.trim()||"기타 유지비",amount,separate:e.separate});
 }
 const subtotal=separate=>{const group=rows.filter(e=>e.separate===separate);return group.length?group.reduce((a,e)=>a+e.amount,0):null};
 return {rows,extraTotal:subtotal(false)??(number(input?.extraTotal)===0?0:null),fixedTotal:subtotal(true)};
}
function hasInput(raw){return keys.some(k=>raw?.[k]!=null)||expenseInput(raw).some(e=>number(e.amount)!==null)}
// Recalculate from explicit user inputs only, rather than treating displayed automatic values as manual overrides.
function deriveInput(input,calendarDays=null){
 const raw=empty(),errors=[];for(const k of keys){raw[k]=number(input?.[k]);if(input?.[k]!==undefined&&input[k]!==null&&input[k]!==""&&raw[k]===null)errors.push("0 이상의 숫자를 입력하세요: "+k)}
 raw.expenses=expenseInput(input);
 const costs=expenseValues(input,errors),row={...raw,expenses:costs.rows};
 row.extraTotal=costs.extraTotal;
 if(row.fixedTotal===null)row.fixedTotal=costs.fixedTotal;
 if(!hasInput(raw))return {row,raw,errors};
 if(row.days===null)row.days=number(calendarDays);
 if(row.gross===null){
  if(row.quantity!==null&&row.rate!==null)row.gross=row.quantity*row.rate;
  else if(row.paid!==null)row.gross=row.paid+(row.points??0);
 }
 if(row.quantity===null&&row.gross!==null&&row.rate>0)row.quantity=row.gross/row.rate;
 if(row.rate===null&&row.gross!==null&&row.quantity>0)row.rate=row.gross/row.quantity;
 if(row.eff===null&&row.distance!==null&&row.quantity>0)row.eff=row.distance/row.quantity;
 if(row.points===null&&raw.gross!==null&&raw.paid!==null&&raw.gross>=raw.paid)row.points=raw.gross-raw.paid;
 if(row.gross!==null&&row.points!==null&&row.points>row.gross)errors.push("포인트 또는 할인 금액이 차감 전 비용보다 큽니다.");
 if(row.paid===null&&row.gross!==null&&row.gross>=(row.points??0))row.paid=row.gross-(row.points??0);
 if(row.total===null&&[row.paid,row.toll,row.extraTotal].some(v=>v!==null))row.total=(row.paid??0)+(row.toll??0)+(row.extraTotal??0);
 if(row.days!==null&&(!Number.isInteger(row.days)||row.days<1||row.days>31))errors.push("해당 월 일수를 확인하세요.");
 if(row.idle!==null&&(!Number.isInteger(row.idle)||row.idle>(row.days??31)))errors.push("미운행 일수를 확인하세요.");
 for(const k of keys)if(row[k]!==null&&!Number.isFinite(row[k]))errors.push("계산값이 너무 큽니다: "+k);
 return {row,raw,errors};
}
function normalize(row){
 const out=empty();for(const k of keys)out[k]=number(row?.[k]);
 const costs=expenseValues(row);out.expenses=costs.rows;out.extraTotal=costs.extraTotal;
 // Keep explicitly supplied values; derive only when the necessary values are known.
 if(out.paid===null&&out.gross!==null&&out.points!==null&&out.gross>=out.points)out.paid=out.gross-out.points;
 if(out.quantity===null&&out.gross!==null&&out.rate>0)out.quantity=out.gross/out.rate;
 if(out.rate===null&&out.gross!==null&&out.quantity>0)out.rate=out.gross/out.quantity;
 if(out.eff===null&&out.distance!==null&&out.quantity>0)out.eff=out.distance/out.quantity;
 if(out.total===null&&out.paid!==null&&out.toll!==null&&out.extraTotal!==null)out.total=out.paid+out.toll+out.extraTotal;
 if(out.fixedTotal===null)out.fixedTotal=costs.fixedTotal;
 return out;
}
function fromMonthly(record,calc){
 const v=calc(record);
 return normalize({...v,expenses:v.expenses,extraTotal:v.extraTotal,fixedTotal:v.fixedTotal});
}
const sum=(rows,key)=>{const vals=rows.map(r=>r[key]).filter(v=>v!==null);return vals.length?vals.reduce((a,b)=>a+b,0):null};
function matchedRatio(rows,num,den){const valid=rows.filter(r=>r[num]!==null&&r[den]>0),d=sum(valid,den);return d>0?sum(valid,num)/d:null}
function aggregate(rows){
 const list=rows.filter(Boolean).map(normalize),out=Object.fromEntries(keys.map(k=>[k,sum(list,k)]));
 out.odo=[...list].reverse().find(r=>r.odo!==null)?.odo??null;
 out.rate=matchedRatio(list,"gross","quantity");
 const effRows=list.filter(r=>r.distance>0&&r.eff>0), consumed=effRows.reduce((a,r)=>a+r.distance/r.eff,0);
 out.eff=consumed>0?sum(effRows,"distance")/consumed:null;
 out.avg=matchedRatio(list,"distance","days");out.perKm=matchedRatio(list,"total","distance");
 out.grandTotal=out.fixedTotal!==null?(out.total??0)+out.fixedTotal:out.total;
 const categories=new Map();
 for(const r of list)for(const item of r.expenses){const key=JSON.stringify([item.name,item.separate]);if(categories.has(key))categories.get(key).amount+=item.amount;else categories.set(key,{...item})}
 out.expenses=[...categories.values()];
 out.count=list.length;out.totalCount=list.filter(r=>r.total!==null).length;out.distanceCount=list.filter(r=>r.distance!==null).length;
 out.meanMonth=out.totalCount?out.total/out.totalCount:null;
 return out;
}
function recordsFor(records,year,mode,vehicle,calc){
 const out=Array(12).fill(null);
 for(const record of records){
  const m=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(record?.month||"");
  if(!m||m[1]!==String(year)||record.mode!==mode||(record.vehicle||"").trim()!==vehicle.trim())continue;
  out[Number(m[2])-1]={row:fromMonthly(record,calc),source:"auto",record};
 }
 return out;
}
const api={keys,inputKeys,derivedKeys,empty,number,expenseInput,hasInput,deriveInput,normalize,fromMonthly,aggregate,recordsFor};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.AnnualCalc=api;
})(typeof window!=="undefined"?window:globalThis);
