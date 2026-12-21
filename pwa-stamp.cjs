"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const root=path.resolve(process.argv[2]||__dirname),hash=crypto.createHash("sha256");
// Every app change produces a new worker/cache; fuel-only commits do not.
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
 const file=path.join(dir,e.name),relative=path.relative(root,file).split(path.sep).join("/");
 if(e.isDirectory()){if(!relative.startsWith(".")&&relative!=="assets/logos")walk(file);continue}
 if(relative==="fuel-data.js"||/\.test\.[cm]?js$/.test(relative)||!(/\.(?:html|css|js|webmanifest|otf|png|txt)$/.test(relative)))continue;
 hash.update(relative+"\0");hash.update(fs.readFileSync(file));hash.update("\0");
}}
walk(root);
const target=path.join(root,"sw.js"),source=fs.readFileSync(target,"utf8"),version=hash.digest("hex").slice(0,20);
if(!source.includes('const BUILD_VERSION = "dev";'))throw Error("Service worker version placeholder missing");
fs.writeFileSync(target,source.replace('const BUILD_VERSION = "dev";',`const BUILD_VERSION = "${version}";`));
console.log("PWA build "+version);
