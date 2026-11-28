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
