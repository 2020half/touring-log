"use strict";
const REPORT_PRESETS={
 default:{name:"기본",colors:{bg:"#17252e",panel:"#25343d",accent:"#c8f36c",text:"#f4f7f4",muted:"#a4b3b8",line:"#3a4a53",totalBg:"#c8f36c",totalLabel:"#38502b",totalValue:"#1c2b22",logo:"#f4f7f4"}},
 original:{name:"원본 형광 노랑",colors:{bg:"#171717",panel:"#ffff00",accent:"#ffff00",text:"#ffff00",muted:"#ffff00",line:"#ffff00",totalBg:"#ffff00",totalLabel:"#212121",totalValue:"#212121",logo:"#ffff00",cardText:"#212121",cardLabel:"#212121",photoBg:"#ffff00",photoText:"#212121"}},
 light:{name:"화이트",colors:{bg:"#f7f9fa",panel:"#e5ebed",accent:"#285e36",text:"#192930",muted:"#52656a",line:"#cad4d7",totalBg:"#d4f38b",totalLabel:"#375229",totalValue:"#1c2b22",logo:"#192930"}},
 ocean:{name:"오션 블루",colors:{bg:"#10263d",panel:"#1c3956",accent:"#65d5ff",text:"#effaff",muted:"#b1ccdf",line:"#33546d",totalBg:"#66d7ff",totalLabel:"#173c56",totalValue:"#10263d",logo:"#effaff"}},
 racing:{name:"레이싱 레드",colors:{bg:"#231c21",panel:"#39282e",accent:"#ff7878",text:"#fff5f4",muted:"#d8b8bb",line:"#64454a",totalBg:"#c73238",totalLabel:"#ffffff",totalValue:"#ffffff",logo:"#fff5f4"}},
 midnight:{name:"미드나이트 퍼플",colors:{bg:"#1c1732",panel:"#302747",accent:"#d7b3ff",text:"#f8f3ff",muted:"#c4b6dd",line:"#51416e",totalBg:"#d7b3ff",totalLabel:"#422968",totalValue:"#241641",logo:"#f8f3ff"}},
 forest:{name:"포레스트 그린",colors:{bg:"#142a25",panel:"#24433a",accent:"#95e2b1",text:"#f0fcf3",muted:"#b0cdc0",line:"#436855",totalBg:"#95e2b1",totalLabel:"#254b34",totalValue:"#183629",logo:"#f0fcf3"}},
 amber:{name:"앰버 골드",colors:{bg:"#2b221a",panel:"#443326",accent:"#ffcd81",text:"#fff7e7",muted:"#decaad",line:"#6a5037",totalBg:"#ffcd81",totalLabel:"#61401c",totalValue:"#402b17",logo:"#fff7e7"}},
 graphite:{name:"그래파이트 모노",colors:{bg:"#17191b",panel:"#2b2e32",accent:"#f4f4f4",text:"#f4f4f4",muted:"#b8bfc4",line:"#45494e",totalBg:"#e9ebec",totalLabel:"#494f53",totalValue:"#1a1c1f",logo:"#f4f4f4"}},
 paper:{name:"크림 페이퍼",colors:{bg:"#fbf4e8",panel:"#ecdfc9",accent:"#80502a",text:"#38291e",muted:"#695746",line:"#c9b79e",totalBg:"#d6a46b",totalLabel:"#4a321d",totalValue:"#352316",logo:"#38291e"}},
 alpine:{name:"알파인 스카이",colors:{bg:"#eef6fc",panel:"#dbeaf5",accent:"#175282",text:"#183247",muted:"#4e6474",line:"#b9d0e1",totalBg:"#2165a1",totalLabel:"#ffffff",totalValue:"#ffffff",logo:"#183247"}},
 rose:{name:"로즈 쿼츠",colors:{bg:"#fdf2f4",panel:"#f3e0e5",accent:"#943952",text:"#462934",muted:"#775561",line:"#dec0cb",totalBg:"#a84762",totalLabel:"#ffffff",totalValue:"#ffffff",logo:"#462934"}},
 mint:{name:"민트 클라우드",colors:{bg:"#f0faf6",panel:"#dcefe5",accent:"#26704e",text:"#173b2e",muted:"#486b5b",line:"#afd1c0",totalBg:"#81cba5",totalLabel:"#204f38",totalValue:"#173b2e",logo:"#173b2e"}}
};
const REPORT_COLOR_GROUPS=[
 ["기본 색상",[
 ["bg","전체 배경","bg"],["title","정산 제목","text"],["subtitle","차량 이름","muted"],["text","기본 값","text"],["muted","보조 글자","muted"],["accent","강조 글자","accent"],["line","구분선","line"],["logo","제조사 로고","logo"]]],
 ["유지비 총합",[
 ["totalBg","요약 카드 배경","totalBg"],["totalLabel","카드 제목","totalLabel"],["totalValue","총합 금액","totalValue"]]],
 ["주행 요약 카드",[
 ["panel","카드 공통 배경","panel"],["cardLabel","카드 제목","muted"],["cardText","카드 값","text"],["distanceBg","월 주행거리 카드","panel"],["effBg","평균 전비·연비 카드","panel"],["odoBg","누적 주행거리 카드","panel"]]],
 ["기록 및 사진",[
 ["driveHeading","주행 기록 제목","accent"],["energyHeading","충전·주유 기록 제목","accent"],["expenseHeading","지출 내역 제목","accent"],["photoBg","사진 영역 배경","panel"],["photoText","사진 영역 글자","muted"],["photoLogo","사진 대신 제조사 로고","logo"]]],
 ["항목별 값 색상",[
 ["distance","월 주행거리","cardText"],["eff","평균 전비·연비","cardText"],["odo","누적 주행거리","cardText"],["delta","전월 대비","text"],["avg","하루 평균","text"],["idle","미운행 일수","muted"],["perKm","1km당 유지비","muted"],["fee","총 충전·주유비","text"],["quantity","총 충전·주유량","text"],["rate","평균 단가","text"],["rangeEff","남은 거리 반영 전비","text"],["gasEq","전비를 연비로 환산 시","text"],["gasRange","남은 거리 반영 환산","text"],["gasPrice","비교용 연료 단가","text"],["paid","실결제 금액","text"],["toll","통행료","text"],["points","포인트·할인","text"],["extra","기타 유지비","text"],["fixed","할부금 등 추가 비용","totalLabel"],["grandTotal","차량 총비용","totalValue"]]]
];
const MANUFACTURERS=[
 ["hyundai","현대자동차","HYUNDAI"],["kia","기아자동차","KIA"],["genesis","제네시스","GENESIS"],["renault","르노","RENAULT"],["chevrolet","쉐보레","CHEVROLET"],["kgm","KGM(쌍용)","KGM"],["tesla","테슬라","TESLA"],["mercedes","벤츠","MERCEDES-BENZ"],["bmw","BMW","BMW"],["audi","아우디","AUDI"],["volkswagen","폭스바겐","VOLKSWAGEN"],["cadillac","캐딜락","CADILLAC"],["volvo","볼보","VOLVO"],["toyota","토요타","TOYOTA"],["lexus","렉서스","LEXUS"],["porsche","포르쉐","PORSCHE"],["mini","미니","MINI"],["jeep","지프","JEEP"],["byd","BYD","BYD"],
 ["rollsroyce","롤스로이스","ROLLS-ROYCE"],["maserati","마세라티","MASERATI"],["lamborghini","람보르기니","LAMBORGHINI"],["ferrari","페라리","FERRARI"],["bentley","벤틀리","BENTLEY"]
];
function reportPalette(settings){
 const preset=REPORT_PRESETS[settings?.preset]||REPORT_PRESETS.default, custom=settings?.colors||{};
 const p={...REPORT_PRESETS.default.colors,...preset.colors,...custom};
 for(const [,items] of REPORT_COLOR_GROUPS)for(const [key,,fallback] of items){if(!p[key])p[key]=p[fallback]||p.text}
 if(!custom.photoLogo){const lum=h=>{const a=h.replace("#","").match(/.{2}/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4));return .2126*a[0]+.7152*a[1]+.0722*a[2]};const bg=lum(p.photoBg),ink=lum(p.logo);p.photoLogo=(Math.max(bg,ink)+.05)/(Math.min(bg,ink)+.05)>=3?p.logo:(bg>.179?"#212121":"#ffffff")}
 return p
}


