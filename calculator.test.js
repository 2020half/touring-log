const assert=require("assert");const {blank,calculate,normalizeCharging}=require("./calculator");
function near(a,b){assert(Math.abs(a-b)<1e-8,a+" != "+b)}
let s={...blank(),month:"2026-12",odo:"43000",distance:"1100",prevDistance:"1400",idle:"1",fee:"51392",range:"291",gasPrice:"1832",toll:"21411",points:"10000",extras:[{name:"타이어 교체",amount:"25000"}],manual:{rate:"295"}};
let v=calculate(s);near(v.quantity,51392/295);assert.equal(v.total,87803);assert.equal(v.delta,-300);near(v.avg,1100/31);assert(v.estimated);assert.equal(v.errors.length,0);
s.net="net";v=calculate(s);assert.equal(v.total,97803);near(v.quantity,61392/295);
s.manual.quantity="300";v=calculate(s);assert.equal(v.quantity,300);assert.equal(v.rate,295);assert(v.notes.some(n=>n.includes("일치하지")));
s.manual.total="50000";assert.equal(calculate(s).total,50000);delete s.manual.total;assert.equal(calculate(s).total,97803);
assert.equal(calculate({...s,distance:"",prevOdo:"41900"}).distance,null);
s.avgBasis="active";near(calculate(s).avg,1100/30);
s.month="2028-02";assert.equal(calculate(s).days,29);
let ice={...blank("ice"),month:"2026-12",fee:"130000",distance:"1100",manual:{rate:"1800"},consumed:"70"};v=calculate(ice);near(v.quantity,130000/1800);near(v.eff,1100/(130000/1800));assert.equal(v.gasEq,null);assert(v.estimated);
ice.fee="0";ice.manual={rate:"1800"};v=calculate(ice);assert.equal(v.quantity,0);assert.equal(v.total,0);
ice.points="100";assert(calculate(ice).errors.length);
console.log("PASS: EV, ICE, gross/net, overrides, zero, odometer, leap year, average, estimate");
let costs={...blank("ice"),month:"2026-02",fee:"241132",distance:"1307",toll:"23700",installment:"350396",insurance:"649790"};
v=calculate(costs);assert.equal(v.total,264832);assert.equal(v.grandTotal,1265018);assert.equal(v.fixedTotal,1000186);
costs.manual.total="260000";assert.equal(calculate(costs).grandTotal,1260186);
delete costs.installment;delete costs.insurance;assert.equal(calculate(costs).grandTotal,null);
console.log("PASS: maintenance total separated from installment/insurance total");

let empty=calculate(blank());assert.equal(empty.errors.length,0);assert.equal(empty.distance,null);assert.equal(empty.total,null);
let partial=calculate({...blank(),month:"",distance:"120"});assert.equal(partial.errors.length,0);assert.equal(partial.distance,120);assert.equal(partial.total,null);
assert(calculate({...blank(),distance:"-1"}).errors.length);
let manualEff=calculate({...blank(),distance:"100",fee:"10000",manual:{rate:"250",eff:"5"}});assert.equal(manualEff.eff,5);assert(!manualEff.estimated);

for(const mode of ["ev","ice"]){
 const sample={...blank(mode),distance:"1100",points:"10000",manual:{rate:"295"},toll:"21411",extras:[{name:"엔진 오일",amount:"25000"}]};
 const gross=calculate({...sample,fee:"51392"}),net=calculate({...sample,net:"net",fee:"41392"});
 for(const k of ["gross","paid","quantity","eff","total","perKm"])near(gross[k],net[k]);
 assert.equal(net.gross,51392);assert.equal(net.paid,41392);assert.equal(net.total,87803);
}
const more=calculate({...blank(),fee:"20000",carTax:"32000",fine:"15000",otherCosts:[{name:"주차",amount:"3000"}]});
assert.equal(more.fixedTotal,50000);assert.equal(more.grandTotal,70000);
assert.equal(calculate({...blank(),fine:"7000"}).grandTotal,7000);
assert.equal(calculate({...blank(),fuelType:"diesel",dieselPrice:"1807.74",gasPrice:"1800",manual:{rate:300,eff:6}}).gasEq,6*1807.74/300);
const lpgEv={...blank(),fuelType:"lpg",gasPrice:"1800",dieselPrice:"1700",lpgPrice:"1200",distance:"100",range:"50",manual:{rate:300,eff:6}};
assert.equal(calculate(lpgEv).gasEq,24);
assert.equal(calculate(lpgEv).gasRange,36);
assert.equal(calculate({...lpgEv,lpgPrice:""}).gasEq,null);
assert.equal(calculate({...lpgEv,fuelType:"gasoline"}).gasEq,36);
assert.equal(calculate({...lpgEv,fuelType:"diesel"}).gasEq,34);
const lpgIce=calculate({...blank("ice"),fuelType:"lpg",distance:"600",fee:"72000",manual:{rate:"1200"}});
assert.equal(lpgIce.quantity,60);assert.equal(lpgIce.eff,10);assert.equal(lpgIce.total,72000);
console.log("PASS: separate LPG comparison rate, EV equivalent efficiency, ICE LPG refueling");
const legacy={...blank(),fee:"41392",points:"10000",net:"net",manual:{rate:"295"}};
const normalized=normalizeCharging(legacy);
assert.equal(normalized.net,"gross");assert.equal(normalized.fee,"51392");assert.equal(legacy.fee,"41392");
assert.strictEqual(normalizeCharging(normalized),normalized);
assert.equal(calculate(normalized).paid,41392);assert.equal(calculate(normalized).quantity,51392/295);
assert.equal(normalizeCharging({...legacy,fee:""}).fee,"");
assert.equal(normalizeCharging({...legacy,fee:"0"}).fee,"10000");
const legacyIce={...legacy,mode:"ice"};assert.strictEqual(normalizeCharging(legacyIce),legacyIce);
console.log("PASS: EV legacy fee migration, idempotence, blank/zero fees, ICE preserved");
console.log("PASS: equivalent net and gross, fuel selection, fixed costs");
console.log("PASS: missing values accepted, invalid values checked, manual efficiency preserved");

const {normalizeExpenses}=require("./calculator");
const oldCosts={...blank("ice"),fee:"10000",extras:[{name:"엔진오일 교체",amount:"30000"}],insurance:"90000",carTax:"0",otherCosts:[{name:"차량 할부",amount:"120000"}]};
const upgraded=normalizeExpenses(oldCosts);
assert.deepStrictEqual(normalizeExpenses(upgraded),upgraded);
assert.equal(oldCosts.insurance,"90000","original saved record must not be mutated");
assert.equal(calculate(upgraded).total,40000);
assert.equal(calculate(upgraded).grandTotal,250000);
assert.deepStrictEqual(calculate(upgraded).fixedRows,[["보험료",90000],["자동차세",0],["차량 할부",120000]]);
for(const mode of ["ev","ice"]){
 const custom=calculate({...blank(mode),fee:"10000",extras:[{name:"",amount:"1000"},{name:"엔진오일 교체",amount:"30000"},{name:"보험료(갱신)",amount:"90000",separate:true}]});
 assert.equal(custom.total,41000);assert.equal(custom.grandTotal,131000);
 assert.deepStrictEqual(custom.expenses.map(e=>e.name),["기타 유지비","엔진오일 교체","보험료(갱신)"]);
}
console.log("PASS: unified custom items, cost categories, zero-value items and non-destructive legacy migration");
