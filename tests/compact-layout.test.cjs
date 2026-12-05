const test=require("node:test");
const assert=require("node:assert/strict");
const L=require("../src/compact-layout.js");
function fixture(){
 let marked=false,mutation,change,read;
 const listeners={};
 const doc={documentElement:{toggleAttribute(name,on){assert.equal(name,"data-iperpaper-compact-reader");marked=on;}}};
 const win={location:{href:"https://www.alphaxiv.org/pdf/2503.02113"},MutationObserver:class{constructor(cb){mutation=cb;}observe(){}},addEventListener(name,fn){listeners[name]=fn;}};
 const storage={onChanged:{addListener(cb){change=cb;}},local:{get(defaults,cb){assert.equal(defaults.compactReader,true);read=cb;}}};
 L.install(doc,win,storage,url=>/^https:\/\/www\.alphaxiv\.org\/(?:pdf|abs|overview)\//.test(url));
 return {marked:()=>marked,read:v=>read(v),change:(v,area="local")=>change({compactReader:{newValue:v}},area),navigate:url=>{win.location.href=url;mutation();}};
}
test("compact reader is enabled by default on paper routes, and responds to settings and SPA navigation",()=>{
 const f=fixture();assert.equal(f.marked(),false);
 f.read({compactReader:true});assert.equal(f.marked(),true);
 f.navigate("https://www.alphaxiv.org/abs/2503.02113");assert.equal(f.marked(),true);
 f.navigate("https://www.alphaxiv.org/overview/2503.02113");assert.equal(f.marked(),true);
 f.navigate("https://www.alphaxiv.org/");assert.equal(f.marked(),false);
 f.navigate("https://www.alphaxiv.org/pdf/2503.02113");assert.equal(f.marked(),true);
 f.change(false,"sync");assert.equal(f.marked(),true);
 f.change(false);assert.equal(f.marked(),false);
 f.change(true);assert.equal(f.marked(),true);
});
test("explicit opt-out is respected and a pending initial storage read cannot undo a new setting",()=>{
 const f=fixture();f.read({compactReader:false});assert.equal(f.marked(),false);
 const g=fixture();g.change(false);g.read({compactReader:true});assert.equal(g.marked(),false);
});

test("recognize only the native Abstract/Paper pair",()=>{
 const link=textContent=>({textContent,matches:()=>true});
 const indicator={textContent:"",matches:()=>false};
 assert.equal(L.isPaperSwitch({children:[indicator,link("Abstract"),link("Paper")]}),true);
 assert.equal(L.isPaperSwitch({children:[link("Abstract"),link("Comments")]}),false);
 assert.equal(L.isPaperSwitch({children:[link("Abstract"),link("Paper"),link("Other")]}),false);
});
test("both switch layouts align to the same workspace center and top",()=>{
 const workspace={left:46,right:1243,top:0,width:1197};
 const pdf={left:578,right:710,top:2,width:132,height:26};
 const abs={left:600,right:732,top:16,width:132,height:26};
 for(const rect of [pdf,abs]){
  const offset=L.switchOffset(rect,workspace);
  assert.equal((rect.left+rect.right)/2+offset.x,644.5);
  assert.equal(rect.top+offset.y,2);
 }
 assert.equal(L.switchOffset({...abs,top:100},workspace),null);
});
