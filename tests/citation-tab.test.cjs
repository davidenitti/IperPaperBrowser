const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const core=require("../src/core.js");
function setup(){
 let handler;const tabs=[];
 const chrome={runtime:{onMessage:{addListener(fn){handler=fn;}}},tabs:{create(options,callback){tabs.push(options);callback({id:9});}}};
 vm.runInNewContext(fs.readFileSync(require.resolve("../src/background.js"),"utf8"),{IperPaperCore:core,chrome,URL});
 return {handler,tabs};
}
test("citation opens a separate foreground tab with the original tab as opener",()=>{
 const {handler,tabs}=setup();let reply;
 assert.equal(handler({type:"iperpaper:open-citation",id:"2611.22962",destination:"https://www.alphaxiv.org/pdf/2507.07955"},{url:"https://www.alphaxiv.org/pdf/2611.22962",tab:{id:5}},r=>reply=r),true);
 assert.equal(tabs.length,1);assert.equal(tabs[0].url,"https://www.alphaxiv.org/pdf/2507.07955");assert.equal(tabs[0].active,true);assert.equal(tabs[0].openerTabId,5);assert.equal(reply.ok,true);
});
test("unsafe citation destination does not open a tab",()=>{
 const {handler,tabs}=setup();let reply;
 handler({type:"iperpaper:open-citation",id:"2611.22962",destination:"javascript:alert(1)"},{url:"https://www.alphaxiv.org/pdf/2611.22962",tab:{id:5}},r=>reply=r);
 assert.equal(tabs.length,0);assert.ok(reply.error);
});

test("external reference opens in new tab",()=>{
 const {handler,tabs}=setup();let reply;
 const url="https://www.cartesia.ai/blog/from-tokens-to-bytes-part-1";
 handler({type:"iperpaper:open-citation",id:"2611.22962",destination:url},{url:"https://www.alphaxiv.org/pdf/2611.22962",tab:{id:5}},r=>reply=r);
 assert.equal(tabs.length,1);assert.equal(tabs[0].url,url);assert.equal(tabs[0].openerTabId,5);assert.equal(reply.ok,true);
});
test("same paper cannot be opened from citation handler",()=>{
 const {handler,tabs}=setup();let reply;
 handler({type:"iperpaper:open-citation",id:"2611.22962",destination:"https://arxiv.org/abs/2611.22962v2"},{url:"https://www.alphaxiv.org/pdf/2611.22962",tab:{id:5}},r=>reply=r);
 assert.equal(tabs.length,0);assert.ok(reply.error);
});

test("network requests are rejected when previews are disabled",()=>{
 let handler;let reply;
 const chrome={runtime:{onMessage:{addListener(fn){handler=fn;}}},storage:{local:{get(defaults,cb){assert.equal(defaults.remoteEnabled,true);cb({remoteEnabled:false});}}}};
 vm.runInNewContext(fs.readFileSync(require.resolve("../src/background.js"),"utf8"),{IperPaperCore:core,chrome,URL});
 for(const type of ["iperpaper:get-html","iperpaper:get-image","iperpaper:lookup-title"]){
  handler({type,id:"2611.22962"},{url:"https://www.alphaxiv.org/pdf/2611.22962"},r=>reply=r);
  assert.match(reply.error,/disabled/);
 }
});

test("native Scholar URL is opened in a new tab without changing its query",()=>{
 const {handler,tabs}=setup();let reply;
 const url=core.scholarSearch("[Coo88] Stephen A Cook. Short propositional formulas represent nondeterministic computations. Information Processing Letters , 26(5):269–270, 1988. 1");
 handler({type:"iperpaper:open-citation",id:"2611.11832",destination:url},{url:"https://www.alphaxiv.org/pdf/2611.11832",tab:{id:5}},r=>reply=r);
 assert.equal(tabs.length,1);assert.equal(tabs[0].url,url);assert.equal(tabs[0].openerTabId,5);assert.equal(reply.ok,true);
});

test("native exclusive paper link is opened exactly as supplied in a separate tab",()=>{
 const {handler,tabs}=setup();let reply;
 const url="https://www.alphaxiv.org/abs/2610.exponential-time-hypothesis-refutation";
 handler({type:"iperpaper:open-citation",id:"2611.11832",destination:url,native:true},{url:"https://www.alphaxiv.org/pdf/2611.11832",tab:{id:5}},r=>reply=r);
 assert.equal(tabs.length,1);assert.equal(tabs[0].url,url);assert.equal(tabs[0].openerTabId,5);assert.equal(reply.ok,true);
});

test("native external citation opens while reading an exclusive alphaXiv publication",()=>{
 const {handler,tabs}=setup();let reply;
 const id="2610.exponential-time-hypothesis-refutation";
 const sender={url:"https://www.alphaxiv.org/pdf/"+id,tab:{id:5}};
 const destination="https://doi.org/10.1145/800157.805047";
 assert.equal(handler({type:"iperpaper:open-citation",id,destination,native:true},sender,r=>reply=r),true);
 assert.equal(tabs.length,1);assert.equal(tabs[0].url,destination);assert.equal(tabs[0].active,true);assert.equal(tabs[0].openerTabId,5);assert.equal(reply.ok,true);
 for(const type of ["iperpaper:get-html","iperpaper:get-image","iperpaper:lookup-title"]){
  assert.equal(handler({type,id},sender,r=>reply=r),false);assert.ok(reply.error);
 }
 handler({type:"iperpaper:open-citation",id:"2611.11832",destination,native:true},sender,r=>reply=r);
 assert.ok(reply.error);assert.equal(tabs.length,1);
 handler({type:"iperpaper:open-citation",id,destination:sender.url,native:true},sender,r=>reply=r);
 assert.ok(reply.error);assert.equal(tabs.length,1);
 handler({type:"iperpaper:open-citation",id,destination,native:true},{url:"https://example.com/pdf/"+id,tab:{id:5}},r=>reply=r);
 assert.ok(reply.error);assert.equal(tabs.length,1);
});
