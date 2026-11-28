const test=require("node:test");
const assert=require("node:assert/strict");
const H=require("../src/native-highlight.js");
for(const [text,word,expected] of [
 ["First sentence. Second sentence spans lines. Last sentence.","spans","Second sentence spans lines."],
 ["We use Fig. 3 and Eq. 2. Next sentence.","Fig","We use Fig. 3 and Eq. 2."],
 ["Smith et al. report 3.14 as a result. Next.","report","Smith et al. report 3.14 as a result."],
 ["A method (e.g. this one) works! Another method?","works","A method (e.g. this one) works!"],
 ["  No final punctuation  ","final","No final punctuation"]
])test(word,()=>{const r=H.sentence(text,text.indexOf(word));assert.equal(text.slice(r.start,r.end),expected);});
test("recognizes native Save note including keyboard shortcut",()=>{
 for(const t of ["Save note","Save note Ctrl+↵","Save note (Ctrl+Enter)","Save note ⌘↩","save-note"])assert.equal(H.isSaveNote(t),true);
 for(const t of ["Note","Ask AI","Delete note","Save note and ask AI","Save notes settings"])assert.equal(H.isSaveNote(t),false);
});
test("only empty note may be automatically saved",()=>{
 assert.equal(H.noteEmpty({value:""}),true);
 assert.equal(H.noteEmpty({value:" \n"}),true);
 assert.equal(H.noteEmpty({textContent:"\u200b"}),true);
 assert.equal(H.noteEmpty({value:"My note"}),false);
});
test("note tab selected state",()=>{
 const tab=active=>({getAttribute:n=>n==="aria-selected"?String(active):null});
 assert.equal(H.modeOf(tab(true),tab(false)),"note");
 assert.equal(H.modeOf(tab(false),tab(true)),"ask");
});


test("line overlap rejects adjacent rectangles and detects partial coverage",()=>{
 const a={left:10,right:100,top:10,bottom:22};
 assert.equal(H.rectOverlap(a,{left:90,right:150,top:11,bottom:21}),true);
 assert.equal(H.rectOverlap(a,{left:100,right:150,top:10,bottom:22}),false);
 assert.equal(H.rectOverlap(a,{left:10,right:100,top:22,bottom:34}),false);
});
test("colored mark recognition rejects transparent and neutral colors",()=>{
 for(const c of ["rgb(255, 220, 0)","rgba(255, 100, 100, 0.3)"])assert.equal(H.coloredValue(c),true);
 for(const c of ["rgba(255, 220, 0, 0)","rgb(120, 120, 120)","none"])assert.equal(H.coloredValue(c),false);
});
test("recently saved overlapping DOM ranges are blocked, disjoint ranges allowed",()=>{
 function mock(a,b){
  return {startContainer:{isConnected:true},endContainer:{isConnected:true},cloneRange(){return {p:0,collapse(start){this.p=start?a:b;},compareBoundaryPoints(how,other){return Math.sign(this.p-other.p);}};}};
 }
 assert.equal(H.rangesOverlap(mock(10,30),mock(25,40)),true);
 assert.equal(H.rangesOverlap(mock(10,30),mock(30,40)),false);
});
test("unlabelled colored overlay blocks a partially overlapping sentence",()=>{
 const mark={isConnected:true,namespaceURI:"http://www.w3.org/1999/xhtml",localName:"div",closest:()=>null,matches:()=>false,getAttribute:()=>null,hasAttribute:()=>false,getClientRects:()=>[{left:50,right:100,top:10,bottom:25}]};
 const page={getBoundingClientRect:()=>({width:600}),querySelectorAll:()=>[mark]};
 const layer={closest:()=>page};
 const doc={defaultView:{getComputedStyle:()=>({display:"block",visibility:"visible",opacity:"1",backgroundColor:"rgba(255, 220, 0, 0.3)"})}};
 const range=(left,right,top,bottom)=>({getClientRects:()=>[{left,right,top,bottom,width:right-left,height:bottom-top}]});
 assert.equal(H.rangeOverlapsHighlight(doc,layer,range(90,180,10,25)),true);
 assert.equal(H.rangeOverlapsHighlight(doc,layer,range(110,180,10,25)),false);
 assert.equal(H.nativeHighlightAt(doc,layer,75,17),true);
 assert.equal(H.nativeHighlightAt(doc,layer,150,17),false);
});
