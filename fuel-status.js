(function(root){
"use strict";
const types=["gasoline","diesel","lpg"],day=86400000;
const kst=(now)=>new Date(now+9*3600000).toISOString().slice(0,10).replace(/-/g,"");
function dateValid(value,now){if(typeof value!=="string"||!/^20\d{6}$/.test(value)||value>kst(now))return false;const iso=value.replace(/(\d{4})(\d{2})(\d{2})/,"$1-$2-$3"),ts=Date.parse(iso);return Number.isFinite(ts)&&new Date(ts).toISOString().slice(0,10)===iso}
function quote(data,type,now=Date.now()){
 const date=type==="lpg"?(data?.lpgDate||data?.date):data?.date,source=type==="lpg"?(data?.lpgSource||data?.source):data?.source,value=data?.[type];
 return {date,source,value,available:dateValid(date,now)&&typeof value==="number"&&Number.isFinite(value)&&value>=100&&value<=10000};
}
function timestamp(value,now){const ts=typeof value==="string"?Date.parse(value):NaN;return Number.isFinite(ts)&&ts<=now+300000?ts:null}
function nextRun(now){const d=new Date(now);const start=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());for(const minute of [17,47,77,137,377,737,1097,1457]){const t=start+minute*60000;if(t>now)return t}return start+day+17*60000}
function formatTime(value){return new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(value)}
function status(data,type,now=Date.now(),hosted=false){
 const q=quote(data,type,now),today=kst(now),success=timestamp(data?.lastSuccessAt,now),attempt=timestamp(data?.lastAttemptAt,now),warnings=[];
 if(data?.refreshStatus==="error")warnings.push("최근 갱신 실패 · 마지막 확인 가격 유지");
 if(data?.refreshStatus==="fallback")warnings.push("공식 API 조회 실패 · 오피넷 공개 통계로 갱신");
 if(success!==null&&now-success>=day)warnings.push("24시간 이상 정상 갱신 없음");
 if(q.available&&q.date!==today)warnings.push("오늘 가격 미확인");
 if(!q.available)warnings.push("사용 가능한 평균가 없음");
 if(hosted&&success===null&&data?.refreshStatus!=="error")warnings.push("자동 갱신 시간 미확인");
 return {...q,today,success,attempt,next:hosted?nextRun(now):null,warnings,stale:success!==null&&now-success>=day};
}
function parse(text){try{const match=/^\s*window\.OPINET_DATA\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(text);if(!match)return null;const data=JSON.parse(match[1]);return data&&typeof data==="object"&&!Array.isArray(data)?data:null}catch{return null}}
function accept(current,next,now=Date.now()){
 if(!next||typeof next!=="object")return false;
 if(!types.some(t=>quote(next,t,now).available)&&next.refreshStatus!=="error")return false;
 for(const t of types){const prev=quote(current,t,now),candidate=quote(next,t,now);if(prev.available&&(!candidate.available||candidate.date<prev.date))return false}
 const old=timestamp(current?.lastAttemptAt,now),recent=timestamp(next.lastAttemptAt,now);return old===null||(recent!==null&&recent>=old);
}
const api={quote,status,nextRun,formatTime,parse,accept};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FuelStatus=api;
})(typeof window!=="undefined"?window:globalThis);
