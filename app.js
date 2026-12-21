"use strict";
const $=id=>document.getElementById(id), {blank,calculate,normalizeCharging,fuelPriceKey}=MotorCalc;
const fmt=(v,p=0)=>v==null||!Number.isFinite(v)?"—":v.toLocaleString("ko-KR",{maximumFractionDigits:p});
const unit=(v,u,p=0)=>v==null?"—":fmt(v,p)+u;
const money=v=>unit(v,"원");
const has=(obj,k)=>obj[k]!==undefined&&obj[k]!==null&&obj[k]!=="";
const DB="motorlog-v1";let storage={drafts:{},records:{},mode:"ev",siteTheme:"dark",siteFontSize:"100",logoUploads:{}},mode="ev",s,photo=null,photoRev=0,toastTimer;
try{const saved=JSON.parse(localStorage.getItem(DB));if(saved&&saved.drafts&&saved.records)storage=saved}catch{}
storage.logoUploads=storage.logoUploads||{};mode=storage.mode==="ice"?"ice":"ev";s=Object.assign(blank(mode),storage.drafts[mode]||{});
function persist(){storage.mode=mode;storage.drafts[mode]=s;try{localStorage.setItem(DB,JSON.stringify(storage));return true}catch{document.querySelector(".local").textContent="저장 불가";return false}}
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2800)}
const drive=[["odo","총 누적 주행거리 (km)"],["distance","이번 달 주행거리 (km)"],["prevDistance","전월 주행거리 (km)"],["idle","미운행 일수"]];

function fuelKey(){return fuelPriceKey(s.fuelType)}
function fuelName(){return s.fuelType==="lpg"?"LPG":s.fuelType==="diesel"?"경유":"휘발유"}
function showFuel(){
 $("fuelTypeLabel").textContent=mode==="ev"?"비교 연료":"전국 평균 유가 조회";
 $("comparePriceField").hidden=mode!=="ev";$("gasPrice").disabled=mode!=="ev";
 $("fuelCompare").classList.toggle("ice-fuel",mode!=="ev");
 $("fuelType").value=s.fuelType;
 $("gasPrice").value=s[fuelKey()];
 updatePriceLabel();
}
function updatePriceLabel(){
 const hosted=location.protocol==="https:"||location.protocol==="http:";
 const {date,source,value,available,today,success}=FuelStatus.status(window.OPINET_DATA,s.fuelType,Date.now(),hosted);
 $("avgFuel").textContent=fuelName()+" 전국 평균  "+(available?unit(value,"원/L",2):"조회 불가");
 $("priceSource").hidden=!available||source!=="fazr";
 $("avgDate").textContent=available?date.replace(/(\d{4})(\d{2})(\d{2})/,"$1.$2.$3")+" 기준":"기준일 미확인";
 $("applyFuel").disabled=!available;
 $("applyFuel").textContent=mode==="ice"?"주유 단가에 적용":available&&date!==today?"표시된 가격 적용":"평균가 적용";
 $("priceUpdated").textContent=success!==null?"마지막 정상 갱신 "+FuelStatus.formatTime(success):"마지막 정상 갱신 시간 미확인";
 $("priceUpdated").hidden=!hosted&&success===null;
}
async function reloadFuelData(manual=false){
 if(location.protocol!=="https:"&&location.protocol!=="http:")return;
 let received=false;
 try{
  const url=new URL("fuel-data.js",location.href);
  if(manual)url.searchParams.set("refresh",String(Date.now()));
  const response=await fetch(url,{cache:"no-store"});
  if(response.ok){const next=FuelStatus.parse(await response.text());if(FuelStatus.accept(window.OPINET_DATA,next)){window.OPINET_DATA=next;received=true}}
 }catch{}
 updatePriceLabel();
 if(manual){const d=FuelStatus.status(window.OPINET_DATA,s.fuelType,Date.now(),true);toast(!received?"최신 유가를 불러오지 못했습니다.":d.available&&d.date===d.today?"오늘 날짜의 전국 평균가를 확인했습니다.":"오늘 가격이 아직 반영되지 않았습니다.")}
}
$("refreshFuel").hidden=!/^https?:$/.test(location.protocol);
$("refreshFuel").onclick=async()=>{const b=$("refreshFuel");if(b.disabled)return;b.disabled=true;b.textContent="조회 중…";try{await reloadFuelData(true)}finally{b.disabled=false;b.textContent="유가 갱신"}};
document.addEventListener("visibilitychange",()=>{if(!document.hidden){updatePriceLabel();reloadFuelData()}});
setInterval(updatePriceLabel,60000);
setInterval(reloadFuelData,600000);
$("fuelType").onchange=()=>{s.fuelType=$("fuelType").value;showFuel();render()};
$("gasPrice").oninput=()=>{s[fuelKey()]=$("gasPrice").value;render()};
$("applyFuel").onclick=()=>{
 if($("applyFuel").disabled)return;
 const price=String(window.OPINET_DATA[s.fuelType]);
 if(mode==="ev"){s[fuelKey()]=price;showFuel()}
 else{s.manual.rate=price;$("rate").value=price;toast(fuelName()+" 전국 평균가를 주유 단가에 적용했습니다.")}
 render()
};
function updateOutputSettings(){
 s.reportLayout=ReportLayout.spec(s.reportLayout).id;s.reportScale=ReportLayout.level(s.reportScale);
 $("reportLayout").value=s.reportLayout;
 const select=$("reportScale");select.replaceChildren();
 for(const level of ReportLayout.levels){const {width,height}=ReportLayout.size(s.reportLayout,level);const opt=document.createElement("option");opt.value=level;opt.textContent=width+" × "+height+" px";select.append(opt)}
 select.value=s.reportScale
}
$("reportLayout").onchange=()=>{s.reportLayout=$("reportLayout").value;updateOutputSettings();render()};
$("reportScale").onchange=()=>{s.reportScale=$("reportScale").value;render()};
$("design").onchange=()=>{s.design=$("design").value;render()};
$("toggleColors").onclick=()=>{
 const panel=$("colorDetails"),btn=$("toggleColors");
 panel.hidden=!panel.hidden;
 btn.setAttribute("aria-expanded",String(!panel.hidden));
 btn.textContent=panel.hidden?"상세 색상 설정":"상세 설정 닫기";
};

