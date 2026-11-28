const test=require("node:test");
const assert=require("node:assert/strict");
global.IperPaperCore=require("../src/core.js");
const P=require("../src/pdf-preview.js");
const row=(text,y,x=.12,right=.88)=>({text,y,bottom:y+.02,x,right});
test("statement crop stops before the proof and excludes prior prose",()=>{
 const pages=[{number:7,rows:[row("Prior prose",.10),row("Theorem 4.2 (Strict hierarchy).",.24),row("Consider the following claims.",.28),row("More precisely:",.35),row("The second construction.",.43),row("The proof of Theorem 4.2 is deferred to Appendix B.2.",.5)]}];
 const r=P.statementRegions("theorem:4.2",pages);
 assert.equal(r.length,1);assert.ok(r[0].top>.2&&r[0].bottom<.5);
});
test("statement can continue from page 6 to page 7",()=>{
 const pages=[{number:6,rows:[row("Theorem 4.2 (Strict hierarchy).",.72),row("Consider the following claims.",.78),row("First displayed expression.",.86),row("6",.95,.49,.51)]},{number:7,rows:[row("More precisely:",.10),row("The first construction.",.15),row("The second construction.",.25),row("The proof of Theorem 4.2 is deferred to Appendix B.2.",.45)]}];
 const r=P.statementRegions("theorem:4.2",pages);
 assert.deepEqual(r.map(x=>x.number),[6,7]);assert.ok(r[0].bottom<.95&&r[1].bottom<.45);
 assert.equal(P.statementRegions("theorem:4.2",[pages[1]]),null);
 assert.equal(P.statementRegions("theorem:4.2",[pages[0],{...pages[1],number:8}]),null);
});
test("no guess for ambiguous headings, missing boundaries or two-column-only text",()=>{
 const p={number:1,rows:[row("Theorem 4.2.",.15),row("A claim.",.2),row("Theorem 4.2.",.3),row("Proof.",.4)]};
 assert.equal(P.statementRegions("theorem:4.2",[p]),null);
 assert.equal(P.statementRegions("theorem:4.2",[{number:1,rows:[row("Theorem 4.2.",.15),row("A claim.",.2)]}]),null);
 assert.equal(P.statementRegions("theorem:4.2",[{number:1,rows:[row("Theorem 4.2.",.15,.1,.45),row("A claim.",.2,.1,.45),row("Proof.",.4,.1,.45)]}]),null);
});

test("plain numbered heading and numbered list items are preserved",()=>{
 const pages=[{number:7,rows:[row("Theorem 4.2.",.15),row("1 First claim.",.2),row("2 Second claim.",.3),row("Proof.",.4)]}];
 const r=P.statementRegions("theorem:4.2",pages);
 assert.equal(r.length,1);assert.ok(r[0].bottom>.3&&r[0].bottom<.4);
});
