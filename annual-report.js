(function(root){
"use strict";
const formats={portrait:{w:1500,h:1800,sizes:[[2400,2880],[3000,3600],[4000,4800]]},landscape:{w:2400,h:1350,sizes:[[3840,2160],[4800,2700],[5760,3240]]}};
const format=(x,p=0)=>x===null||x===undefined||!Number.isFinite(x)?"—":x.toLocaleString("ko-KR",{maximumFractionDigits:p});
const unit=(x,u,p=0)=>x==null?"—":format(x,p)+u;
const money=x=>unit(x,"원");
function expenseLayout(config,v){
 const wide=config.layout==="landscape",cols=wide?2:3,base=wide?220:185,items=v.expenses||[];
 const groups=[[false,"유지비에 포함"],[true,"별도 비용"]].map(([separate,label])=>({label,items:items.filter(e=>e.separate===separate)})).filter(g=>g.items.length);
 const content=groups.reduce((h,g)=>h+38+Math.ceil(g.items.length/cols)*35,0);
 return {groups,cols,height:Math.max(base,content+96),extra:Math.max(0,content+96-base)};
}
function dimensions(config,v,output=true){
 const f=formats[config.layout]||formats.portrait,logicalHeight=f.h+expenseLayout(config,v).extra;
 const [width,baseHeight]=output?f.sizes[config.scale]||f.sizes[1]:[Math.round(f.w*.8),Math.round(f.h*.8)];
 return {width,height:Math.round(baseHeight*logicalHeight/f.h),logicalHeight};
}
function render(canvas,config,rows,v,logo,output=false){
 const f=formats[config.layout]||formats.portrait,wide=config.layout==="landscape",{width,height,logicalHeight}=dimensions(config,v,output),expense=expenseLayout(config,v);
 if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
 const c=canvas.getContext("2d"),W=f.w,H=logicalHeight,p=reportPalette(config.colors),q=config.mode==="ev"?"kWh":"L",energy=config.mode==="ev"?"충전":"주유",eff=config.mode==="ev"?"전비":"연비";
 c.setTransform(width/W,0,0,height/H,0,0);c.fillStyle=p.bg;c.fillRect(0,0,W,H);
 function txt(t,x,y,size=24,color=p.text,align="left",max=1000){c.textBaseline="alphabetic";c.textAlign=align;c.fillStyle=color;c.font="700 "+size+"px Nexon, Malgun Gothic, sans-serif";c.fillText(String(t),x,y,max)}
 const dash=config.design==="skeuo"?dashboard(c,p,txt):null;dash?.skin(H,W);
 function box(x,y,w,h,color,r=20){if(dash)return dash.bezel(x,y,w,h,color,r);c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function line(x,y,w){c.fillStyle=p.line;c.fillRect(x,y,w,2)}
 const M=52,R=W-M,full=R-M;
 txt("TOURING LOG",M,62,25,p.accent);txt(config.mode==="ev"?"EV":"내연/HEV",R,62,25,p.muted,"right");
 txt(config.year+"년 차량 유지비 정산",M,128,52,p.title,"left",full-240);
 txt((config.vehicle||"차량 이름 미입력")+"  ·  "+v.count+" / 12개월",M,172,28,p.subtitle,"left",full-240);
 if(logo)root.TouringMonthly.drawLogo(c,logo,R-220,92,215,82,p.logo);else if(config.manufacturer){const brand=MANUFACTURERS.find(b=>b[0]===config.manufacturer);if(brand)txt(brand[2],R,152,32,p.logo,"right",215)}
 const gap=18,tiles=[["distance","연 주행거리",unit(v.distance,"km",1)],["eff","평균 "+eff,unit(v.eff,"km/"+q,2)],["odo","누적 주행거리",unit(v.odo,"km",1)]];
 function tile(x,y,w,h,item){const [key,label,value]=item;box(x,y,w,h,p[key+"Bg"]);txt(label,x+22,y+40,23,p.cardLabel,"left",w-44);txt(value,x+22,y+h-26,40,p[key],"left",w-44)}
 function total(x,y,w,h){box(x,y,w,h,p.totalBg);txt("연 유지비 총합",x+30,y+49,29,p.totalLabel);txt(money(v.total),x+30,y+h-34,74,p.totalValue,"left",w-60)}
 if(wide){const tw=770,cell=(full-tw-gap*3)/3;total(M,205,tw,152);tiles.forEach((t,i)=>tile(M+tw+gap+i*(cell+gap),205,cell,152,t))}
 else{total(M,204,full,165);const cell=(full-gap*2)/3;tiles.forEach((t,i)=>tile(M+i*(cell+gap),387,cell,135,t))}
 function details(x,y,w){
  txt(energy+" 및 지출 기록",x,y,32,p.energyHeading);
  const items=[[energy+"비 (차감 전)",money(v.gross),"fee"],["총 "+energy+"량",unit(v.quantity,q,2),"quantity"],["평균 단가",unit(v.rate,"원/"+q,2),"rate"],["포인트·할인",money(v.points),"points"],[energy+" 실결제액",money(v.paid),"paid"],["통행료",money(v.toll),"toll"],["기타 유지비",money(v.extraTotal),"extra"],["미운행 일수",unit(v.idle,"일"),"idle"],["하루 평균 주행거리",unit(v.avg,"km",1),"avg"],["1km당 유지비",unit(v.perKm,"원",1),"perKm"]];
  const cols=wide?1:2,cell=(w-(cols-1)*28)/cols;
  items.forEach(([label,value,key],i)=>{const xx=x+(i%cols)*(cell+28),yy=y+43+Math.floor(i/cols)*36;txt(label,xx,yy,23,p.muted,"left",cell*.49);txt(value,xx+cell,yy,26,p[key]||p.text,"right",cell*.49)});
  return y+43+Math.ceil(items.length/cols)*36;
 }
 function table(x,y,w){
  txt("월별 정산 기록",x,y,32,p.driveHeading);txt(v.count+"개월 등록 · 유지비 "+v.totalCount+"개월",x+w,y,23,p.muted,"right",w*.45);
  const fractions=[.085,.18,.15,.13,.225,.23],headers=["월","주행거리(km)",energy+"량("+q+")",eff,"유지비(원)","추가비용 포함(원)"];
  let xs=[x];for(const k of fractions)xs.push(xs[xs.length-1]+w*k);
  const start=y+25,rowH=wide?51:46;box(x,start,w,rowH,p.panel,9);
  headers.forEach((h,i)=>txt(h,(xs[i]+xs[i+1])/2,start+rowH*.68,22,p.cardLabel,"center",xs[i+1]-xs[i]-12));
  const max=Math.max(1,...rows.map(r=>r?.total||0));
  rows.forEach((r,i)=>{const yy=start+rowH*(i+1),base=yy+rowH*.70;
   if(i%2===0){c.save();c.globalAlpha=.46;c.fillStyle=p.panel;c.fillRect(x,yy,w,rowH);c.restore()}
   if(r?.total!==null&&r?.total!==undefined){c.save();c.globalAlpha=.11;c.fillStyle=p.accent;c.fillRect(xs[4]+4,yy+5,(xs[5]-xs[4]-8)*r.total/max,rowH-10);c.restore()}
   const grand=r?.fixedTotal!=null?(r.total??0)+r.fixedTotal:r?.total;
   const values=[(i+1)+"월",format(r?.distance,1),format(r?.quantity,2),format(r?.eff,2),format(r?.total),format(grand)];
   values.forEach((val,j)=>txt(val,j===0?(xs[0]+xs[1])/2:xs[j+1]-12,base,j===0?22:25,j===4?p.accent:r?p.text:p.muted,j===0?"center":"right",xs[j+1]-xs[j]-20));
  });
  line(x,start+rowH*13,w);return start+rowH*13;
 }
 function fixed(x,y,w){
  box(x,y,w,expense.height,p.totalBg,20);const label=p.totalLabel,value=p.totalValue,cols=expense.cols,cell=(w-56)/cols;
  let yy=y+35;
  for(const g of expense.groups){
   txt(g.label,x+28,yy,23,label);yy+=34;
   g.items.forEach(({name,amount},i)=>{const xx=x+28+(i%cols)*cell,by=yy+Math.floor(i/cols)*35;txt(name,xx,by,21,label,"left",cell*.48);txt(money(amount),xx+cell-12,by,23,value,"right",cell*.50-8)});
   yy+=Math.ceil(g.items.length/cols)*35+4;
  }
  const end=y+expense.height-34;
  txt("유지비 포함 차량 총비용",x+28,end,27,label,"left",w*.48);txt(money(v.grandTotal),x+w-28,end,49,value,"right",w*.47);
 }
 if(wide){const tw=full*.61,right=M+tw+40,rw=R-right;table(M,415,tw);const y=details(right,415,rw);fixed(right,y+22,rw);txt("월평균 유지비  "+money(v.meanMonth),right,1100+expense.extra,27,p.accent,"left",rw);txt("입력된 월만 합산 · 미입력은 —",M,H-38,21,p.muted)}
 else{details(M,579,full);table(M,838,full);fixed(M,1480,full);txt("월평균 유지비  "+money(v.meanMonth),M,1711+expense.extra,26,p.accent);txt("입력된 월만 합산 · 미입력은 —",R,1711+expense.extra,22,p.muted,"right");}
}
root.AnnualReport={formats,format,unit,money,dimensions,render};
})(window);
