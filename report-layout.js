(function(root){
"use strict";
const specs={
 portrait:{id:"portrait",width:1200,height:1440},
 landscape:{id:"landscape",width:1920,height:1080}
};
const levels=["1","1.5","2"];
function spec(id){return Object.prototype.hasOwnProperty.call(specs,id)?specs[id]:specs.portrait}
function level(value){return levels.includes(String(value))?String(value):"1.5"}
function size(id,value){const b=spec(id),factor=Number(level(value));return {width:b.width*factor,height:b.height*factor}}
function fit(id,value,contentHeight){
 const b=spec(id),{width,height}=size(id,value);
 const scale=Math.min(width/b.width,height/contentHeight);
 const logicalWidth=width/scale,logicalHeight=height/scale;
 return {width,height,scale,logicalWidth,logicalHeight,offsetX:(logicalWidth-b.width)/2,offsetY:(logicalHeight-contentHeight)/2}
}
const api={spec,level,levels,size,fit};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ReportLayout=api;
})(typeof window!=="undefined"?window:globalThis);
