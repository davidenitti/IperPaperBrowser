"use strict";
if(typeof IperPaperCore==="undefined"&&typeof importScripts==="function")importScripts("core.js");
const ID=/^(?:\d{4}\.\d{4,5}|[a-z][a-z.-]*\/\d{7})(?:v[1-9]\d*)?$/i;
const cache=new Map(),pending=new Map();
async function load(id){
 const hit=cache.get(id);if(hit&&Date.now()-hit.time<600000)return hit.value;
 if(pending.has(id))return pending.get(id);
 const job=(async()=>{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
  try{
   const r=await fetch("https://arxiv.org/html/"+id,{credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal});
   const u=new URL(r.url),actual=u.pathname.replace(/^\/html\//,"").replace(/\/$/,"");
   if(!r.ok||u.origin!=="https://arxiv.org"||!u.pathname.startsWith("/html/")||!ID.test(actual)||
      actual.replace(/v\d+$/,"")!==id.replace(/v\d+$/,"")||(/v\d+$/.test(id)&&actual!==id)||
      !/text\/html/i.test(r.headers.get("content-type")||""))throw Error("Matching arXiv HTML is unavailable.");
   const reader=r.body.getReader(),decoder=new TextDecoder(),chunks=[];let bytes=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;
    bytes+=value.byteLength;if(bytes>12*1024*1024){await reader.cancel();throw Error("Paper HTML exceeds size limit.");}
    chunks.push(decoder.decode(value,{stream:true}));
   }}finally{reader.releaseLock();}
   chunks.push(decoder.decode());
   const value={html:chunks.join(""),url:"https://arxiv.org/html/"+actual+"/"};
   if(cache.size>=3)cache.delete(cache.keys().next().value);
   cache.set(id,{time:Date.now(),value});return value;
  }finally{clearTimeout(timeout);}
 })();
 pending.set(id,job);
 try{return await job;}finally{pending.delete(id);}
}
const imageCache=new Map(),imagePending=new Map();
async function loadImage(raw,id){
 const source="https://arxiv.org/html/"+id+"/",url=IperPaperCore.safeAsset(raw,source);
 if(!url)throw Error("Invalid image URL.");
 if(imageCache.has(url))return imageCache.get(url);
 if(imagePending.has(url))return imagePending.get(url);
 const job=(async()=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{
   const r=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal});
   if(!r.ok||!IperPaperCore.safeAsset(r.url,source))throw Error("Image unavailable.");
   const mime=(r.headers.get("content-type")||"").split(";")[0].toLowerCase().trim();
   if(!/^image\/(?:png|jpeg|gif|webp|avif)$/.test(mime))throw Error("Unsupported image response.");
   const reader=r.body.getReader(),chunks=[];let size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024){await reader.cancel();throw Error("Image exceeds size limit.");}chunks.push(value);}}finally{reader.releaseLock();}
   let binary="";for(const chunk of chunks)for(let i=0;i<chunk.length;i+=8192)binary+=String.fromCharCode(...chunk.subarray(i,i+8192));
   const data="data:"+mime+";base64,"+btoa(binary);
   if(imageCache.size>=8)imageCache.delete(imageCache.keys().next().value);
   imageCache.set(url,data);return data;
  }finally{clearTimeout(timer);}
 })();
 imagePending.set(url,job);try{return await job;}finally{imagePending.delete(url);}
}
const titleCache=new Map();
async function lookupTitle(title){
 const key=IperPaperCore.titleKey(title);
 if(titleCache.has(key))return titleCache.get(key);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
 try{
  const url=new URL("https://export.arxiv.org/api/query");
  url.searchParams.set("search_query",'ti:"'+title.replace(/["\\]/g," ")+'"');
  url.searchParams.set("max_results","8");
  const response=await fetch(url.href,{credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal});
  if(!response.ok||new URL(response.url).origin!=="https://export.arxiv.org")throw Error("Title lookup unavailable.");
  const xml=await response.text();if(xml.length>1000000)throw Error("Title lookup too large.");
  if(titleCache.size>=32)titleCache.delete(titleCache.keys().next().value);
  titleCache.set(key,xml);return xml;
 }finally{clearTimeout(timeout);}
}
// Opening a tab in the background context also works after an async title lookup.
function openCitationTab(raw,sender,reply,native=false){
 const destination=native?IperPaperCore.nativeCitationDestination(raw,sender.url):IperPaperCore.citationDestination(raw,sender.url);
 if(!destination){reply({error:"Invalid citation destination."});return;}
 const options={url:destination,active:true};
 if(Number.isInteger(sender.tab?.id))options.openerTabId=sender.tab.id;
 chrome.tabs.create(options,tab=>{
  if(chrome.runtime.lastError||!tab)reply({error:chrome.runtime.lastError?.message||"Unable to open citation tab."});
  else reply({ok:true});
 });
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(!["iperpaper:get-html","iperpaper:get-image","iperpaper:lookup-title","iperpaper:open-citation"].includes(message?.type))return false;
 let url;try{url=new URL(sender.url);}catch{reply({error:"Invalid sender."});return false;}
 const current=url.pathname.replace(/^\/pdf\//,"").replace(/\/$/,"");
 if(url.protocol!=="https:"||!["www.alphaxiv.org","alphaxiv.org"].includes(url.hostname)||
    !url.pathname.startsWith("/pdf/")||!ID.test(current)||typeof message.id!=="string"||!ID.test(message.id)||
    current.replace(/v\d+$/,"")!==message.id.replace(/v\d+$/,"")||(/v\d+$/.test(current)&&current!==message.id)){
  reply({error:"Invalid paper request."});return false;
 }
 if(message.type==="iperpaper:open-citation"){
  if(typeof message.destination!=="string"||message.destination.length>2048){reply({error:"Invalid citation destination."});return false;}
  openCitationTab(message.destination,sender,reply,message.native===true);return true;
 }
 // Respect the reference setting; Firefox separately obtains required consent at installation.
 chrome.storage.local.get({remoteEnabled:true},settings=>{
  if(chrome.runtime.lastError||settings.remoteEnabled===false){reply({error:"Reference previews are disabled."});return;}
  if(message.type==="iperpaper:lookup-title"){
   if(typeof message.title!=="string"||message.title.length<12||message.title.length>350){reply({error:"Invalid title."});return;}
   lookupTitle(message.title).then(xml=>reply({xml}),e=>reply({error:e.message||"Title lookup unavailable."}));return;
  }
  if(message.type==="iperpaper:get-image"){
   if(typeof message.url!=="string"){reply({error:"Invalid image request."});return;}
   loadImage(message.url,message.id).then(data=>reply({data}),e=>reply({error:e.message||"Image unavailable."}));return;
  }
  load(message.id).then(value=>reply(value),e=>reply({error:e.message||"Unable to load arXiv HTML."}));
 });
 return true;
});
