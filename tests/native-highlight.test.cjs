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
test("only explicit native highlight commands",()=>{
 for(const s of ["Highlight","Highlight text","Add highlight","Yellow highlight"])assert.equal(H.isHighlightName(s),true);
 for(const s of ["Remove highlight","Ask AI","Highlight settings","Copy","Highlight and comment"])assert.equal(H.isHighlightName(s),false);
});

test("recognizes shortcut and action identifiers",()=>{
 for(const t of ["Highlight (H)","Highlight selected text","Add a highlight","highlight-button","selection-highlight-button","Highlighter"])assert.equal(H.isHighlightName(t),true);
 for(const t of ["Add note","Highlight settings","Highlight color picker","Highlight and comment"])assert.equal(H.isHighlightName(t),false);
});
test("reject unrelated tooltip actions",()=>{
 for(const t of ["Ask AI","Add note","Delete highlight","Copy text","highlight-settings"])assert.equal(H.negativeLabel(t),true);
 assert.equal(H.negativeLabel("Highlight text"),false);
});
test("icon-only highlighter identifier",()=>{
 const icon={getAttribute:a=>a==="class"?"lucide lucide-highlighter":"",querySelectorAll:()=>[]};
 assert.equal(H.iconIsHighlighter({querySelectorAll:()=>[icon]}),true);
 icon.getAttribute=a=>a==="class"?"lucide lucide-pencil":"";
 assert.equal(H.iconIsHighlighter({querySelectorAll:()=>[icon]}),false);
});
test("recognizes unlabelled Lucide highlighter geometry",()=>{
 const paths=["m9 11-6 6v3h9l3-3","m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"];
 const icon={getAttribute:()=>"",querySelectorAll:s=>s==="path[d]"?paths.map(d=>({getAttribute:()=>d})):[]};
 assert.equal(H.iconIsHighlighter({querySelectorAll:()=>[icon]}),true);
});

test("icon fingerprint ignores styling and changes with geometry",()=>{
 const make=(path,color)=>({localName:"svg",getAttribute:n=>n==="viewBox"?"0 0 24 24":color,querySelectorAll:()=>[{localName:"path",getAttribute:n=>n==="d"?path:n==="fill"?color:null}]});
 assert.equal(H.fingerprint(make("M1 2 L3 4","red")),H.fingerprint(make("M1 2 L3 4","blue")));
 assert.notEqual(H.fingerprint(make("M1 2 L3 4","red")),H.fingerprint(make("M2 3 L4 5","red")));
});
test("native action stops after consuming selection",()=>{
 let selected=true;const seen=[];
 class Event{constructor(type,opts){this.type=type;this.options=opts;}}
 const el={isConnected:true,ownerDocument:{defaultView:{PointerEvent:Event,MouseEvent:Event}},getBoundingClientRect:()=>({left:0,top:0,width:20,height:20}),dispatchEvent:e=>{seen.push(e.type);if(e.type==="mousedown")selected=false;}};
 assert.equal(H.activateNative(el,()=>selected),true);
 assert.deepEqual(seen,["pointerdown","mousedown"]);
});
test("native action sends full sequence once if selection persists",()=>{
 const seen=[];class Event{constructor(type){this.type=type;}}
 const el={isConnected:true,ownerDocument:{defaultView:{PointerEvent:Event,MouseEvent:Event}},getBoundingClientRect:()=>({left:0,top:0,width:20,height:20}),dispatchEvent:e=>seen.push(e.type)};
 assert.equal(H.activateNative(el,()=>true),true);
 assert.deepEqual(seen,["pointerdown","mousedown","pointerup","mouseup","click"]);
});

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

test("recognizes only explicit highlight removal commands",()=>{
 for(const t of ["Remove highlight","Delete highlight","Unhighlight","delete-highlight"])assert.equal(H.isRemoveHighlight(t),true);
 for(const t of ["Delete note","Delete all highlights","Remove bookmark","Highlight","Delete"])assert.equal(H.isRemoveHighlight(t),false);
});
test("recognizes explicit note deletion but not generic delete",()=>{
 assert.equal(H.isDeleteNote("Delete note"),true);
 assert.equal(H.isDeleteNote("Remove this note"),true);
 assert.equal(H.isDeleteNote("Delete"),false);
});
test("note removal requires empty-note evidence",()=>{
 const target={closest:()=>null,getAttribute:()=>null,hasAttribute:()=>false};
 const root=inputs=>({querySelectorAll:()=>inputs,querySelector:()=>null});
 assert.equal(H.emptyHighlightEvidence(target,root([])),false);
 assert.equal(H.emptyHighlightEvidence(target,root([{value:""}])),true);
 assert.equal(H.emptyHighlightEvidence(target,root([{value:"Keep this note"}])),false);
});

test("disappearance is not inferred if page was replaced",()=>{
 assert.equal(H.markStillVisible({}, {},{isConnected:false},"data-note-id:n",0,0),null);
});
test("an absent native annotation identity is no longer visible",()=>{
 const page={isConnected:true,querySelectorAll:()=>[]};
 assert.equal(H.markStillVisible({}, {},page,"data-note-id:n",0,0),false);
});
