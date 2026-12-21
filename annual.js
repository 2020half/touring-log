(function(){
"use strict";
const $=id=>document.getElementById(id),C=AnnualCalc,R=AnnualReport,DB="motorlog-annual-v1",RESET_EVENT="motorlog-reset-v1",records=()=>TouringMonthly.records(),modes=["ev","ice"];
const money=R.money,unit=R.unit,fmt=R.format,clone=x=>JSON.parse(JSON.stringify(x));
let db={drafts:{},saved:{},selected:null},active=false,currentRoute=null,config,year,mode,vehicle,month=1,method="auto",rows=[],summary,logo=null,logoRev=0,importRev=0,ocrBusy=false,inputDraft={},resetEpoch=null;
try{resetEpoch=localStorage.getItem(RESET_EVENT);const v=JSON.parse(localStorage.getItem(DB));if(v?.drafts&&v?.saved)db=v}catch{}
function initialContext(){const latest=records().slice().sort((a,b)=>b.month.localeCompare(a.month))[0],current=TouringMonthly.current(),matching=records().some(r=>r.mode===current.mode&&r.vehicle===current.vehicle&&r.month?.slice(0,4)===current.month?.slice(0,4));const r=matching?current:latest||current;return db.selected||{year:r.month?.slice(0,4)||new Date().getFullYear(),mode:r.mode,vehicle:r.vehicle||""}}
const key=()=>JSON.stringify([String(year),mode,vehicle]);
const validYear=v=>/^\d{4}$/.test(String(v))&&Number(v)>=1900&&Number(v)<=2100;
function defaults(){return {overrides:{},suppressedMonths:[],manufacturer:null,design:"flat",colors:{preset:"default",colors:{}},layout:"portrait",scale:1,format:"png"}}
function persist(){db.selected={year,mode,vehicle};db.drafts[key()]=config;try{if(localStorage.getItem(RESET_EVENT)!==resetEpoch)return false;localStorage.setItem(DB,JSON.stringify(db));return true}catch{return false}}
function loadContext(y,m,name,save=true){
 if(config&&save)persist();year=validYear(y)?String(y):String(new Date().getFullYear());mode=modes.includes(m)?m:"ev";vehicle=String(name||"").trim().slice(0,40);
 config=Object.assign(defaults(),db.drafts[key()]||{});config.overrides=config.overrides||{};config.suppressedMonths=Array.isArray(config.suppressedMonths)?config.suppressedMonths:[];config.colors=config.colors||{preset:"default",colors:{}};month=1;importRev++;ocrBusy=false;
 refreshRows();
 if(config.manufacturer===null)config.manufacturer=[...rows].reverse().find(r=>r?.record?.manufacturer)?.record.manufacturer||"";
 if(active){build();persist()}
}
function refreshRows(){
 const auto=C.recordsFor(records(),year,mode,vehicle,MotorCalc.calculate);
 rows=auto.map((r,i)=>{const over=config.overrides?.[i+1];return over?{row:C.normalize(over.row),source:over.source||"manual",record:r?.record}:config.suppressedMonths.includes(i+1)?null:r});
 summary=C.aggregate(rows.map(x=>x?.row||null));
}
function vehicleOptions(){
 const select=$("annualVehicleSelect");select.replaceChildren();const names=[...new Set(records().filter(r=>r.mode===mode&&r.month?.startsWith(year+"-")).map(r=>(r.vehicle||"").trim()))];
 if(!names.includes(vehicle))names.unshift(vehicle);for(const name of names){const opt=document.createElement("option");opt.value=name;opt.textContent=name||"차량 이름 미입력";select.append(opt)}
 const custom=document.createElement("option");custom.value="__new__";custom.textContent="+ 직접 입력";select.append(custom);select.value=vehicle;
}
const labels={distance:"이번 달 주행거리 (km)",odo:"누적 주행거리 (km)",days:"해당 월 일수",idle:"미운행 일수",gross:"차감 전 에너지 비용 (원)",quantity:"총 구매량",rate:"평균 단가",eff:"평균 효율",points:"포인트·할인 (원)",paid:"실결제액 (원)",toll:"하이패스 / 통행료 (원)",extraTotal:"기타 유지비 합계 (원)",total:"월 유지비 총합 (원)",installment:"할부금 (원)",insurance:"보험료 (원)",carTax:"자동차세 (원)",fine:"과태료 (원)",otherFixed:"기타 추가 비용 (원)",fixedTotal:"추가 비용 합계 (원)"};
function fieldLabel(k){const ev=mode==="ev",q=ev?"kWh":"L",e=ev?"충전":"주유";return {gross:e+"비 · 차감 전 (원)",quantity:"총 "+e+"량 ("+q+")",rate:"평균 단가 (원/"+q+")",eff:"평균 "+(ev?"전비":"연비")+" (km/"+q+")"}[k]||labels[k]}
function createFields(){
 $("annualInputFields").replaceChildren();$("annualCostFields").replaceChildren();
 for(const k of C.inputKeys){
  const l=document.createElement("label");l.id="annual-label-"+k;l.className="field";const title=document.createElement("span");title.textContent=fieldLabel(k);l.append(title);
  const input=document.createElement("input");input.id="annual-field-"+k;input.type="number";input.min="0";input.step=["days","idle"].includes(k)?"1":"any";input.inputMode="decimal";input.placeholder="미입력";
  if(k==="extraTotal"){input.readOnly=true;input.placeholder="자동 계산"}
  input.oninput=()=>{inputDraft[k]=input.value===""?null:input.value;syncInputFields(k)};input.onblur=()=>syncInputFields();
  if(C.derivedKeys.includes(k)){const control=document.createElement("div"),reset=document.createElement("button"),tag=document.createElement("small");control.className="control";reset.id="annual-reset-"+k;reset.type="button";reset.className="reset";reset.textContent="↺";reset.title="자동 계산 복원";reset.setAttribute("aria-label",fieldLabel(k)+" 자동 계산 복원");reset.onclick=()=>{inputDraft[k]=null;syncInputFields()};tag.id="annual-tag-"+k;control.append(input,reset);l.append(control,tag)}else l.append(input);
  $(["extraTotal","total","fixedTotal"].includes(k)?"annualCostFields":"annualInputFields").append(l)
 }
}
function inputResult(){return C.deriveInput(inputDraft,new Date(Number(year),month,0).getDate())}
function syncInputFields(editing=null){
 const {row,raw,errors}=inputResult();
 for(const k of C.inputKeys){const el=$("annual-field-"+k),manual=k!=="extraTotal"&&inputDraft[k]!==null&&inputDraft[k]!==undefined&&inputDraft[k]!=="",automatic=!manual&&row[k]!==null;
  if(k!==editing){el.value=manual?String(inputDraft[k]):automatic?String(Number(row[k].toFixed(["days","idle","gross","paid","points","total","fixedTotal"].includes(k)?0:2))):""}
  if(C.derivedKeys.includes(k)){$("annual-tag-"+k).textContent=manual?"직접 입력":automatic?"자동 계산":"계산값 없음";$("annual-reset-"+k).disabled=!manual;$("annual-label-"+k).className="field"+(manual?" manual":"")}
 }
 // Do not show empty optional cost subtotals before an expense is added.
 const hasExpenses=(inputDraft.expenses||[]).length>0;
 $("annual-label-extraTotal").hidden=!hasExpenses;
 $("annual-label-fixedTotal").hidden=!hasExpenses&&row.fixedTotal===null;
 $("annualCalcStatus").textContent=errors.join(" · ");
 $("annualCostTotal").textContent=row.fixedTotal===null?"":"추가 비용 "+money(row.fixedTotal)+"  ·  차량 총비용 "+money((row.total??0)+row.fixedTotal);
}
function drawExpenses(){MotorCalc.drawExpenseRows(document,$("annualExtras"),inputDraft.expenses,()=>{inputDraft.extraTotal=null;syncInputFields()},i=>{inputDraft.expenses.splice(i,1);inputDraft.extraTotal=null;drawExpenses();syncInputFields()})}
function fill(row){inputDraft=Object.fromEntries(C.inputKeys.map(k=>[k,row?.[k]??null]));inputDraft.expenses=C.expenseInput(row);drawExpenses();syncInputFields()}
function inputsFor(existing,over){
 if(over?.inputs)return over.inputs;
 if(over?.row)return over.row;
 if(!existing)return {};
 const input={...existing.row};
 if(existing.source==="auto"&&existing.record){const manual=existing.record.manual||{};for(const k of ["days","quantity","rate","eff","total"])if(manual[k]===undefined||manual[k]===""||manual[k]===null)input[k]=null;input.paid=null;input.fixedTotal=null}
 return input;
}
function readFields(){
 for(const k of C.inputKeys){const el=$("annual-field-"+k);if(!el.checkValidity())throw Error(fieldLabel(k)+" 값을 확인하세요.")}
 const result=inputResult();if(result.errors.length)throw Error(result.errors[0]);return result;
}
function notice(text){$("annualOcrStatus").textContent=text}
function selectMonth(n){month=Number(n);importRev++;ocrBusy=false;$("annualImportPhoto").disabled=false;$("annualApplyMonth").disabled=false;$("annualOcrDetails").hidden=true;notice("월간 리포트 이미지를 선택하세요. 기존 이미지 OCR은 최초 인터넷 연결이 필요합니다.");$("annualMonth").value=String(month);const existing=rows[month-1];method=existing?.source==="photo"?"photo":existing?.source==="manual"?"manual":"auto";$("annualInputMode").value=method;showMethod(true);renderTable()}
function showMethod(prefill){
 const existing=rows[month-1],over=config.overrides[month];$("annualPhotoTools").hidden=method!=="photo";$("annualManualTools").hidden=method==="auto";$("annualAutoInfo").replaceChildren();
 if(method==="auto"){
  const suppressed=config.suppressedMonths.includes(month);
  $("annualAutoInfo").textContent=over?"이 달에는 별도 입력 기록이 적용되어 있습니다. ":suppressed?"연간 기록에서 비운 달입니다. 원본 월간 정산은 보존됩니다. ":existing?"저장된 월간 정산을 사용 중입니다.":"이 달에 저장된 월간 정산이 없습니다.";
  if(over||suppressed){const b=document.createElement("button");b.type="button";b.className="textbtn";b.textContent="자동 기록 사용";b.onclick=restoreMonth;$("annualAutoInfo").append(b)}
 }else if(prefill)fill(inputsFor(existing,over));
}
function restoreMonth(){delete config.overrides[month];config.suppressedMonths=config.suppressedMonths.filter(m=>m!==month);refreshRows();persist();selectMonth(month);render()}
function renderTable(){
 const table=$("annualMonthTable");table.replaceChildren();const head=document.createElement("div");head.className="annual-table-row annual-table-head";for(const text of ["월","입력 방식","주행거리","유지비"]){const span=document.createElement("span");span.textContent=text;head.append(span)}table.append(head);
 rows.forEach((item,i)=>{const b=document.createElement("button");b.type="button";b.className="annual-table-row";b.setAttribute("aria-pressed",String(i+1===month));const source={auto:"자동",manual:"직접 입력",photo:"사진 인식"}[item?.source]||"미입력";for(const text of [(i+1)+"월",source,unit(item?.row.distance,"km",1),money(item?.row.total)]){const span=document.createElement("span");span.textContent=text;b.append(span)}b.onclick=()=>selectMonth(i+1);table.append(b)});
}
function drawSums(){
 const v=summary,q=mode==="ev"?"kWh":"L",e=mode==="ev"?"충전":"주유";$("annualTotalMetric").textContent=money(v.total);$("annualDistanceMetric").textContent=unit(v.distance,"km",1);$("annualEffLabel").textContent="평균 "+(mode==="ev"?"전비":"연비");$("annualEffMetric").textContent=unit(v.eff,"km/"+q,2);$("annualCostMetric").textContent=unit(v.perKm,"원",1);$("annualCoverage").textContent="유지비 입력 "+v.totalCount+" / 12개월";$("annualMonthCount").textContent=v.count+" / 12개월";
 const list=$("annualSums");list.replaceChildren();const stats=[["누적 주행거리",unit(v.odo,"km",1)],["하루 평균 주행거리",unit(v.avg,"km",1)],["미운행 일수",unit(v.idle,"일")],["월평균 유지비",money(v.meanMonth)],["차감 전 "+e+"비",money(v.gross)],["총 "+e+"량",unit(v.quantity,q,2)],["평균 단가",unit(v.rate,"원/"+q,2)],["포인트·할인",money(v.points)],[e+" 실결제",money(v.paid)],["통행료",money(v.toll)],["기타 유지비",money(v.extraTotal)],["추가 비용 합계",money(v.fixedTotal)],["유지비 포함 차량 총비용",money(v.grandTotal)]];
 for(const [label,value] of stats){const row=document.createElement("div"),a=document.createElement("span"),b=document.createElement("strong");a.textContent=label;b.textContent=value;row.append(a,b);list.append(row)}
}
function outputSettings(){const f=R.formats[config.layout]||R.formats.portrait;const size=i=>R.dimensions&&summary?R.dimensions({...config,scale:i},summary):{width:f.sizes[i][0],height:f.sizes[i][1]};$("annualScale").replaceChildren();f.sizes.forEach((_,i)=>{const o=document.createElement("option"),{width,height}=size(i);o.value=String(i);o.textContent=width+" × "+height+" px";$("annualScale").append(o)});if(!f.sizes[config.scale])config.scale=1;$("annualScale").value=String(config.scale);const {width,height}=size(config.scale);$("annualResolution").textContent="리포트 "+width+" × "+height+" px"}
function paint(){if(!active)return;R.render($("annualReport"),{...config,year,mode,vehicle},rows.map(x=>x?.row||null),summary,logo);outputSettings()}
function render(){if(!active)return;drawSums();renderTable();paint();$("annualStatus").textContent=summary.count<12?"미입력 월은 —로 표시되며 입력된 달만 합산합니다.":"12개월의 기록이 등록되었습니다."}
function loadLogo(){const rev=++logoRev;logo=null;paint();if(config.manufacturer)TouringMonthly.logo(config.manufacturer).then(img=>{if(rev===logoRev){logo=img;paint()}}).catch(()=>{})}
function colorFields(){
 const root=$("annualColorFields"),select=$("annualPreset");root.replaceChildren();select.replaceChildren();for(const [id,p] of Object.entries(REPORT_PRESETS)){const o=document.createElement("option");o.value=id;o.textContent=p.name;select.append(o)}if(!REPORT_PRESETS[config.colors.preset])config.colors.preset="default";select.value=config.colors.preset;
 for(const [heading,items] of REPORT_COLOR_GROUPS){const d=document.createElement("details"),s=document.createElement("summary"),g=document.createElement("div");d.className="color-group";s.textContent=heading;g.className="color-grid";d.append(s,g);for(const [k,label] of items){const line=document.createElement("div"),l=document.createElement("label"),input=document.createElement("input"),r=document.createElement("button");line.className="color-field";l.textContent=label;l.htmlFor="annual-color-"+k;input.id=l.htmlFor;input.type="color";input.value=reportPalette(config.colors)[k];r.type="button";r.textContent="↺";r.title="기본색 복원";r.disabled=!config.colors.colors[k];input.oninput=()=>{config.colors.colors[k]=input.value;r.disabled=false;swatches();persist();paint()};r.onclick=()=>{delete config.colors.colors[k];input.value=reportPalette(config.colors)[k];r.disabled=true;swatches();persist();paint()};line.append(l,input,r);g.append(line)}root.append(d)}swatches()
}
function swatches(){const p=reportPalette(config.colors),root=$("annualSwatches");root.replaceChildren();for(const k of ["bg","panel","totalBg","accent"]){const s=document.createElement("span");s.style.backgroundColor=p[k];root.append(s)}}
function drawHistory(){const list=$("annualHistory");list.replaceChildren();const items=Object.keys(db.saved).sort((a,b)=>String(db.saved[b]).localeCompare(String(db.saved[a])));if(!items.length){list.textContent="저장한 연간 정산이 없습니다.";return}for(const id of items){try{const [y,m,name]=JSON.parse(id);const b=document.createElement("button");b.textContent=y+"년 · "+(name||"차량")+" · "+(m==="ev"?"EV":"내연/HEV");b.onclick=()=>loadContext(y,m,name);list.append(b)}catch{}}}
function build(){
 $("annualYear").value=year;$("annualVehicle").value=vehicle;vehicleOptions();$("annualManufacturer").value=config.manufacturer||"";document.querySelectorAll("[data-annual-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.annualMode===mode)));
 $("annualDesign").value=config.design;$("annualLayout").value=config.layout;$("annualFormat").value=config.format;outputSettings();createFields();colorFields();selectMonth(month);drawHistory();render();loadLogo()
}
for(let i=1;i<=12;i++){const o=document.createElement("option");o.value=String(i);o.textContent=i+"월";$("annualMonth").append(o)}
for(const [id,label] of MANUFACTURERS){const o=document.createElement("option");o.value=id;o.textContent=label;$("annualManufacturer").append(o)}
$("annualYear").onchange=()=>{if(validYear($("annualYear").value))loadContext($("annualYear").value,mode,vehicle);else $("annualYear").value=year};
$("annualVehicleSelect").onchange=()=>{const v=$("annualVehicleSelect").value;if(v==="__new__"){$("annualVehicle").value="";$("annualVehicle").focus()}else loadContext(year,mode,v)};
$("annualVehicle").onchange=()=>loadContext(year,mode,$("annualVehicle").value);
document.querySelectorAll("[data-annual-mode]").forEach(b=>b.onclick=()=>{if(b.dataset.annualMode!==mode){const m=b.dataset.annualMode,first=records().find(r=>r.mode===m&&r.month?.startsWith(year+"-"));loadContext(year,m,first?.vehicle||"")}});
$("annualManufacturer").onchange=()=>{config.manufacturer=$("annualManufacturer").value;persist();loadLogo()};
$("annualMonth").onchange=()=>selectMonth($("annualMonth").value);$("annualInputMode").onchange=()=>{importRev++;ocrBusy=false;$("annualImportPhoto").disabled=false;$("annualApplyMonth").disabled=false;method=$("annualInputMode").value;showMethod(true)};
$("annualAddExpense").onclick=()=>{inputDraft.expenses.push({name:"기타 유지비",amount:"",separate:false});drawExpenses();syncInputFields()};
$("annualApplyMonth").onclick=()=>{try{const {row,raw}=readFields();if(!C.hasInput(raw)){toast("최소 한 개 항목을 입력하세요.");return}config.overrides[month]={row,inputs:raw,source:method==="photo"?"photo":"manual"};refreshRows();persist();render();toast(month+"월 정산을 적용했습니다.")}catch(e){toast(e.message)}};
$("annualClearInput").onclick=()=>{importRev++;ocrBusy=false;$("annualImportPhoto").disabled=false;$("annualImportPhoto").value="";$("annualApplyMonth").disabled=false;$("annualOcrText").textContent="";$("annualOcrDetails").hidden=true;notice("입력 내용을 초기화했습니다. 다시 사진을 등록할 수 있습니다.");fill({});toast("선택한 달의 입력칸을 비웠습니다. 이미 적용한 월별 기록은 유지됩니다.")};
$("annualRestoreMonth").onclick=restoreMonth;
$("annualRefresh").onclick=()=>{config.suppressedMonths=[];refreshRows();persist();vehicleOptions();selectMonth(month);render();toast("저장된 월간 기록을 불러왔습니다.")};
$("annualImportPhoto").onchange=async()=>{
 const file=$("annualImportPhoto").files[0];$("annualImportPhoto").value="";if(!file)return;if(file.size>25*1024*1024){notice("25MB 이하의 이미지를 선택하세요.");return}
 const rev=++importRev;ocrBusy=true;$("annualImportPhoto").disabled=true;$("annualApplyMonth").disabled=true;notice("리포트를 확인하는 중입니다.");$("annualOcrDetails").hidden=true;
 try{
  let result=TouringReportData.read(await file.arrayBuffer()),exact=!!result;
  if(!result){notice("문자 인식 엔진을 불러오는 중입니다. 최초에는 시간이 걸릴 수 있습니다.");result=await TouringOCR.recognize(file,(status,progress)=>{if(importRev===rev)notice("사진 문자 인식 중 · "+Math.round((progress||0)*100)+"%")});}
  if(rev!==importRev||!active)return;
  if(!exact&&!result.recognized){notice("인식 가능한 정산 항목이 없습니다. 직접 입력하거나 선명한 원본 이미지를 선택하세요.");return}
  const date=/^(\d{4})-(\d{2})$/.exec(result.month||""),nextYear=date?date[1]:year,nextMode=result.mode||mode,nextVehicle=exact&&result.vehicle?String(result.vehicle).trim():vehicle;
  if(nextYear!==year||nextMode!==mode||nextVehicle!==vehicle){if(!confirm("사진에서 확인된 차량 또는 정산 연도가 다릅니다. 해당 차량·연도로 전환할까요?")){notice("사진 적용을 취소했습니다.");return}loadContext(nextYear,nextMode,nextVehicle)}
  if(date)month=Number(date[2]);method="photo";$("annualMonth").value=String(month);$("annualInputMode").value=method;showMethod(false);
  if(exact&&result.manufacturer&&!config.manufacturer){config.manufacturer=result.manufacturer;$("annualManufacturer").value=config.manufacturer;loadLogo()}
  const photoInput={...result.row},costs=C.expenseInput(photoInput);
  if(photoInput.fixedTotal!=null&&costs.filter(e=>e.separate).reduce((sum,e)=>sum+(C.number(e.amount)??0),0)===photoInput.fixedTotal){photoInput.expenses=costs;photoInput.fixedTotal=null}
  fill(photoInput);renderTable();
  if(!exact){$("annualOcrText").textContent=result.text||"";$("annualOcrDetails").hidden=false}
  notice((exact?"리포트의 내장 정산 데이터를 정확히 불러왔습니다.":"문자 인식 완료 · "+result.recognized+"개 항목 확인. 인식 오류 또는 누락이 있을 수 있습니다.")+" "+month+"월 값을 확인한 뒤 ‘이 달 기록 적용’을 누르세요.");
 }catch(e){if(rev===importRev)notice("사진 인식 실패: "+e.message+" 직접 입력 방식은 계속 사용할 수 있습니다.")}
 finally{if(rev===importRev){ocrBusy=false;$("annualImportPhoto").disabled=false;$("annualApplyMonth").disabled=false}}
};
$("annualDesign").onchange=()=>{config.design=$("annualDesign").value;persist();paint()};$("annualLayout").onchange=()=>{config.layout=$("annualLayout").value;persist();paint()};$("annualScale").onchange=()=>{config.scale=Number($("annualScale").value);persist();paint()};$("annualFormat").onchange=()=>{config.format=$("annualFormat").value;persist()};
$("annualPreset").onchange=()=>{config.colors={preset:$("annualPreset").value,colors:{}};colorFields();persist();paint()};$("annualResetColors").onclick=()=>{config.colors.colors={};colorFields();persist();paint()};$("annualToggleColors").onclick=()=>{const panel=$("annualColorDetails");panel.hidden=!panel.hidden;$("annualToggleColors").setAttribute("aria-expanded",String(!panel.hidden));$("annualToggleColors").textContent=panel.hidden?"상세 색상 설정":"상세 설정 닫기"};
$("annualExport").onclick=async()=>{
 const btn=$("annualExport");btn.disabled=true;try{if(!await TouringMonthly.readyFont())throw Error("넥슨 글꼴을 불러오지 못했습니다. 새로고침 후 다시 시도하세요.");paint();const output=document.createElement("canvas"),mime={png:"image/png",jpeg:"image/jpeg",webp:"image/webp"}[config.format];R.render(output,{...config,year,mode,vehicle},rows.map(x=>x?.row||null),summary,logo,true);const blob=await new Promise(resolve=>output.toBlob(resolve,mime,.95));if(!blob||blob.type!==mime)throw Error("선택한 이미지 형식 또는 해상도를 지원하지 않습니다.");const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=(vehicle||"차량").replace(/[\\/:*?"<>|]/g,"_")+"_"+year+"_연간_유지비."+config.format;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);output.width=output.height=1}catch(e){toast("이미지 저장 실패: "+e.message)}finally{btn.disabled=false}
};
const monthlySave=$("saveRecord").onclick,monthlyNew=$("new").onclick;
$("saveRecord").onclick=()=>{if(!active){monthlySave();return}db.saved[key()]=new Date().toISOString();if(persist()){drawHistory();toast("연간 정산을 브라우저에 저장했습니다.")}else toast("저장에 실패했습니다.")};
$("new").onclick=()=>{if(!active){monthlyNew();return}if(!confirm("현재 연간 정산의 직접 입력 및 사진 입력을 초기화할까요? 월간 기록은 유지됩니다."))return;config.overrides={};refreshRows();persist();selectMonth(1);render()};
$("annualResetAll").onclick=()=>{
 if(!active)return;
 if(!confirm(year+"년 · "+(vehicle||"차량 이름 미입력")+"의 연간 기록을 초기화할까요?\n\n자동으로 불러온 기록, 직접 입력, 사진 인식 기록이 이 연간 화면에서 모두 비워집니다. 원본 월간 저장 기록은 삭제하지 않으며 ‘월간 기록 불러오기’로 다시 가져올 수 있습니다."))return;
 config.overrides={};config.suppressedMonths=Array.from({length:12},(_,i)=>i+1);refreshRows();persist();selectMonth(1);render();toast("연간 기록을 모두 초기화했습니다. 원본 월간 기록은 유지됩니다.")
};
function returnHomeAfterReset(){
 importRev++;logoRev++;ocrBusy=false;location.hash="#home";route();window.scrollTo(0,0);location.reload();
}
$("completeReset").onclick=()=>{
 if(!confirm("완전 초기화\n\n이 기기에 저장된 모든 월간·연간 정산 기록과 작성 중인 입력 내용이 삭제됩니다. 내보낸 리포트 이미지, 화면 설정 및 등록 로고는 유지됩니다.\n\n계속할까요?"))return;
 if(!confirm("마지막 확인\n\n삭제한 월간·연간 정산 기록은 복구할 수 없습니다. 정말 완전 초기화하시겠습니까?"))return;
 const button=$("completeReset");button.disabled=true;
 try{
  TouringMonthly.clearRecords();
  localStorage.removeItem(DB);
  db={drafts:{},saved:{},selected:null};config=undefined;rows=[];summary=null;inputDraft={};logo=null;
  // A new reset epoch prevents stale open tabs from re-saving deleted records.
  localStorage.setItem(RESET_EVENT,String(Date.now())+"-"+Math.random());
  returnHomeAfterReset();
 }catch{
  button.disabled=false;
  toast("완전 초기화를 완료하지 못했습니다. 일부 기록이 남아 있을 수 있으니 브라우저 저장소를 확인하고 다시 시도하세요.");
 }
};
window.addEventListener("storage",e=>{if(e.key===RESET_EVENT&&e.newValue!==null&&e.newValue!==resetEpoch)returnHomeAfterReset()});
function route(){const next=location.hash==="#annual"?"annual":location.hash==="#monthly"?"monthly":"home";if(currentRoute===next)return;currentRoute=next;active=next==="annual";const home=next==="home";
 $("homePage").hidden=!home;$("monthlyPage").hidden=next!=="monthly";$("annualPage").hidden=!active;
 $("new").hidden=home;$("saveRecord").hidden=home;$("periodSwitch").hidden=home;
 $("periodSwitch").textContent=active?"← 월간 차량 유지비":"연간 차량 유지비 →";$("periodSwitch").setAttribute("aria-label",active?"월간 차량 유지비로 전환":"연간 차량 유지비로 전환");
 document.title="투어링 로그 | "+(home?"차량 유지비":active?"연간 차량 유지비":"월간 차량 유지비");
 $("annualResetAll").hidden=!active;
 if(active){if(!config){const initial=initialContext();loadContext(initial.year,initial.mode,initial.vehicle,false)}else{refreshRows();build()}$("saveRecord").disabled=false;TouringMonthly.readyFont().then(()=>{if(active)paint()})}else{importRev++;ocrBusy=false;$("saveRecord").disabled=false;if(!home)try{window.dispatchEvent(new Event("touring-monthly-shown"))}catch{}}
 window.scrollTo(0,0);
}
$("periodSwitch").onclick=()=>{location.hash=active?"monthly":"annual"};window.addEventListener("hashchange",route);route();
})();
