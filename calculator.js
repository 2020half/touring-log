(function(root){
"use strict";
const n=v=>v===undefined||v===null||v===""?null:Number(v);
const div=(a,b)=>a!==null&&b>0?a/b:null;
const monthNow=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};
function blank(mode="ev"){return {mode,month:monthNow(),vehicle:"",manufacturer:"",vehicleSpec:"",deliveryDate:"",reportColors:{preset:"default",colors:{}},installment:"",insurance:"",odo:"",distance:"",prevDistance:"",idle:"0",avgBasis:"calendar",fee:"",range:"",gasPrice:"",dieselPrice:"",lpgPrice:"",fuelType:"gasoline",design:"flat",reportLayout:"portrait",reportScale:"1.5",carTax:"",fine:"",otherCosts:[],toll:"0",points:"0",net:"gross",extras:[],manual:{}}}
function fuelPriceKey(type){return type==="lpg"?"lpgPrice":type==="diesel"?"dieselPrice":"gasPrice"}
// Convert legacy EV drafts that stored the discounted payment to the original fee.
function normalizeCharging(s){
 if(s.mode!=="ev"||s.net!=="net")return s;
 const fee=n(s.fee),points=n(s.points)??0;
 return {...s,fee:fee!==null&&Number.isFinite(fee)&&Number.isFinite(points)?String(fee+points):s.fee,net:"gross"};
}
// Migrate the old separate-cost fields into the same editable list, without changing their category.
function normalizeExpenses(s){
 const extras=(s.extras||[]).map(e=>({...e,separate:!!e.separate}));
 for(const [key,name] of [["installment","할부금"],["insurance","보험료"],["carTax","자동차세"],["fine","과태료"]]){
  if(n(s[key])!==null)extras.push({name,amount:s[key],separate:true});
 }
 for(const e of s.otherCosts||[])extras.push({...e,separate:true});
 const out={...s,extras};
 for(const k of ["installment","insurance","carTax","fine","otherCosts"])delete out[k];
 return out;
}
// Shared monthly / annual editor. A checked row is excluded from maintenance but included in vehicle costs.
function drawExpenseRows(document,root,list,change,remove){
 root.replaceChildren();
 list.forEach((ex,i)=>{
  const row=document.createElement("div"),name=document.createElement("input"),amount=document.createElement("input"),del=document.createElement("button"),label=document.createElement("label"),check=document.createElement("input"),caption=document.createElement("span");
  row.className="expense";name.placeholder="기타 유지비 (이름 수정 가능)";name.maxLength=40;name.value=ex.name??"";name.setAttribute("aria-label","기타 유지비 항목 이름");
  amount.type="number";amount.min="0";amount.step="any";amount.inputMode="decimal";amount.placeholder="금액 (원)";amount.value=ex.amount??"";amount.setAttribute("aria-label","기타 유지비 금액");
  name.oninput=()=>{ex.name=name.value;change()};amount.oninput=()=>{ex.amount=amount.value;change()};
  del.type="button";del.className="remove";del.textContent="×";del.setAttribute("aria-label","기타 유지비 삭제");del.onclick=()=>remove(i);
  label.className="expense-category";check.type="checkbox";check.checked=!!ex.separate;check.onchange=()=>{ex.separate=check.checked;change()};caption.textContent="별도 비용 (유지비 총합 제외)";label.append(check,caption);
  row.append(name,amount,del,label);root.append(row)
 });
}
function calculate(s){
 s=normalizeExpenses(normalizeCharging(s));
 const ev=s.mode==="ev", errors=[], notes=[], auto={}, result={};
 function read(key,{integer=false,negative=false}={}){
  const v=n(s[key]);if(v!==null&&(!Number.isFinite(v)||(!negative&&v<0)||(integer&&!Number.isInteger(v)))){errors.push("입력값을 확인하세요: "+key);return null}return v
 }
 function override(key,v){
  auto[key]=v;let m=n(s.manual&&s.manual[key]);
  if(m!==null&&(!Number.isFinite(m)||(key!=="delta"&&m<0)||(key==="days"&&(!Number.isInteger(m)||m<1||m>31)))){errors.push("수정한 계산값을 확인하세요: "+key);m=null}
  return result[key]=m??v
 }
 const match=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(s.month||"");
 const days=override("days",match?new Date(Number(match[1]),Number(match[2]),0).getDate():null);
 if(!match&&s.month)errors.push("정산 연월을 확인하세요.");
 const odo=read("odo"), prevDistance=read("prevDistance"), idle=read("idle",{integer:true})??0;
 const distance=read("distance");
 if(distance!==null&&(distance<0||(odo!==null&&distance>odo)))errors.push("주행거리와 누적 계기판 값을 확인하세요.");
 if(days!==null&&idle>days)errors.push("미운행 일수가 전체 일수보다 많습니다.");
 const avg=override("avg",div(distance,days===null?null:days-(s.avgBasis==="active"?idle:0)));
 const delta=override("delta",distance!==null&&prevDistance!==null?distance-prevDistance:null);
 const fee=read("fee"),points=read("points")??0,toll=read("toll")??0;
 const gross=fee===null?null:fee+(s.net==="net"?points:0);
 const paid=fee===null?null:fee-(s.net==="net"?0:points);
 if(paid!==null&&paid<0)errors.push("포인트 또는 할인 금액이 차감 전 비용보다 큽니다.");
 const quantity=override("quantity",div(gross,n(s.manual.rate)));
 const rate=override("rate",div(gross,n(s.manual.quantity)));
 if(n(s.manual.quantity)!==null&&n(s.manual.rate)!==null&&gross!==null&&Math.abs(rate*quantity-gross)>Math.max(1,quantity*.5,rate*.005))notes.push("구매량과 단가가 비용과 일치하지 않지만 직접 입력값을 유지합니다.");
 const usable=quantity;
 const eff=override("eff",div(distance,usable));
 const estimated=quantity>0&&distance!==null&&n(s.manual.eff)===null;
 if(estimated)notes.push((ev?"충전량":"주유량")+"으로 "+(ev?"전비":"연비")+"를 추정했습니다.");
 const range=ev?read("range"):null, gasPrice=ev?read(fuelPriceKey(s.fuelType)):null;
 let rangeEff=null,gasEq=null,gasRange=null;
 if(ev){
  rangeEff=override("rangeEff",distance!==null&&range!==null?(n(s.manual.eff)!==null&&distance>0?eff*(distance+range)/distance:div(distance+range,usable)):null);
  gasEq=override("gasEq",eff!==null&&gasPrice!==null&&rate>0?eff*gasPrice/rate:null);
  gasRange=override("gasRange",rangeEff!==null&&gasPrice!==null&&rate>0?rangeEff*gasPrice/rate:null);
 }
 const expenses=s.extras.filter(e=>n(e.amount)!==null).map(e=>({name:String(e.name||"").trim()||"기타 유지비",amount:n(e.amount),separate:!!e.separate}));
 if(expenses.some(e=>!Number.isFinite(e.amount)||e.amount<0))errors.push("기타 유지비 금액을 확인하세요.");
 const extras=expenses.filter(e=>!e.separate);
 const extraTotal=extras.reduce((sum,e)=>sum+(Number.isFinite(e.amount)?e.amount:0),0);
 const total=override("total",paid!==null||toll>0||extraTotal>0?(paid??0)+toll+extraTotal:null);
 const fixedRows=expenses.filter(e=>e.separate).map(e=>[e.name,e.amount]);
 const fixedTotal=fixedRows.length?fixedRows.reduce((sum,[,amount])=>sum+amount,0):null;
 const grandTotal=fixedTotal===null?null:(total??0)+fixedTotal;
 if(fee===null&&(total!==null||fixedTotal!==null))notes.push("충전·주유비를 제외한 입력 금액만 합산했습니다.");
 if(n(s.manual.total)!==null)notes.push("총합에 수동 입력값을 표시합니다.");
 
 
 
 return {ev,odo,distance,prevDistance,idle,days,avg,delta,fee,points,toll,gross,paid,quantity,rate,eff,range,gasPrice,rangeEff,gasEq,gasRange,expenses,extras,extraTotal,total,fixedRows,fixedTotal,grandTotal,perKm:div(total,distance),auto,result,errors,notes,estimated}
}
const api={blank,calculate,normalizeCharging,normalizeExpenses,drawExpenseRows,fuelPriceKey};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.MotorCalc=api;
})(typeof window!=="undefined"?window:globalThis);


