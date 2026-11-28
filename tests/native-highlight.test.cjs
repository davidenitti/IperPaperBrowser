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

