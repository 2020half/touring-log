"use strict";
const fs=require("fs"), path=require("path"), https=require("https");
const target=path.join(__dirname,"fuel-data.js");
const kst=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10).replace(/-/g,"");
const price=x=>Number(String(x).replace(/,/g,""));
const validPrice=x=>Number.isFinite(price(x))&&price(x)>0;
function validDate(date){
 date=String(date);
 if(!/^20\d{6}$/.test(date)||date>kst())return false;
 const iso=date.replace(/(\d{4})(\d{2})(\d{2})/,"$1-$2-$3");
 return Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso;
}
function quote(date,gas,diesel,lpg){
 date=String(date);
 if(!validDate(date)||!validPrice(gas)||!validPrice(diesel))return null;
 return {date,gasoline:price(gas),diesel:price(diesel),...(validPrice(lpg)?{lpg:price(lpg)}:{})};
}
function apiPrices(json){
 const rows=JSON.parse(json).RESULT.OIL;
 const g=rows.find(x=>x.PRODCD==="B027"),d=rows.find(x=>x.PRODCD==="D047"),l=rows.find(x=>x.PRODCD==="K015");
 return g&&d&&String(g.TRADE_DT)===String(d.TRADE_DT)?quote(g.TRADE_DT,g.PRICE,d.PRICE,l&&String(l.TRADE_DT)===String(g.TRADE_DT)?l.PRICE:undefined):null;
}
function dailyPrices(html){
 let best=null;
 for(const table of html.match(/<table\b[^>]*>[\s\S]*?<\/table>/gi)||[]){
  let gas=-1,diesel=-1;
  for(const row of table.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)||[]){
   const cells=(row.match(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi)||[]).map(c=>c.replace(/<[^>]*>|&nbsp;|&#160;|\s/gi,""));
   if(cells.includes("보통휘발유")){gas=cells.indexOf("보통휘발유");diesel=cells.indexOf("자동차용경유");continue}
   const dt=/^(\d{4})년(\d{1,2})월(\d{1,2})일$/.exec(cells[0]);
   if(!dt||gas<1||diesel<1)continue;
   const q=quote(dt[1]+dt[2].padStart(2,"0")+dt[3].padStart(2,"0"),cells[gas],cells[diesel]);
   if(q&&(!best||q.date>best.date))best=q;
  }
 }
 return best;
}
function dailyLpgPrice(html){
 let best=null;
 for(const table of html.match(/<table\b[^>]*>[\s\S]*?<\/table>/gi)||[]){
  let column=-1;
  for(const row of table.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)||[]){
   const cells=(row.match(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi)||[]).map(c=>c.replace(/<[^>]*>|&nbsp;|&#160;|\s/gi,""));
   const col=cells.findIndex(c=>/^자동차(?:용)?부탄/.test(c));
   if(col>=1){column=col;continue}
   const dt=/^(\d{2}|\d{4})년(\d{1,2})월(\d{1,2})일$/.exec(cells[0]);
   if(!dt||column<1||!validPrice(cells[column]))continue;
   const date=(dt[1].length===2?"20"+dt[1]:dt[1])+dt[2].padStart(2,"0")+dt[3].padStart(2,"0");
   if(validDate(date)&&(!best||date>best.lpgDate))best={lpg:price(cells[column]),lpgDate:date,lpgSource:"opinet"};
  }
 }
 return best;
}
function publishedPrices(html){
 const text=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,"").replace(/<[^>]+>|&nbsp;|\s/gi,"");
 const date=text.match(/(\d{4}-\d{2}-\d{2})기준한국석유공사오피넷/);
 const prices=text.split("전국평균가격")[1]?.split("지역별")[0];
 const match=prices?.match(/휘발유([\d,.]+)원\/L.{0,32}?경유([\d,.]+)원\/L/);
 if(!date||!match)return null;
 const lpg=prices.match(/LPG([\d,.]+)원\/L/i);
 const data=quote(date[1].replace(/-/g,""),match[1],match[2],lpg?.[1]);
 return data&&{...data,source:"fazr"};
}
function download(url){
 return new Promise((resolve,reject)=>{
  const req=https.get(url,{headers:{"User-Agent":"TouringLog/0.5"}},res=>{
   if(res.statusCode!==200){res.resume();reject(Error("HTTP "+res.statusCode));return}
   const chunks=[];let size=0;
   res.on("data",chunk=>{size+=chunk.length;if(size>3000000){req.destroy(Error("too large"));return}chunks.push(chunk)});
   res.on("error",reject);
   res.on("end",()=>{
    const bytes=Buffer.concat(chunks);
    const utf=bytes.toString("utf8");
    resolve(utf.includes("\uFFFD")?new TextDecoder("euc-kr").decode(bytes):utf);
   });
  });
  const timer=setTimeout(()=>req.destroy(Error("timeout")),10000);
  req.on("close",()=>clearTimeout(timer));
  req.on("error",reject);
 });
}
async function fetchPrices(key,get=download){
 let data=null;
 if(key){
  try{
   const result=apiPrices(await get("https://www.opinet.co.kr/api/avgAllPrice.do?out=json&certkey="+encodeURIComponent(key)));
   if(result?.date===kst())data=result;
  }catch{}
  if(!data)console.warn("오피넷 API 응답을 확인하지 못했습니다. 공개 자료를 조회합니다.");
 }
 if(!data)try{
  const result=publishedPrices(await get("https://fuel.fazr.co.kr/"));
  if(result?.date===kst())data=result;
 }catch{}
 if(!data)data=dailyPrices(await get("https://www.opinet.co.kr/user/dopospdrg/dopOsPdrgSelect.do"));
 if(data&&!validPrice(data.lpg))try{
  const lpg= dailyLpgPrice(await get("https://www.opinet.co.kr/user/dopvsavsel/dopVsAvselSelect.do"));
  if(lpg)data={...data,...lpg};
 }catch{}
 return data;
}
function mergePrices(previous,data){
 const result={...(previous?.date>data.date?previous:data)};
 const candidates=[data,previous].filter(x=>x&&validPrice(x.lpg)&&validDate(x.lpgDate||x.date));
 candidates.sort((a,b)=>(b.lpgDate||b.date).localeCompare(a.lpgDate||a.date));
 if(candidates.length){
  const l=candidates[0];result.lpg=price(l.lpg);result.lpgDate=l.lpgDate||l.date;result.lpgSource=l.lpgSource||l.source||"opinet";
 }
 return result;
}
// Hosted builds only use the official API. All three fuels must be valid before
// updating prices; an unsuccessful attempt updates status metadata only.
const isOfficialPrice=x=>validPrice(x)&&price(x)>=100&&price(x)<=10000;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function safeSnapshot(previous){
 const out={};if(!previous||typeof previous!=="object")return out;
 if(validDate(previous.date)&&isOfficialPrice(previous.gasoline)&&isOfficialPrice(previous.diesel)){
  out.date=previous.date;out.gasoline=price(previous.gasoline);out.diesel=price(previous.diesel);out.source=previous.source==="fazr"?"fazr":"opinet";
 }
 if(validDate(previous.lpgDate||previous.date)&&isOfficialPrice(previous.lpg)){
  out.lpg=price(previous.lpg);out.lpgDate=previous.lpgDate||previous.date;out.lpgSource=(previous.lpgSource||previous.source)==="fazr"?"fazr":"opinet";
 }
 if(typeof previous.lastSuccessAt==="string"&&Number.isFinite(Date.parse(previous.lastSuccessAt)))out.lastSuccessAt=previous.lastSuccessAt;
 return out;
}
function apiSnapshot(raw){
 const rows=JSON.parse(raw).RESULT.OIL;
 if(!Array.isArray(rows))throw Error("invalid-response");
 const g=rows.find(x=>x.PRODCD==="B027"),d=rows.find(x=>x.PRODCD==="D047"),l=rows.find(x=>x.PRODCD==="K015");
 const missing=[!g&&"gasoline",!d&&"diesel",!l&&"lpg"].filter(Boolean);
 if(missing.length)return {reason:"missing-"+missing.join("-")};
 const gd=String(g.TRADE_DT),dd=String(d.TRADE_DT),ld=String(l.TRADE_DT);
 if(!validDate(gd)||!validDate(dd)||!validDate(ld)||gd!==dd)return {reason:"invalid-price-dates"};
 if(![g.PRICE,d.PRICE,l.PRICE].every(isOfficialPrice))return {reason:"invalid-price-values"};
 return {data:{date:gd,gasoline:price(g.PRICE),diesel:price(d.PRICE),lpg:price(l.PRICE),lpgDate:ld}};
}
async function officialRefresh({key,previous,get=download,publicGet,wait=delay,now=()=>new Date(),attempts=3}={}){
 const last=safeSnapshot(previous);
 const fresh=data=>data&&[data.gasoline,data.diesel,data.lpg].every(isOfficialPrice)&&validDate(data.date)&&validDate(data.lpgDate||data.date)&&(!last.date||data.date>=last.date)&&(!last.lpgDate||(data.lpgDate||data.date)>=last.lpgDate);
 const resultData=(data,status)=>{const stamp=now().toISOString();return {...data,source:"opinet",lpgDate:data.lpgDate||data.date,lpgSource:"opinet",lastSuccessAt:stamp,lastAttemptAt:stamp,refreshStatus:status}};
 let reason="missing-secret";
 if(key&&String(key).trim())for(let i=0;i<attempts;i++){
  try{
   reason="connection-error";
   let raw;
   try{raw=await get("https://www.opinet.co.kr/api/avgAllPrice.do?out=json&certkey="+encodeURIComponent(String(key).trim()))}catch(e){
    const msg=String(e?.message||"");
    if(msg==="timeout"||e?.code==="ETIMEDOUT")reason="timeout";
    else if(/^HTTP [1-5]\d\d$/.test(msg))reason="http-"+msg.slice(5);
    else if(e?.code==="ENOTFOUND"||e?.code==="EAI_AGAIN")reason="dns-error";
    else if(e?.code==="ECONNRESET")reason="connection-reset";
    throw Error("download failed");
   }
   reason="invalid-response";
   const parsed=apiSnapshot(raw),result=parsed.data;
   if(!result){reason=parsed.reason;throw Error("Incomplete or invalid API prices")}
   reason="older-price-date";
   if(!fresh(result))throw Error("Older API prices");
   return {ok:true,data:resultData(result,"ok")};
  }catch{
   if(i+1<attempts)await wait(2000*(i+1));
  }
 }
 // The public daily tables are also operated by Opinet. Do not use reposts
 // or mix unverified/older prices into a hosted snapshot.
 if(publicGet)try{
  const [gas,lpg]=await Promise.all([
   publicGet("https://www.opinet.co.kr/user/dopospdrg/dopOsPdrgSelect.do").then(dailyPrices),
   publicGet("https://www.opinet.co.kr/user/dopvsavsel/dopVsAvselSelect.do").then(dailyLpgPrice)
  ]);
  if(gas&&lpg&&fresh({...gas,...lpg}))return {ok:true,reason,data:resultData({...gas,...lpg},"fallback")};
 }catch{}
 // Never log the request URL, key, or API response; they can contain credentials.
 return {ok:false,reason,data:{...last,lastAttemptAt:now().toISOString(),refreshStatus:"error"}};
}
function readPrevious(){try{return JSON.parse(fs.readFileSync(target,"utf8").replace(/^window\.OPINET_DATA\s*=\s*/,"").trim().replace(/;$/,""))}catch{return null}}
function writeSnapshot(data){const temp=target+"."+process.pid+".tmp";fs.writeFileSync(temp,"window.OPINET_DATA = "+JSON.stringify(data)+";\n");fs.renameSync(temp,target)}
async function refresh(){
 if(process.argv.includes("--api-only")){
  const result=await officialRefresh({key:process.env.OPINET_API_KEY,previous:readPrevious(),publicGet:download});
  writeSnapshot(result.data);
  if(!result.ok){console.warn("오피넷 공식 API 갱신 실패 ("+result.reason+") · 마지막 정상 가격을 유지합니다.");process.exitCode=1;return}
  if(result.data.refreshStatus==="fallback")console.warn("오피넷 공식 API 갱신 실패 ("+result.reason+") · 오피넷 공개 일간 통계로 대체했습니다.");
  console.log("오피넷 전국 평균가 기준일 "+result.data.date);return;
 }
 let data=await fetchPrices(process.env.OPINET_API_KEY);
 if(!data)throw Error("price unavailable");
 const previous=readPrevious();
 data=mergePrices(previous,data);
 writeSnapshot(data);
 console.log("오피넷 전국 평균가 기준일 "+data.date);
}
if(require.main===module)refresh().catch(()=>{console.warn("오피넷 연결 실패 · 기존 유가를 유지합니다.");process.exitCode=1});
module.exports={apiPrices,dailyPrices,dailyLpgPrice,publishedPrices,fetchPrices,mergePrices,officialRefresh,safeSnapshot,kst};
