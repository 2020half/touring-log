"use strict";
// Canvas materials are drawn at export resolution. Reuse one repeatable grain tile.
const dashboard=(()=>{
 let grain;
 function leather(){
  if(grain)return grain;
  grain=document.createElement("canvas");grain.width=grain.height=192;
  const g=grain.getContext("2d");
  let seed=1849;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let n=0;n<10000;n++){
   const x=random()*192,y=random()*192,w=random()*2.5+1;
   g.fillStyle="rgba(255,255,255,.048)";g.fillRect(x,y+1,w,1.3);
   g.fillStyle="rgba(0,0,0,.085)";g.fillRect(x,y,w,1.4);
  }
  return grain;
 }
 return function(ctx,p,txt){
  const tau=Math.PI*2;
  const chrome=["#ffffff","#a0abb2","#535d64","#242c31","#879299","#e6e9ea","#67747b"];
  function gradient(x,y,w,h,colors){
   const g=ctx.createLinearGradient(x,y,x+w,y+h);
   colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g
  }
  function rect(x,y,w,h,r,color){
   ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill()
  }
  function disk(x,y,r,c){
   ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=c;ctx.fill()
  }
  function shadow(draw,blur=10,dy=5){
   ctx.save();ctx.shadowColor="#000a";const density=Math.hypot(ctx.getTransform().a,ctx.getTransform().b);ctx.shadowBlur=blur*density;ctx.shadowOffsetY=dy*density;draw();ctx.restore()
  }
  function skin(H,W=1200){
   ctx.save();
   if(parseInt(p.bg.slice(1,3),16)>150)ctx.globalAlpha=.45;
   rect(0,0,W,H,0,ctx.createPattern(leather(),"repeat"));
   rect(0,0,W,H,0,gradient(0,0,W,0,["#0006","#0000","#fff1","#0000","#0006"]));
   rect(0,0,W,195,0,gradient(0,0,0,195,["#ffffff24","#fff0"]));
   ctx.restore();ctx.save();
   for(const x of [21,W-21]){
    rect(x-2,0,4,H,0,"#0004");rect(x+2,0,1,H,0,"#fff3");
    ctx.setLineDash([10,7]);ctx.lineWidth=2.5;ctx.strokeStyle=p.muted;ctx.globalAlpha=.72;
    ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()
   }
   ctx.restore();
  }
  function bezel(x,y,w,h,c,r=24){
   shadow(()=>rect(x,y,w,h,r,"#0c1013"),9,5);
   rect(x+1,y+1,w-2,h-2,r-1,gradient(x,y,0,h,chrome));
   rect(x+5,y+5,w-10,h-10,r-5,gradient(x,y,0,h,["#0a0e11","#455058","#161b20"]));
   rect(x+8,y+8,w-16,h-16,r-8,c);
   rect(x+8,y+8,w-16,h-16,r-8,gradient(x,y+8,0,h-16,["#0004","#fff1","#fff0","#0001","#0003"]));
   ctx.save();ctx.clip();ctx.beginPath();
   ctx.moveTo(x,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+h*.28);
   ctx.quadraticCurveTo(x+w*.5,y+h*.63,x,y+h*.43);
   ctx.fillStyle=gradient(x,y,0,h*.56,["#ffffff02","#ffffff22"]);ctx.fill();
   ctx.restore()
  }
  function gauge(v,x=48,y=207,w=1104,h=193){
   const active=v.days===null||v.idle>v.days?null:v.days-v.idle;
   const fraction=active===null?0:active/v.days;
   const factor=h/193;ctx.save();ctx.translate(x+w-147*factor,y+96*factor);ctx.scale(factor,factor);
   txt("운행일",-143,-14,24,p.totalLabel,"right",150);
   txt(active===null?"—":active+" / "+v.days+"일",-143,36,36,p.totalValue,"right",215);
   const a0=Math.PI*.76,sweep=Math.PI*1.48;
   shadow(()=>disk(0,0,81,"#15191c"),8,4);
   disk(0,0,79,gradient(-54,-58,108,116,chrome));
   disk(0,0,73,"#070c0f");
   disk(0,0,70,gradient(0,-70,0,140,["#313b43","#10171c","#27323a"]));
   function arc(r,angle,c,w){
    ctx.beginPath();ctx.arc(0,0,r,a0,a0+angle);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
   }
   arc(61,sweep,"#536069",5);
   if(active!==null)arc(61,sweep*fraction,"#c8f36c",5);
   for(let i=0;i<=40;i++){
    ctx.save();ctx.rotate(a0+sweep*i/40);ctx.fillStyle=i%5?"#bcc7cd":"#fff";
    rect(55, -1, i%5?4:11, i%5?1.5:3,0,ctx.fillStyle);ctx.restore()
   }
   txt("0", -24,34,12,"#fff","center");txt("100",24,34,12,"#fff","center");
   txt(active===null?"—":Math.round(100*fraction)+"%",0,55,18,"#f5f7ee","center");
   if(active!==null){
    ctx.save();ctx.rotate(a0+sweep*fraction);
    shadow(()=>{ctx.beginPath();ctx.moveTo(-14,-4);ctx.lineTo(56,0);ctx.lineTo(-14,4);ctx.fillStyle="#ff532f";ctx.fill()},3,2);
    ctx.restore()
   }
   disk(0,0,10,gradient(0,-10,0,20,chrome));disk(0,0,6,"#192126");
   disk(0,0,70,gradient(0,-70,22,38,["#fff4","#fff1","#fff0"]));
   ctx.restore()
  }
  function counter(x,key,value,y=479,w=360){
   const bg=p[key+"Bg"],ink=p[key];
   const [number,unit=""]=value.split(" ");
   const digits=number.replace(/,/g,"");
   const labelWidth=unit.length>3?98:unit?57:0;
   const step=Math.min(37,(w-58-labelWidth)/digits.length);
   const width=step*digits.length;
   const start=x+w/2-(width+labelWidth)/2;
   rect(start-3,y-3,width+6,60,6,"#070b0eb0");
   for(let i=0;i<digits.length;i++){
    const l=start+i*step;
    rect(l,y,step-1,54,3,bg);
    rect(l,y,step-1,54,3,gradient(0,y,0,54,["#0008","#fff1","#fff2","#0001","#0008"]));
    txt(digits[i],l+step/2,y+40,35,ink,"center",Math.max(1,step-3));
    rect(l,y+27,step-1,1,0,"#0003")
   }
   if(unit)txt(unit,start+width+12,y+37,23,ink,"left",labelWidth-10);
  }
  function rule(x,y,w){
   rect(x,y-1,w,4,2,"#0006");rect(x,y+3,w,1,0,"#fff3");
   rect(x,y,w,1,0,p.line)
  }
  return {skin,bezel,gauge,counter,rule}
 }
})();
