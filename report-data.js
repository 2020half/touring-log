(function(root){
"use strict";
// Add a standard PNG text chunk, JPEG comment or ignorable WebP RIFF chunk.
// Only the values displayed in a monthly report are included, not its draft or photographs.
const enc=new TextEncoder(),dec=new TextDecoder(),tag="TouringLogMonthlyV1",ascii=s=>enc.encode(s);
function combine(...parts){const result=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){result.set(p,i);i+=p.length}return result}
function u32(n,little=false){const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n,little);return b}
function crc32(data){let crc=0xffffffff;for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0}
function kind(b){if(b[0]===137&&dec.decode(b.slice(1,4))==="PNG")return "png";if(b[0]===255&&b[1]===216)return "jpeg";if(dec.decode(b.slice(0,4))==="RIFF"&&dec.decode(b.slice(8,12))==="WEBP")return "webp";return ""}
function attach(bytes,data){
 const b=new Uint8Array(bytes),payload=ascii(tag+"\0"+JSON.stringify(data).replace(/[^\x20-\x7e]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"))),type=kind(b);
 if(payload.length>60000)return b;
 if(type==="png"){
  let pos=8;while(pos+12<=b.length){const size=new DataView(b.buffer,b.byteOffset+pos,4).getUint32(0);if(size>b.length-pos-12)break;if(dec.decode(b.slice(pos+4,pos+8))==="IEND"){const content=combine(ascii("tEXt"),payload);return combine(b.slice(0,pos),u32(payload.length),content,u32(crc32(content)),b.slice(pos))}pos+=12+size}
 }
 if(type==="jpeg"){const len=payload.length+2;return combine(b.slice(0,2),Uint8Array.of(255,254,len>>8,len&255),payload,b.slice(2))}
 if(type==="webp"){const chunk=combine(ascii("TLGD"),u32(payload.length,true),payload,payload.length%2?Uint8Array.of(0):new Uint8Array());const out=combine(b,chunk);new DataView(out.buffer).setUint32(4,out.length-8,true);return out}
 return b;
}
function read(bytes){
 const b=new Uint8Array(bytes),type=kind(b);let data=null;
 const parse=p=>{const str=dec.decode(p);if(!str.startsWith(tag+"\0"))return;try{const v=JSON.parse(str.slice(tag.length+1));if(v&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v.month)&&["ev","ice"].includes(v.mode)&&v.row&&typeof v.row==="object")data=v}catch{}};
 if(type==="png"){let pos=8;while(pos+12<=b.length){const n=new DataView(b.buffer,b.byteOffset+pos,4).getUint32(0);if(n>b.length-pos-12)break;if(n<60001&&dec.decode(b.slice(pos+4,pos+8))==="tEXt")parse(b.slice(pos+8,pos+8+n));pos+=n+12}}
 if(type==="jpeg"){let pos=2;while(pos+4<=b.length&&b[pos]===255){const marker=b[pos+1];if(marker===218||marker===217)break;const n=b[pos+2]*256+b[pos+3];if(n<2||pos+2+n>b.length)break;if(marker===254)parse(b.slice(pos+4,pos+2+n));pos+=2+n}}
 if(type==="webp"){let pos=12;while(pos+8<=b.length){const n=new DataView(b.buffer,b.byteOffset+pos+4,4).getUint32(0,true);if(n>b.length-pos-8)break;if(n<60001&&dec.decode(b.slice(pos,pos+4))==="TLGD")parse(b.slice(pos+8,pos+8+n));pos+=8+n+(n%2)}}
 return data;
}
const api={attach,read};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.TouringReportData=api;
})(typeof window!=="undefined"?window:globalThis);
