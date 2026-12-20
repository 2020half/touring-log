const assert=require("assert").strict;
const {apiPrices,dailyPrices,dailyLpgPrice,publishedPrices,fetchPrices,mergePrices,kst}=require("./refresh-prices.cjs");
function example(date){
 return JSON.stringify({RESULT:{OIL:[
  {TRADE_DT:date,PRODCD:"B034",PRICE:"2050.99"},
  {TRADE_DT:date,PRODCD:"D047",PRICE:1629.01},
  {TRADE_DT:date,PRODCD:"B027",PRICE:"1,750.12"}
 ]}});
}
const daily='<table><tr><th>구분</th><th>고급휘발유</th><th>보통휘발유</th><th>자동차용경유</th></tr>'+
 '<tr><th>2026년&nbsp;12월19일</th><td>2244.80</td><td><span>1,815.79</span></td><td>1807.74</td></tr>'+
 '<tr><th>2026년12월18일</th><td>2249.46</td><td>1818.01</td><td>1810.05</td></tr></table>';
const expected={date:"20261219",gasoline:1815.79,diesel:1807.74};
assert.deepEqual(dailyPrices(daily),expected);
assert.equal(dailyPrices("<html>error</html>"),null);
assert.equal(apiPrices(example("20991231")),null);
assert.equal(apiPrices(example("20260230")),null);
assert.equal(apiPrices(example(kst()).replace("D047","K015")),null);
const fullApi=JSON.parse(example(kst()));
fullApi.RESULT.OIL.push({TRADE_DT:kst(),PRODCD:"K015",PRICE:"1,177.93"});
assert.deepEqual(apiPrices(JSON.stringify(fullApi)),{date:kst(),gasoline:1750.12,diesel:1629.01,lpg:1177.93});
const lpgDaily='<table><tr><th>기간</th><th>자동차부탄 (원/ℓ)</th></tr><tr><th>26년12월18일</th><td>1,177.93</td></tr><tr><th>26년12월19일</th><td>1,177.95</td></tr></table>';
const lpgExpected={lpg:1177.95,lpgDate:"20261219",lpgSource:"opinet"};
assert.deepEqual(dailyLpgPrice(lpgDaily),lpgExpected);
assert.equal(dailyLpgPrice(daily),null);
assert.deepEqual(mergePrices({...expected,...lpgExpected},{date:"20261220",gasoline:1815.39,diesel:1807.03,source:"fazr"}),{date:"20261220",gasoline:1815.39,diesel:1807.03,source:"fazr",...lpgExpected});
(async()=>{
 assert.deepEqual(await fetchPrices("test",async url=>url.includes("avgAllPrice")?example(kst()):daily),{date:kst(),gasoline:1750.12,diesel:1629.01});
 assert.deepEqual(await fetchPrices("test",async url=>url.includes("avgAllPrice")?"{}":daily),expected);
 assert.deepEqual(await fetchPrices("",async()=>daily),expected);
 const page=kst().replace(/(\d{4})(\d{2})(\d{2})/,"$1-$2-$3")+" 기준 한국석유공사 오피넷 제공 <h2>전국 평균 가격</h2> <a>휘발유 1,815.39원/L↓ 0.4</a><a>경유 1,807.03원/L↓ 0.7</a>";
 assert.deepEqual(await fetchPrices("",async()=>page),{date:kst(),gasoline:1815.39,diesel:1807.03,source:"fazr"});
 const lpgPage=page+"<a>고급휘발유 2,244.56원/L↓ 0.2</a><a>LPG 1,177.93원/L↓ 0.02</a>";
 assert.deepEqual(publishedPrices(lpgPage),{date:kst(),gasoline:1815.39,diesel:1807.03,lpg:1177.93,source:"fazr"});
 assert.deepEqual(await fetchPrices("test",async()=>JSON.stringify(fullApi)),{date:kst(),gasoline:1750.12,diesel:1629.01,lpg:1177.93});
 assert.deepEqual(await fetchPrices("",async url=>url.includes("fazr")?page:lpgDaily),{date:kst(),gasoline:1815.39,diesel:1807.03,source:"fazr",...lpgExpected});
 console.log("PASS: current price response, product codes, daily fallback, dates, unavailable data");
})().catch(e=>{console.error(e);process.exitCode=1});
