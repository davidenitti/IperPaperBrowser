const test=require("node:test");
const assert=require("node:assert/strict");
const L=require("../src/compact-layout.js");
function fixture(){
 let marked=false,mutation,change,read;
 const listeners={};
 const doc={documentElement:{toggleAttribute(name,on){assert.equal(name,"data-iperpaper-compact-reader");marked=on;}}};
 const win={location:{href:"https://www.alphaxiv.org/pdf/2503.02113"},MutationObserver:class{constructor(cb){mutation=cb;}observe(){}},addEventListener(name,fn){listeners[name]=fn;}};
 const storage={onChanged:{addListener(cb){change=cb;}},local:{get(defaults,cb){assert.equal(defaults.compactReader,true);read=cb;}}};
 L.install(doc,win,storage,url=>url.startsWith("https://www.alphaxiv.org/pdf/"));
 return {marked:()=>marked,read:v=>read(v),change:(v,area="local")=>change({compactReader:{newValue:v}},area),navigate:url=>{win.location.href=url;mutation();}};
}
test("compact reader is enabled by default only on PDF routes, and responds to settings and SPA navigation",()=>{
 const f=fixture();assert.equal(f.marked(),false);
 f.read({compactReader:true});assert.equal(f.marked(),true);
 f.navigate("https://www.alphaxiv.org/abs/2503.02113");assert.equal(f.marked(),false);
 f.navigate("https://www.alphaxiv.org/pdf/2503.02113");assert.equal(f.marked(),true);
 f.change(false,"sync");assert.equal(f.marked(),true);
 f.change(false);assert.equal(f.marked(),false);
 f.change(true);assert.equal(f.marked(),true);
});
test("explicit opt-out is respected and a pending initial storage read cannot undo a new setting",()=>{
 const f=fixture();f.read({compactReader:false});assert.equal(f.marked(),false);
 const g=fixture();g.change(false);g.read({compactReader:true});assert.equal(g.marked(),false);
});
