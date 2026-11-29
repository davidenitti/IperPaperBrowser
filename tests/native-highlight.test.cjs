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

test("uniform SVG fill composites once and mixed colors are left alone",()=>{
 const layer={opacity:"1",mixBlendMode:"normal",filter:"none"};
 const yellow={display:"inline",visibility:"visible",opacity:"1",fillOpacity:"1",mixBlendMode:"normal",stroke:"none",filter:"none",mask:"none",fill:"rgba(255, 215, 0, 0.25)"};
 assert.deepEqual(H.uniformPaint([yellow,yellow],layer),{key:"255-215-0-0.25",rgb:[255,215,0],alpha:.25});
 assert.equal(H.uniformPaint([yellow,{...yellow,fill:"rgba(0, 215, 255, 0.25)"}],layer),null);
 assert.equal(H.uniformPaint([yellow,{...yellow,fill:"rgba(255, 215, 0, 0.4)"}],layer),null);
 assert.equal(H.uniformPaint([yellow,{...yellow,stroke:"red"}],layer),null);
 assert.equal(H.uniformPaint([yellow],{...layer,opacity:".5"}),null);
});
test("SVG duplicate detection uses path fill instead of multiline bounding box",()=>{
 const win={DOMPoint:class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}}};
 const path={getScreenCTM:()=>({inverse:()=>({})}),getBoundingClientRect:()=>({left:0,right:400,top:0,bottom:42}),isPointInFill:p=>p.y<22||p.x<100};
 assert.equal(H.fillOverlaps(path,{left:120,right:380,top:20,bottom:40},win),false);
 assert.equal(H.fillOverlaps(path,{left:20,right:80,top:20,bottom:40},win),true);
 assert.equal(H.fillOverlaps(path,{left:10,right:390,top:2,bottom:20},win),true);
 assert.equal(H.fillOverlaps(path,{left:120,right:380,top:19,bottom:39},win),false);
});
test("thin rectangle overlap between adjacent rows does not block next sentence",()=>{
 const old={left:0,right:400,top:0,bottom:23};
 assert.equal(H.coreOverlap({left:0,right:400,top:20,bottom:40},old),false);
 assert.equal(H.coreOverlap({left:0,right:400,top:2,bottom:22},old),true);
});
test("section titles and enlarged standalone headings are isolated from prose",()=>{
 const item=(text,left,right,top,height=20)=>({node:{data:text},r:{left,right,top,bottom:top+height,height}});
 const rows=[item("2.1 Generalization",40,350,0,22),item("The next sentence starts here.",40,700,34),item("A second sentence.",40,500,62)];
 assert.equal(H.lineRun(rows,1).first,1);
 assert.equal(H.lineRun(rows,0).last,0);
 const title=[item("Understanding deep learning",150,650,0,29),item("This paper explains the topic.",40,700,39),item("Further details.",40,600,67)];
 assert.equal(H.lineRun(title,1).first,1);
});

test("only the live-tested uniform gold paint enables multiply correction",()=>{
 const layer={opacity:"1",mixBlendMode:"normal"};
 const yellow={display:"inline",visibility:"visible",opacity:"1",fillOpacity:"1",mixBlendMode:"normal",stroke:"none",fill:"rgba(255, 215, 0, 0.25)"};
 assert.equal(H.useGoldPaint([yellow,yellow],layer),true);
 assert.equal(H.useGoldPaint([yellow,{...yellow,fill:"rgba(0, 215, 255, 0.25)"}],layer),false);
 assert.equal(H.useGoldPaint([{...yellow,fill:"rgba(255, 215, 0, 0.4)"}],layer),false);
 assert.equal(H.useGoldPaint([{...yellow,fill:"rgb(255, 245, 191)"}],layer),false);
 assert.equal(H.useGoldPaint([yellow],{...layer,opacity:".5"}),false);
 assert.equal(H.useGoldPaint([{...yellow,stroke:"red",strokeOpacity:"1"}],layer),false);
});

test("gold paint supports mixed colors, hidden paths and separate native alpha",()=>{
 const layer={opacity:"1",mixBlendMode:"normal"};
 const gold={display:"inline",visibility:"visible",opacity:"1",fillOpacity:"1",mixBlendMode:"normal",stroke:"none",fill:"rgba(255, 215, 0, 0.25)"};
 const blue={...gold,fill:"rgba(0, 215, 255, 0.25)"};
 assert.deepEqual(H.goldPathIndices([gold,blue,gold],layer),[0,2]);
 assert.deepEqual(H.goldPathIndices([gold,{...gold,fill:"rgb(255, 215, 0)",fillOpacity:".25"},{...gold,display:"none"}],layer),[0,1]);
 assert.deepEqual(H.goldPathIndices([gold,{...gold,fill:"url(#gradient)"}],layer),[]);
 assert.deepEqual(H.goldPathIndices([gold],{...layer,opacity:".5"}),[]);
});
test("save guard releases when a native mark appears and cannot block re-highlighting after deletion",()=>{
 let covered=false,release=0,callback,poll,timeout,disconnected=0;
 const win={MutationObserver:class{constructor(cb){callback=cb;}observe(){}disconnect(){disconnected++;}},setTimeout(fn){timeout=fn;return 1;},clearTimeout(){},setInterval(fn){poll=fn;return 2;},clearInterval(){}};
 const page={isConnected:true};
 const guard=H.watchPendingSave(win,page,()=>covered,()=>release++);
 guard.check();assert.equal(release,0);
 covered=true;callback([]);assert.equal(release,1);
 covered=false;guard.check();poll();timeout();assert.equal(release,1);assert.equal(disconnected,1);
});
test("native path deletion releases an unconfirmed save reservation",()=>{
 let callback,released=0;
 const win={MutationObserver:class{constructor(cb){callback=cb;}observe(){}disconnect(){}},setTimeout(){return 1;},clearTimeout(){},setInterval(){return 2;},clearInterval(){}};
 H.watchPendingSave(win,{isConnected:true},()=>false,()=>released++);
 callback([{type:"childList",target:{closest:()=>({})},removedNodes:[{nodeType:1,localName:"path"}]}]);
 assert.equal(released,1);
});