function field(parent,key,label,placeholder="",manual=false,step="any"){
 const wrap=document.createElement("label");wrap.className="field";wrap.dataset.key=key;
 const title=document.createElement("span");title.textContent=label;wrap.append(title);
 const row=document.createElement("div");row.className="control";
 const input=document.createElement("input");input.id=key;input.type="number";input.step=step;input.inputMode="decimal";if(key!=="delta")input.min="0";input.placeholder=placeholder;
 if(manual){input.value=s.manual[key]??"";const reset=document.createElement("button");reset.type="button";reset.className="reset";reset.textContent="↺";reset.title=label+" 자동값 복원";reset.setAttribute("aria-label",reset.title);reset.onclick=()=>{delete s.manual[key];input.value="";render()};row.append(input,reset);const tag=document.createElement("small");tag.id="tag-"+key;wrap.append(row,tag);input.oninput=()=>{if(input.value==="")delete s.manual[key];else s.manual[key]=input.value;render()};input.onblur=()=>render()}
 else{input.value=s[key]??"";row.append(input);wrap.append(row);input.oninput=()=>{s[key]=input.value;render()}}
 $(parent).append(wrap)
}
function build(){
 s=normalizeCharging(s);
 const ev=mode==="ev", q=ev?"kWh":"L", e=ev?"충전":"주유", eff=ev?"전비":"연비";
 for(const id of ["driveFields","energyFields","energyCalc","expenseFields","fixedFields","derived"])$(id).replaceChildren();
 document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.mode===mode));
 $("netBasis").hidden=ev;$("net").disabled=ev;
 $("energyHeading").textContent=e+" 기록";$("energyUnit").textContent=q;$("effMetricLabel").textContent="평균 "+eff;
 for(const a of drive)field("driveFields",...a);

 // Keep the distance of older records that relied on two odometer readings.
 if(!has(s,"distance")&&has(s,"odo")&&has(s,"prevOdo")&&Number(s.odo)>=Number(s.prevOdo))s.distance=String(Number(s.odo)-Number(s.prevOdo));
 delete s.prevOdo;
 $("design").value=s.design;
 showFuel();updateOutputSettings();

 field("energyFields","fee",e+"비 (원)");if(ev)field("energyFields","range","남은 주행가능 거리 (km)");
 field("energyCalc","quantity","총 "+e+"량 ("+q+")","자동 계산",true);field("energyCalc","rate","평균 "+e+" 단가 (원/"+q+")","자동 계산",true);

 field("expenseFields","toll","하이패스 / 통행료 (원)");field("expenseFields","points","사용한 포인트 또는 할인 금액 (원)");field("fixedFields","installment","차량 할부금 (원)");field("fixedFields","insurance","자동차 보험료 (원)");
 field("fixedFields","carTax","자동차세 (원)");field("fixedFields","fine","과태료 (원)");
 const defs=[["days","해당 월 일수"],["avg","하루 평균 주행거리 (km)"],["delta","전월 대비 (km)"],["eff","평균 "+eff+" (km/"+q+")"]];
 if(ev)defs.push(["rangeEff","남은 거리 반영 전비 (km/kWh)"],["gasEq","전비를 연비로 환산 시 (km/L)"],["gasRange","남은 거리 반영 환산 연비 (km/L)"]);
 defs.push(["total","유지비 총합 (원)"]);for(const [k,l] of defs)field("derived",k,l,"자동 계산",true);
 for(const k of ["month","vehicle","vehicleSpec","deliveryDate","manufacturer","avgBasis","net"])$(k).value=s[k]??"";
 $("vehicle").placeholder=ev?"예: 아이오닉 6":"예: 아반떼";
 drawExpenses();drawHistory();buildColors();loadManufacturer();render()
}
function drawExpenses(){drawRows("extras","기타 유지비","엔진 오일 등");drawRows("otherCosts","추가 비용","주차장 임대료 등")}
function drawRows(key,label,example){const root=$(key);root.replaceChildren();s[key].forEach((ex,i)=>{
 const row=document.createElement("div");row.className="expense";const name=document.createElement("input"),amount=document.createElement("input"),del=document.createElement("button");
 name.placeholder="항목 이름 (예: "+example+")";name.setAttribute("aria-label",label+" 항목 이름");name.maxLength=40;name.value=ex.name;
 amount.type="number";amount.min=0;amount.step="any";amount.placeholder="금액 (원)";amount.setAttribute("aria-label",label+" 금액");amount.value=ex.amount;
 name.oninput=()=>{ex.name=name.value;render()};amount.oninput=()=>{ex.amount=amount.value;render()};
 del.type="button";del.className="remove";del.textContent="×";del.setAttribute("aria-label",label+" 삭제");del.onclick=()=>{s[key].splice(i,1);drawExpenses();render()};row.append(name,amount,del);root.append(row)
})}
function clearPhoto(){photoRev++;photo=null;$("photo").value=""}
function render(){

 const v=calculate(s);
 document.querySelector('[data-key="fee"] > span').textContent=(v.ev?"충전비":"주유비")+(!v.ev&&s.net==="net"?" · 차감 후 실결제액 (원)":" · 차감 전 금액 (원)");
 $("grossAmount").textContent=money(v.gross);
 $("discountAmount").textContent=(v.points?"− ":"")+money(v.points);
 $("paidAmount").textContent=money(v.paid);
 $("costTotal").textContent=v.fixedTotal===null?"":"추가 비용 "+money(v.fixedTotal)+"  ·  차량 총비용 "+money(v.grandTotal);

 for(const k of Object.keys(v.auto)){const input=$(k),tag=$("tag-"+k);if(!input||!tag)continue;const manual=has(s.manual,k), p=["days","total"].includes(k)?0:2;
 if(!manual&&document.activeElement!==input)input.value=v.auto[k]===null?"":Number(v.auto[k].toFixed(p));
 tag.textContent=manual?"직접 입력 · 자동 "+fmt(v.auto[k],p):v.auto[k]===null?"계산값 없음":"자동 계산";input.closest(".field").classList.toggle("manual",manual);input.nextElementSibling.disabled=!manual}
 function metric(id,val,suffix,p=0){const el=$(id);el.replaceChildren(document.createTextNode(fmt(val,p)));if(val!==null){const span=document.createElement("span");span.textContent=suffix;el.append(span)}}
 metric("totalMetric",v.total,"원");metric("distanceMetric",v.distance,"km",1);metric("effMetric",v.eff,v.ev?"km/kWh":"km/L",2);metric("costMetric",v.perKm,"원/km",1);
 $("deltaMetric").textContent=v.delta===null?"전월 주행거리 입력 시 비교":v.delta===0?"전월 대비 변동 없음":"전월 대비 "+fmt(Math.abs(v.delta),1)+"km "+(v.delta>0?"증가":"감소");
 $("effSub").textContent=has(s.manual,"eff")?"직접 입력한 값":v.estimated?(v.ev?"충전량":"주유량")+" 기준 추정":"주행거리 및 "+(v.ev?"충전량":"주유량")+" 기준";
 $("totalSub").textContent=has(s.manual,"total")?"직접 수정한 유지비 총합":"실결제액 + 통행료 + 기타 유지비";
 const incomplete=v.distance===null||v.fee===null||v.quantity===null||!s.month;
 $("status").textContent=[...v.errors,...v.notes,...(logoLoading?["제조사 로고를 불러오는 중입니다."]:[]),...(incomplete?["비어 있는 항목은 —로 표시됩니다."+(v.errors.length===0&&!logoLoading?" 이미지 저장이 가능합니다.":"")]:[])].join("\n");$("export").disabled=v.errors.length>0||logoLoading;if($("annualPage").hidden)$("saveRecord").disabled=v.errors.length>0||!s.month;
 paint(v);paintManufacturer();persist()
}
for(const k of ["month","vehicle","vehicleSpec","deliveryDate","manufacturer","avgBasis","net"])$(k).addEventListener("input",()=>{if(k==="net"&&mode==="ev")return;s[k]=$(k).value;if(k==="manufacturer")loadManufacturer();render()});
document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{if(b.dataset.mode===mode)return;persist();mode=b.dataset.mode;s=Object.assign(blank(mode),storage.drafts[mode]||{});clearPhoto();build()});
$("addCost").onclick=()=>{s.otherCosts.push({name:"",amount:""});drawExpenses();render();$("otherCosts").lastElementChild.firstElementChild.focus()};
$("addExpense").onclick=()=>{s.extras.push({name:"",amount:""});drawExpenses();render()};
$("resetCalc").onclick=()=>{const keep={};for(const k of ["quantity","rate"])if(has(s.manual,k))keep[k]=s.manual[k];s.manual=keep;build();toast("자동 계산값을 복원했습니다.")};
$("example").onclick=()=>{if(!confirm("현재 입력값을 예시 데이터로 바꿀까요?"))return;clearPhoto();s=Object.assign(blank(mode),{month:"2026-12",vehicle:mode==="ev"?"아이오닉 6":"코나",manufacturer:"hyundai",reportColors:s.reportColors,design:s.design,reportLayout:s.reportLayout,reportScale:s.reportScale,odo:"43000",distance:"1100",prevDistance:"1400",idle:"1",fee:mode==="ev"?"51392":"130000",range:"291",gasPrice:"1832",toll:"21411",points:"10000",extras:[{name:"타이어 교체",amount:"25000"}],manual:{rate:mode==="ev"?"295":"1800"}});build();toast("12월 예시를 불러왔습니다.")};
$("new").onclick=()=>{if(!confirm("현재 작성 중인 정산을 초기화할까요? 저장한 정산은 유지됩니다."))return;s={...blank(mode),reportColors:s.reportColors,design:s.design,reportLayout:s.reportLayout,reportScale:s.reportScale};clearPhoto();build()};
$("saveRecord").onclick=()=>{const key=mode+"|"+s.month+"|"+(s.vehicle.trim()||"차량");storage.records[key]=JSON.parse(JSON.stringify(s));if(persist()){drawHistory();toast("정산을 브라우저에 저장했습니다.")}else toast("브라우저 저장에 실패했습니다.")};
function drawHistory(){const list=$("history");list.replaceChildren();const entries=Object.entries(storage.records).sort((a,b)=>b[1].month.localeCompare(a[1].month));if(!entries.length){list.textContent="저장된 정산이 없습니다.";return}for(const [key,item] of entries){const b=document.createElement("button");b.textContent=item.month+" · "+(item.vehicle||"차량")+" · "+(item.mode==="ev"?"EV":"내연/HEV");b.onclick=()=>{if(!confirm("저장된 정산을 불러올까요? 현재 작성 중인 입력은 교체됩니다."))return;persist();mode=item.mode;s=Object.assign(blank(mode),JSON.parse(JSON.stringify(item)));clearPhoto();build();toast("저장한 정산을 불러왔습니다.")};list.append(b)}}
$("photo").onchange=async()=>{const f=$("photo").files[0];if(!f)return;const rev=++photoRev,url=URL.createObjectURL(f);try{const img=new Image();img.src=url;await img.decode();if(rev===photoRev){photo=img;render()}}catch{toast("사진을 읽을 수 없습니다.")}finally{URL.revokeObjectURL(url)}};
$("removePhoto").onclick=()=>{clearPhoto();render()};
const imageFormats={jpeg:"image/jpeg",png:"image/png",webp:"image/webp"};
async function readyReportFont(){
 try{const faces=await document.fonts.load("700 28px Nexon","차량 유지비 정산 0123456789");return faces.length>0&&faces.every(face=>face.status==="loaded")}catch{return false}
}
$("imageFormat").value=Object.hasOwn(imageFormats,storage.imageFormat)?storage.imageFormat:"png";
$("imageFormat").onchange=()=>{storage.imageFormat=$("imageFormat").value;persist()};
$("export").onclick=async()=>{
 const ext=$("imageFormat").value,mime=imageFormats[ext];
 const filename=(s.vehicle||"차량").replace(/[\\/:*?"<>|]/g,"_")+"_"+(s.month||"월간")+"_유지비."+ext;
 if(!mime)return;
 if(!await readyReportFont()){toast("넥슨 글꼴을 불러오지 못했습니다. 새로고침 후 다시 시도하세요.");return}
 if($("export").disabled)return;
 render();
 try{
  const metadata={month:s.month,mode:s.mode,vehicle:s.vehicle,manufacturer:s.manufacturer,row:AnnualCalc.fromMonthly(s,calculate)};
  $("report").toBlob(async blob=>{
   if(!blob||blob.type!==mime){toast("선택한 이미지 형식으로 저장할 수 없습니다.");return}
   let output=blob;try{output=new Blob([TouringReportData.attach(await blob.arrayBuffer(),metadata)],{type:mime})}catch{}
   const a=document.createElement("a"),url=URL.createObjectURL(output);
   a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
  },mime,.95)
 }catch{toast("이미지 저장 실패")}
};
const brandSelect=$("manufacturer");
for(const [id,label] of MANUFACTURERS){const opt=document.createElement("option");opt.value=id;opt.textContent=label;brandSelect.append(opt)}
function setSiteTheme(theme){storage.siteTheme=theme==="light"?"light":"dark";document.documentElement.dataset.theme=storage.siteTheme;const dark=storage.siteTheme==="dark";$("siteTheme").textContent=dark?"☀ 라이트 모드":"☾ 다크 모드";$("siteTheme").setAttribute("aria-pressed",String(dark));$("siteTheme").setAttribute("aria-label",dark?"라이트 모드로 전환":"다크 모드로 전환");paintManufacturer();persist()}
$("siteTheme").onclick=()=>setSiteTheme(storage.siteTheme==="dark"?"light":"dark");
function setSiteFontSize(value,save=true){
 const allowed=["90","100","110","120","130"],size=allowed.includes(String(value))?String(value):"100";
 storage.siteFontSize=size;
 document.documentElement.dataset.fontSize=size;
 document.documentElement.style.setProperty("--ui-font-scale",String(Number(size)/100));
 $("siteFontSize").value=size;
 if(save)persist();
}
$("siteFontSize").onchange=()=>setSiteFontSize($("siteFontSize").value);
function settings(){if(!s.reportColors||!s.reportColors.colors)s.reportColors={preset:"default",colors:{}};return s.reportColors}
function buildColors(){
 const roots=$("colorFields"),select=$("reportPreset");roots.replaceChildren();select.replaceChildren();for(const [id,preset] of Object.entries(REPORT_PRESETS)){const opt=document.createElement("option");opt.value=id;opt.textContent=preset.name;select.append(opt)}if(!REPORT_PRESETS[settings().preset])settings().preset="default";select.value=settings().preset;updateSwatches();
 for(const [heading,items] of REPORT_COLOR_GROUPS){
  const group=document.createElement("details");group.className="color-group";const summary=document.createElement("summary");summary.textContent=heading;group.append(summary);const grid=document.createElement("div");grid.className="color-grid";
  for(const [key,label] of items){
   const field=document.createElement("div");field.className="color-field";const lab=document.createElement("label");lab.htmlFor="color-"+key;lab.textContent=label;
   const input=document.createElement("input");input.type="color";input.id="color-"+key;input.title=label;input.value=reportPalette(settings())[key];input.dataset.colorKey=key;
   const reset=document.createElement("button");reset.type="button";reset.textContent="↺";reset.title=label+" 기본색 복원";reset.setAttribute("aria-label",reset.title);reset.disabled=!has(settings().colors,key);
   input.oninput=()=>{settings().colors[key]=input.value;syncColorFields();render()};
   reset.onclick=()=>{delete settings().colors[key];syncColorFields();render()};field.append(lab,input,reset);grid.append(field)
  }
  group.append(grid);roots.append(group);
 }
}
function updateSwatches(){const p=reportPalette(settings()),root=$("paletteSwatches");root.replaceChildren();for(const [key,label] of [["bg","배경"],["panel","카드"],["totalBg","총합 카드"],["accent","강조"]]){const swatch=document.createElement("span");swatch.style.backgroundColor=p[key];swatch.title=label+" "+p[key];root.append(swatch)}}
function syncColorFields(){const p=reportPalette(settings());updateSwatches();for(const input of document.querySelectorAll("[data-color-key]")){const key=input.dataset.colorKey;input.value=p[key];input.nextElementSibling.disabled=!has(settings().colors,key)}}
$("reportPreset").onchange=()=>{s.reportColors={preset:$("reportPreset").value,colors:{}};syncColorFields();render()};
$("resetColors").onclick=()=>{s.reportColors={preset:settings().preset,colors:{}};syncColorFields();render();toast("선택한 프리셋의 기본색으로 복원했습니다.")};
let logoMask=null,logoLoading=false,logoRevision=0,logoCache=new Map();
function selectedBrand(){return MANUFACTURERS.find(b=>b[0]===s.manufacturer)}
function imageFrom(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error("이미지를 읽을 수 없습니다."));img.src=src})}
async function makeMask(src,brandId=""){
 const img=await imageFrom(src),w=img.naturalWidth,originalHeight=img.naturalHeight;if(!w||!originalHeight)throw Error("이미지 크기를 확인하세요.");
 // The supplied Chevrolet source has its separate wordmark below the bowtie (row 1453).
 // Only the upper emblem area is rendered, retaining the original file in the source archive.
 const h=brandId==="chevrolet"?Math.round(originalHeight*1340/1793):originalHeight;
 const max=960,scale=Math.min(max/w,max/h,1),c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
 const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0,w,h,0,0,c.width,c.height);const data=x.getImageData(0,0,c.width,c.height);const pixels=data.data;
 let transparent=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]<245)transparent++;
 const corners=[0,(c.width-1)*4,(c.height-1)*c.width*4,(c.width*c.height-1)*4];const light=corners.reduce((a,i)=>a+pixels[i]+pixels[i+1]+pixels[i+2],0)/(corners.length*3)>128;
 let left=c.width,top=c.height,right=-1,bottom=-1;
 for(let i=0;i<pixels.length;i+=4){let a=pixels[i+3];if(brandId){
    // Supplied logos are dark or colored graphics on transparent/white backgrounds.
    // Retain light negative spaces (notably the BMW quartered roundel) instead of filling the entire silhouette.
    const ink=255-Math.min(pixels[i],pixels[i+1],pixels[i+2]);a=Math.round(a*Math.max(0,Math.min(1,(ink-5)/95)));
   }else if(transparent<pixels.length/4*.005){const lum=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];a=Math.round(a*(light?255-lum:lum)/255);if(a<8)a=0}
 pixels[i]=pixels[i+1]=pixels[i+2]=255;pixels[i+3]=a;if(a>10){const q=i/4,px=q%c.width,py=Math.floor(q/c.width);left=Math.min(left,px);top=Math.min(top,py);right=Math.max(right,px);bottom=Math.max(bottom,py)}}
 if(right<left||bottom<top)throw Error("로고에서 표시할 수 있는 모양이 없습니다.");
 x.putImageData(data,0,0);const out=document.createElement("canvas");out.width=right-left+1;out.height=bottom-top+1;out.getContext("2d").drawImage(c,left,top,out.width,out.height,0,0,out.width,out.height);
 return out.toDataURL("image/png")
}
async function loadManufacturer(){
 const rev=++logoRevision,b=selectedBrand();logoMask=null;logoLoading=false;$("logoActions").hidden=!b;$("removeLogo").disabled=!b||!storage.logoUploads[b[0]];$("logoStatus").textContent=b?"로고 로딩 중":"제조사 선택";paintManufacturer();
 if(!b)return;
 const [id,label]=b,custom=storage.logoUploads[id],original=window.TOURING_LOGOS?.[id],src=custom||original;
 if(!src){$("logoStatus").textContent="미등록 · 제조사 이름 표시";return}
 logoLoading=true;try{
  const key=id+"|"+src;let img=logoCache.get(key);if(!img){img=await imageFrom(custom?src:await makeMask(src,id));logoCache.set(key,img)}
  if(rev!==logoRevision)return;logoLoading=false;logoMask=img;$("logoStatus").textContent=custom?"등록한 단색 로고":"";render()
 }catch{if(rev===logoRevision){logoLoading=false;$("logoStatus").textContent="이미지 오류 · 제조사 이름 표시";render()}}
}
function drawLogo(ctx,img,x,y,w,h,color){
 if(!img)return false;const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight),aw=Math.max(1,Math.round(img.naturalWidth*scale)),ah=Math.max(1,Math.round(img.naturalHeight*scale)),density=Math.max(1,Math.hypot(ctx.getTransform().a,ctx.getTransform().b)),temp=document.createElement("canvas");temp.width=Math.ceil(aw*density);temp.height=Math.ceil(ah*density);const tc=temp.getContext("2d");tc.drawImage(img,0,0,temp.width,temp.height);tc.globalCompositeOperation="source-in";tc.fillStyle=color;tc.fillRect(0,0,temp.width,temp.height);ctx.drawImage(temp,x+(w-aw)/2,y+(h-ah)/2,aw,ah);return true
}
function paintManufacturer(){
 const c=$("manufacturerPreview"),ctx=c.getContext("2d"),b=selectedBrand();ctx.clearRect(0,0,c.width,c.height);if(!b)return;
 const color=document.documentElement.dataset.theme==="dark"?"#f4f7f4":"#23343c";if(!drawLogo(ctx,logoMask,8,8,c.width-16,c.height-16,color)){ctx.fillStyle=color;ctx.font="700 34px Malgun Gothic, sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(b[2],c.width/2,c.height/2,c.width-20)}
}
$("logoUpload").onchange=async()=>{const file=$("logoUpload").files[0],b=selectedBrand();$("logoUpload").value="";if(!file||!b)return;
 if(file.size>10*1024*1024){toast("10MB 미만의 로고 이미지를 선택하세요.");return}
 try{const data=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.onerror=reject;fr.readAsDataURL(file)});storage.logoUploads[b[0]]=await makeMask(data);persist();loadManufacturer();render();toast("제조사 로고를 등록했습니다.")}catch(e){toast(e.message||"이미지를 열지 못했습니다.")}
};
$("removeLogo").onclick=()=>{const b=selectedBrand();if(!b)return;delete storage.logoUploads[b[0]];persist();loadManufacturer();render()};
const canvas=$("report"),ctx=canvas.getContext("2d");
function paint(v){
 const extraRows=v.extras.filter(x=>x.amount>0),hasFixed=v.fixedTotal!==null,detail=Boolean(s.vehicleSpec||s.deliveryDate),topAdd=detail?68:0,extraHeight=Math.max(0,Math.ceil((extraRows.length+2)/3)-2)*48,fixedHeight=hasFixed?128+Math.ceil(v.fixedRows.length/2)*44:0;
 const landscape=s.reportLayout==="landscape", W=landscape?1920:1200;
 const e=v.ev?"충전":"주유";
 const entries=[["paid",e+" 실결제",money(v.paid)],["toll","통행료",money(v.toll)],...extraRows.map(x=>["extra",x.name,money(x.amount)])];
 const wideEntryY=v.points>0?568:483;
 const naturalWideBottom=wideEntryY+(entries.length-1)*40+30+(hasFixed?84+40*v.fixedRows.length:0)+48;
 const splitExpenses=extraRows.length>0&&naturalWideBottom>1080;
 const wideEntries=splitExpenses?entries.slice(0,2):entries;
 const wideFixedY=wideEntryY+(wideEntries.length-1)*40+30;
 const wideFixedCols=v.fixedRows.length>6?2:1;
 const wideFixedHeight=hasFixed?84+40*Math.ceil(v.fixedRows.length/wideFixedCols):0;
 const extraCols=extraRows.length>5?2:1;
 const wideExtraBottom=splitExpenses?864+(Math.ceil(extraRows.length/extraCols)-1)*38+48:0;
 const H=(landscape?Math.max(1080,wideFixedY+wideFixedHeight+48,wideExtraBottom):1440+extraHeight+fixedHeight)+topAdd;
 const output=ReportLayout.fit(s.reportLayout,s.reportScale,H),{width,height,scale,logicalWidth,logicalHeight,offsetX,offsetY}=output;
 if(canvas.width!==width)canvas.width=width;
 if(canvas.height!==height)canvas.height=height;
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
 ctx.setTransform(scale,0,0,scale,0,0);
 document.querySelector(".footnote span:last-child").textContent="리포트 "+width+" × "+height+" px";
 const ev=v.ev,q=ev?"kWh":"L",eff=ev?"전비":"연비",p=reportPalette(settings());
 const dash=s.design==="skeuo"?dashboard(ctx,p,txt):null;
 function box(x,y,w,h,c,r=24){if(dash)return dash.bezel(x,y,w,h,c,r);ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
 function txt(t,x,y,size=26,color=p.text,align="left",max=1200){ctx.textAlign=align;ctx.textBaseline="alphabetic";ctx.fillStyle=color;ctx.font="700 "+size+"px Nexon, Malgun Gothic, sans-serif";ctx.fillText(String(t),x,y,max)}
 function line(x,y,w){if(dash)return dash.rule(x,y,w);ctx.fillStyle=p.line;ctx.fillRect(x,y,w,2)}
 ctx.fillStyle=p.bg;ctx.fillRect(0,0,logicalWidth,logicalHeight);dash?.skin(logicalHeight,logicalWidth);
 ctx.save();ctx.translate(offsetX,offsetY);
 const m=/^(\d+)-(\d+)$/.exec(s.month);const date=m?m[1]+"년 "+Number(m[2])+"월":"월간";
 txt("TOURING LOG",52,63,24,p.accent);txt(ev?"EV":"내연/HEV",W-52,63,24,p.muted,"right");
 const brand=selectedBrand(),brandW=brand?222:0;txt(date+" 차량 유지비 정산",52,128,49,p.title,"left",W-104-brandW);
 txt(s.vehicle||"차량 이름 미입력",54,176,30,p.subtitle,"left",W-108-brandW);
 if(brand){if(!drawLogo(ctx,logoMask,W-262,84,210,94,p.logo))txt(brand[2],W-52,143,27,p.logo,"right",200)}
 if(detail){txt(s.vehicleSpec||"",54,219,24,p.subtitle,"left",W-108);if(s.deliveryDate)txt("출고일  "+s.deliveryDate,54,250,22,p.subtitle,"left",1092)}
 const tiles=[["distance","월 주행거리",unit(v.distance," km",1)],["eff","평균 "+eff,unit(v.eff," km/"+q,2)],["odo","누적 주행거리",unit(v.odo," km",1)]];
 const del=v.delta===null?"—":v.delta===0?"변동 없음":unit(Math.abs(v.delta),"km",1)+(v.delta>0?" 증가":" 감소");
 const energyRows=[
  ["fee",e+"비 · 차감 전",money(v.gross)],
  ["quantity","총 "+e+"량",unit(v.quantity," "+q,2)],
  ["rate","평균 단가",unit(v.rate,"원/"+q,2)]
 ];
 if(ev)energyRows.push(
  ["rangeEff",v.range===null?"남은 거리 반영 전비":"남은 "+unit(v.range,"km",1)+" 반영 전비",unit(v.rangeEff," km/kWh",2),true],
  ["gasEq","전비를 연비로 환산 시",unit(v.gasEq," km/L",2),true],
  ["gasRange","남은 거리 반영 환산",unit(v.gasRange," km/L",2),true],
  ["gasPrice","비교용 "+fuelName()+" 단가",unit(v.gasPrice,"원/L",2),true]
 );
 function picture(x,y,w,h){
  box(x,y,w,h,p.photoBg);
  if(photo){
   ctx.save();ctx.beginPath();const inset=dash?8:0;
   ctx.roundRect(x+inset,y+inset,w-inset*2,h-inset*2,24-inset);ctx.clip();
   const ratio=Math.min((w-inset*2)/photo.width,(h-inset*2)/photo.height),pw=photo.width*ratio,ph=photo.height*ratio;
   ctx.drawImage(photo,x+(w-pw)/2,y+(h-ph)/2,pw,ph);ctx.restore()
  }else if(brand){
   if(!drawLogo(ctx,logoMask,x+70,y+70,w-140,h-140,p.photoLogo))txt(brand[2],x+w/2,y+h/2+12,46,p.photoLogo,"center",w-90)
  }else{
   txt("주행 요약",x+w/2,y+h/2-10,32,p.photoText,"center");txt("사진 없음",x+w/2,y+h/2+34,22,p.photoText,"center")
  }
 }
 function drawLandscape(){
  const left=52,leftEnd=642,center=670,cw=576,right=1274,end=1868;
  box(48,207,780,168,p.totalBg);
  txt("이번 달 유지비 총합"+(has(s.manual,"total")?" · 수정값":""),80,255,28,p.totalLabel);
  txt(money(v.total),80,334,68,p.totalValue,"left",dash?420:700);
  dash?.gauge(v,48,207,780,168);
  tiles.forEach(([key,label,value],i)=>{
   const x=844+i*348;box(x,207,332,168,p[key+"Bg"]);
   txt(label,x+24,253,23,p.cardLabel);
   if(dash)dash.counter(x,key,value,282,332);else txt(value,x+24,326,39,p[key],"left",284)
  });
  line(left,399,1816);
  txt("주행 기록",left,443,32,p.driveHeading);
  txt("전월 대비  "+del,left,483,25,p.delta,"left",282);
  txt("하루 평균"+(s.avgBasis==="active"?" (운행일)":"")+"  "+unit(v.avg,"km",1),leftEnd,483,25,p.avg,"right",298);
  txt("미운행 "+fmt(v.idle)+"일"+(v.days===null?"":" / "+fmt(v.days)+"일"),left,523,24,p.idle,"left",282);
  txt("1km당 "+unit(v.perKm,"원",1),leftEnd,523,24,p.perKm,"right",298);
  line(left,546,leftEnd-left);
  txt(e+" 기록",left,587,32,p.energyHeading);
  energyRows.forEach(([key,label,value,sub],i)=>{
   const y=633+i*45;txt(label,left,y,sub?22:25,p.muted,"left",292);txt(value,leftEnd,y,sub?24:28,p[key]||p.text,"right",278)
  });
  if(v.estimated)txt("※ "+e+"량 기준 추정 "+eff,left,633+energyRows.length*45,20,p.muted,"left",590);
  txt("주행 요약",center,443,32,p.driveHeading);
  picture(center,468,cw,splitExpenses?310:Math.min(640,H-topAdd-516));
  if(splitExpenses){
   txt("기타 유지비",center,823,29,p.expenseHeading);
   const cell=cw/extraCols;
   extraRows.forEach((item,i)=>{const x=center+(i%extraCols)*cell,y=864+Math.floor(i/extraCols)*38;txt(item.name,x,y,23,p.muted,"left",cell*.50-10);txt(money(item.amount),x+cell-12,y,24,p.extra,"right",cell*.47-8)})
  }
  txt("실제 지출 내역",right,443,32,p.expenseHeading);
  if(v.points>0){
   txt("차감 전 "+e+"비",right,480,22,p.muted,"left",300);txt(money(v.gross),end,480,25,p.fee,"right",270);
   txt("포인트·할인",right,515,22,p.muted,"left",300);txt("− "+money(v.points),end,515,25,p.points,"right",270);
   line(right,532,end-right)
  }
  wideEntries.forEach(([key,label,value],i)=>{
   const y=wideEntryY+i*40;
   txt(label,right,y,24,p.muted,"left",300);txt(value,end,y,26,p[key]||p.text,"right",270)
  });
  if(hasFixed){
   box(right,wideFixedY,end-right,wideFixedHeight,p.totalBg);
   v.fixedRows.forEach(([name,value],i)=>{
    const cell=(end-right-50)/wideFixedCols,x=right+25+(i%wideFixedCols)*cell,y=wideFixedY+40+Math.floor(i/wideFixedCols)*40;
    txt(name,x,y,23,p.fixed,"left",cell*.52-8);txt(money(value),x+cell-8,y,25,p.fixed,"right",cell*.45-5)
   });
   const y=wideFixedY+wideFixedHeight-25;
   txt("유지비 포함 차량 총비용",right+25,y,24,p.totalLabel,"left",280);
   txt(money(v.grandTotal),end-25,y+3,41,p.grandTotal,"right",255)
  }
 }
 ctx.save();ctx.translate(0,topAdd);
 if(landscape){drawLandscape();ctx.restore();ctx.restore();return}
 box(48,207,1104,193,p.totalBg);txt("이번 달 유지비 총합"+(has(s.manual,"total")?" · 수정값":""),80,258,28,p.totalLabel);txt(money(v.total),80,350,72,p.totalValue,"left",dash?555:1050);dash?.gauge(v);

 tiles.forEach(([key,label,value],i)=>{const x=48+372*i;box(x,420,360,142,p[key+"Bg"]);txt(label,x+24,463,23,p.cardLabel);if(dash)dash.counter(x,key,value);else txt(value,x+24,525,39,p[key],"left",312)});
 txt("주행 기록",52,617,32,p.driveHeading);
 txt("전월 대비  "+del,52,663,27,p.delta);txt("하루 평균"+(s.avgBasis==="active"?" (운행일)":"")+"  "+unit(v.avg,"km",1),1148,663,27,p.avg,"right");
 txt("미운행 "+fmt(v.idle)+"일"+(v.days===null?"":" / "+fmt(v.days)+"일"),52,704,25,p.idle);txt("1km당 "+unit(v.perKm,"원",1),1148,704,25,p.perKm,"right");
 line(52,735,1096);
 const left=52,right=650,rw=498;txt(e+" 기록",left,786,32,p.energyHeading);
 let y=837;
 function stat(key,label,value,sub=false){txt(label,left,y,sub?22:25,p.muted,"left",268);txt(value,602,y,sub?23:27,p[key]||p.text,"right",260);y+=48}
 energyRows.forEach(row=>stat(...row));
 if(v.estimated)txt("※ "+e+"량 기준 추정 "+eff,left,y+2,20,p.muted,"left",550);
 picture(right,770,rw,453);
 const base=1258;line(52,base-12,1096);txt("실제 지출 내역",52,base+29,28,p.expenseHeading);
 if(v.points>0)txt("차감 전 "+money(v.gross)+"  −  포인트·할인 "+money(v.points)+"  =  실결제 "+money(v.paid),1148,base+29,23,p.points,"right",790);
 entries.forEach(([key,label,val],i)=>{const col=i%3,row=Math.floor(i/3),x=52+col*372,Y=base+75+row*48;txt(label,x,Y,21,p.muted,"left",166);txt(val,x+343,Y,23,p[key]||p.text,"right",173)});

 if(hasFixed){
  const fy=1408+extraHeight;
  box(48,fy,1104,fixedHeight-25,p.totalBg);
  v.fixedRows.forEach(([name,value],i)=>{
   const x=80+(i%2)*535,Y=fy+48+Math.floor(i/2)*44;
   txt(name,x,Y,24,p.fixed,"left",265);txt(money(value),x+500,Y,25,p.fixed,"right",230)
  });
  const foot=fy+fixedHeight-61;
  txt("유지비 포함 차량 총비용",80,foot,30,p.totalLabel,"left",480);
  txt(money(v.grandTotal),1115,foot+5,48,p.grandTotal,"right",515)
 }

 ctx.restore();ctx.restore()
}
document.documentElement.dataset.theme=storage.siteTheme==="light"?"light":"dark";
setSiteFontSize(storage.siteFontSize,false);build();setSiteTheme(storage.siteTheme);readyReportFont().then(()=>render());
window.TouringMonthly={records:()=>Object.values(storage.records),current:()=>({...s}),readyFont:readyReportFont,async logo(id){const custom=storage.logoUploads[id],src=custom||window.TOURING_LOGOS?.[id];if(!src)return null;const key=id+"|"+src;if(!logoCache.has(key))logoCache.set(key,await imageFrom(custom?src:await makeMask(src,id)));return logoCache.get(key)},drawLogo};
window.addEventListener("touring-monthly-shown",render);
reloadFuelData();



