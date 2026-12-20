"use strict";
const assert=require("assert").strict,{spec,size,fit,level,levels}=require("./report-layout");
assert.equal(spec("invalid").id,"portrait");
assert.equal(spec("toString").id,"portrait");
assert.equal(level("bad"),"1.5");
for(const id of ["portrait","landscape"]){
 const b=spec(id);
 for(const value of levels){
  const expected={width:b.width*Number(value),height:b.height*Number(value)};
  assert.deepEqual(size(id,value),expected);
  for(const h of [b.height,b.height+68,b.height+710]){
   const f=fit(id,value,h);
   assert.equal(f.width,expected.width);assert.equal(f.height,expected.height);
   assert.equal(f.width/f.height,b.width/b.height);
   assert(Math.abs(f.offsetX*2+b.width-f.logicalWidth)<1e-8);
   assert(Math.abs(f.offsetY*2+h-f.logicalHeight)<1e-8);
   assert((f.offsetX+b.width)*f.scale<=f.width+1e-8);
   assert((f.offsetY+h)*f.scale<=f.height+1e-8);
  }
 }
}
console.log("PASS: portrait/landscape, three resolutions, large reports fit chosen aspect ratio");
