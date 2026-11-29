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

test("sentences include author-year citations across italic text fragments",()=>{
 const text="Deep neural networks are often considered mysterious and different from other model classes, with behaviour that can defy the conventional wisdom about generalization. When asked what makes deep learning different, it is common to point to phenomena such as overparametrization, double descent, and benign overfitting (Zhang et al., 2021; Nakkiran et al., 2020; Belkin et al., 2019; Shazeer et al., 2017). Another sentence.";
 const expected=text.slice(text.indexOf("When"),text.indexOf(" Another sentence"));
 for(const word of ["When","double","descent","overfitting","Shazeer"]){
  const r=H.sentence(text,text.indexOf(word));assert.equal(text.slice(r.start,r.end),expected);
 }
});
test("adjacent sentences with missing PDF spaces remain separate",()=>{
 const t="First sentence.Second sentence (Smith et al., 2020).Third sentence.";
 for(const [word,want] of [["First","First sentence."],["Second","Second sentence (Smith et al., 2020)."],["Third","Third sentence."]]){
  const r=H.sentence(t,t.indexOf(word));assert.equal(t.slice(r.start,r.end),want);
 }
});
test("trailing citations and sentence-ending etc are retained without merging sentences",()=>{
 for(const [text,word,want] of [
  ["This is a result. [12] Another result.","result","This is a result. [12]"],
  ["We consider models, algorithms, etc. Another approach.","models","We consider models, algorithms, etc."],
  ["We use e.g. this example. Next.","example","We use e.g. this example."],
  ["We use 3.14 as a threshold. Next.","threshold","We use 3.14 as a threshold."]
 ]){
  const r=H.sentence(text,text.indexOf(word));assert.equal(text.slice(r.start,r.end),want);
 }
});
test("whole visual rows join a wrap after a short italic span at the right margin",()=>{
 const item=(text,left,right,top,height=20)=>({node:{data:text},r:{left,right,top,bottom:top+height,height}});
 const items=[
  item("Earlier paragraph.",40,400,0),
  item("When asked what makes deep learning different,",40,700,60),
  item("it is common to point to phenomena such as",40,590,88),
  item("overparametrization,",590,760,87),
  item("double",760,825,87),
  item("descent,",40,120,116),
  item("and benign overfitting (Zhang et al., 2021;",125,800,116),
  item("Nakkiran et al., 2020).",40,400,144),
  item("Different column.",880,1100,60),
 ];
 const r=H.lineRun(items,4);
 assert.equal(r.first,1);assert.equal(r.last,7);
 assert.deepEqual(r.rows.map(x=>[x.start,x.end]),[[1,1],[2,4],[5,6],[7,7]]);
});
