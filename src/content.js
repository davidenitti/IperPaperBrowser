"use strict";
const IP_STYLE=":host{all:initial;position:fixed;z-index:2147483647;display:none;color-scheme:light dark;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box}\n.card{box-sizing:border-box;width:max-content;max-width:min(660px,calc(100vw - 24px));min-width:0;max-height:min(65vh,560px);overflow:auto;background:light-dark(#fff,#202124);color:light-dark(#17202c,#e8eaed);border:1px solid light-dark(#cbd5e1,#51545a);border-radius:10px;box-shadow:0 10px 32px #0004;padding:12px 15px;font:14px/1.5 system-ui,sans-serif;overscroll-behavior:contain}\nheader{font-weight:650;font-size:13px;border-bottom:1px solid #8885;padding-bottom:7px;margin-bottom:8px}\n.body{max-width:100%;overflow:auto;overflow-wrap:anywhere}\n.body figure{margin:0}.body img{display:block;max-width:100%;max-height:420px;object-fit:contain;margin:6px auto}\n.body figcaption{font-size:12px;margin:6px 0}.body p{margin:6px 0}\n.body table{border-collapse:collapse;font-size:12px;margin:6px 0;width:max-content}\n.body:not([data-kind=table]) td,.body:not([data-kind=table]) th{padding:3px 6px;border:1px solid #8885;white-space:nowrap}\n.body[data-kind=equation] td,.body[data-kind=equation] th{border:0}\n.body math{font-size:1.15em;overflow:visible}.body math[display=block]{margin:8px 0}\na{color:light-dark(#1757b1,#9ac3ff);text-decoration:underline}";
(()=>{
 const C=IperPaperCore,P=IperPaperPaper,PDF=IperPaperPDF;
 function fullCaption(target,key){
  const text=P.mainCaption(target,key);if(!text)return null;
  const box=document.createElement("div");box.className="ip-main-caption";
  const caption=document.createElement("p");caption.textContent=text;caption.className="ip-caption-text";
  box.append(caption);
  return box;
 }
 const LINK=".annotationLayer a,.linkAnnotation a,[data-annotation-id] a,.annotationLayer .linkAnnotation,[data-annotation-id][role=link]",PAGE=".page,[data-page-number]";
 const host=document.createElement("div");host.id="iperpaper-browser-preview";
 const shadow=host.attachShadow({mode:"closed"}),style=document.createElement("style");style.textContent=IP_STYLE+"\n.body svg:not(.katex svg),.body canvas{display:block;max-width:100%;height:auto;margin:4px auto}.ip-figure-warning{font-size:12px;font-style:italic;opacity:.8}\n.card:has(.body[data-kind=figure]){padding:9px 12px;max-width:min(620px,calc(100vw - 24px));max-height:calc(100vh - 24px)}\n.card:has(.body[data-kind=figure]) header{padding-bottom:5px;margin-bottom:5px}\n.body[data-kind=figure] img,.body[data-kind=figure] svg:not(.katex svg),.body[data-kind=figure] canvas{display:block;max-width:100%;max-height:min(34vh,260px);width:auto;height:auto;object-fit:contain;margin:3px auto}\n.body[data-kind=figure] .ip-main-caption{margin-top:5px}\n.body[data-kind=figure] .ip-caption-text{font-size:12px;line-height:1.35;margin:0;display:block;overflow:visible}\n";
 const card=document.createElement("div");card.className="card";card.setAttribute("role","region");card.setAttribute("aria-label","Reference preview");
 const header=document.createElement("header"),body=document.createElement("div");
 body.className="body";card.append(header,body);const mathStyle=document.createElement("style");
 mathStyle.textContent=IP_KATEX_CSS+"\n.body[data-kind=equation] table{font-size:14px}.body .katex-display{margin:.2em 0}.body .katex .katex-html{overflow-wrap:normal}.body .katex .katex-mathml math{margin:0}";
 const tableStyle=document.createElement("style");tableStyle.textContent=".card:has(.body[data-kind=table]){max-width:min(900px,calc(100vw - 24px));max-height:calc(100vh - 24px)}\n.card:has(.body[data-kind=table]) header{position:sticky;top:0;background:light-dark(#fff,#202124);z-index:1}\n.body[data-kind=table]{font-family:\"Times New Roman\",serif;font-size:13px;line-height:1.35}\n.body[data-kind=table] figure{margin:0}\n.body[data-kind=table] table{margin:7px auto 2px;border-collapse:collapse;font:inherit;width:max-content;max-width:none}\n.body[data-kind=table] td,.body[data-kind=table] th{border:0;padding:2px 6px;font-weight:inherit;text-align:center;vertical-align:middle;white-space:nowrap}\n.body[data-kind=table] td:first-child,.body[data-kind=table] th:first-child{text-align:left}\n.body[data-kind=table] figcaption,.body[data-kind=table] caption{font:inherit;text-align:left;white-space:normal;margin:3px 0 6px}\n.body[data-kind=table] caption{caption-side:top}\n";
 tableStyle.textContent+=" .body[data-kind=table]{min-width:0;width:auto;max-width:100%;overflow-x:auto;overflow-y:visible}\n.body[data-kind=table] table{display:table!important}\n.body[data-kind=table] thead{display:table-header-group!important}\n.body[data-kind=table] tbody{display:table-row-group!important}\n.body[data-kind=table] tfoot{display:table-footer-group!important}\n.body[data-kind=table] tr{display:table-row!important}\n.body[data-kind=table] td,.body[data-kind=table] th{display:table-cell!important}\n.body[data-kind=table] caption{display:table-caption!important}\n";
 shadow.append(style,mathStyle,tableStyle,card);document.documentElement.append(host);
 let current=null,serial=0,showTimer,hideTimer,raf=0,mouse=null,route=location.href,enabled=false;
 const cache=new Map(),resolved=new Map();
 chrome.storage.local.get({remoteEnabled:true},v=>{if(!chrome.runtime.lastError){enabled=v.remoteEnabled!==false;if(enabled)prefetchPaper();else close();}});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&changes.remoteEnabled){enabled=changes.remoteEnabled.newValue!==false;if(enabled)prefetchPaper();else{cache.clear();resolved.clear();close();}}});
 function versionedId(){
  const id=C.paperId(location.href);if(!id)return null;
  return C.assetVersion(id,performance.getEntriesByType("resource").map(r=>r.name));
 }
 function loadPaper(id){
  if(!enabled)return Promise.reject(Error("Reference previews are disabled."));
  if(cache.has(id))return cache.get(id);
  const promise=new Promise((resolve,reject)=>{
   chrome.runtime.sendMessage({type:"iperpaper:get-html",id},r=>{
    if(chrome.runtime.lastError){reject(Error(chrome.runtime.lastError.message));return;}
    if(!r||r.error){reject(Error(r?.error||"arXiv HTML unavailable."));return;}
    if(!enabled){reject(Error("Reference previews are disabled."));return;}
    try{const index=P.parse(r.html,r.url);if(!index.count&&!index.citationCount)throw Error("No structured reference targets found.");resolved.set(id,index);if(resolved.size>3)resolved.delete(resolved.keys().next().value);resolve(index);}catch(e){reject(e);}
   });
  });
  cache.set(id,promise);if(cache.size>3)cache.delete(cache.keys().next().value);
  promise.catch(()=>{if(cache.get(id)===promise)cache.delete(id);});return promise;
 }
 const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 function fetchAsset(url,id){
  return new Promise((resolve,reject)=>chrome.runtime.sendMessage({type:"iperpaper:get-image",url,id},r=>{
   if(chrome.runtime.lastError||!r?.data)reject(Error(r?.error||"Image unavailable"));else resolve(r.data);
  }));
 }
 function prefetchPaper(){
  const id=versionedId();if(enabled&&id)loadPaper(id).catch(()=>{});
 }
 function textFor(link){
  const direct=C.norm(link.textContent);if(direct&&C.typed(direct))return {text:direct,context:direct};
  const page=link.closest(PAGE),rect=link.getBoundingClientRect();
  if(!page||!rect.width||!rect.height)return {text:direct,context:direct};
  const items=[],near=[];
  for(const span of page.querySelectorAll(".textLayer span")){
   const r=span.getBoundingClientRect();
   if(!r.width||!r.height||r.bottom<rect.top-3||r.top>rect.bottom+3||r.right<rect.left-Math.max(150,rect.height*9)||r.left>rect.right+40||span.querySelector("span"))continue;
   near.push({x:r.left,y:r.top,t:span.textContent});
   if(!overlap(r,rect))continue;
   const walker=document.createTreeWalker(span,NodeFilter.SHOW_TEXT);let node;
   while((node=walker.nextNode())){
    if(node.length>500)continue;
    const range=document.createRange();
    for(let i=0;i<node.length;i++){
     range.setStart(node,i);range.setEnd(node,i+1);
     const b=range.getBoundingClientRect(),x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
     if(b.width>0&&x>=rect.left-1&&x<=rect.right+1&&y>=rect.top-2&&y<=rect.bottom+2)items.push({x:b.left,right:b.right,y:b.top,bottom:b.bottom,t:node.data[i]});
    }
   }
  }
  const order=(a,b)=>Math.abs(a.y-b.y)>4?a.y-b.y:a.x-b.x;
  const sorted=items.sort(order);let selected="";
  for(let i=0;i<sorted.length;i++){
   const prev=sorted[i-1],item=sorted[i];
   // PDF text spans may omit a literal space between separately positioned glyphs.
   if(prev&&item.x-prev.right>Math.max(1,(item.bottom-item.y)*.13)&&!selected.endsWith(" ")&&!/^\s/.test(item.t))selected+=" ";
   selected+=item.t;
  }
  return {text:C.norm(selected)||direct,context:near.sort(order).map(x=>x.t).join(" ")};
 }
 function canonical(el){
  const link=el?.closest?.(LINK);
  if(!link||!link.closest(PAGE))return null;
  return link.matches("a")?link:link.querySelector("a")||link;
 }
 function linkAt(x,y){
  const stack=document.elementsFromPoint(x,y);
  for(const el of stack){
   if(el===host)return null;
   const link=canonical(el);if(link)return link;
  }
  // The reader can put a native hover label above the annotation or use a
  // pointer-events:none layer. Fall back to the rectangles on the current page.
  const page=stack.map(el=>el.closest?.(PAGE)).find(Boolean);
  if(!page)return null;
  const candidates=new Set();
  for(const el of page.querySelectorAll(LINK)){
   const link=canonical(el);if(!link)continue;
   const r=link.getBoundingClientRect();
   if(r.width&&r.height&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)candidates.add(link);
  }
  return candidates.size===1?[...candidates][0]:null;
 }
 function internal(link){
  const raw=link.getAttribute("href");
  if(raw===null||raw==="")return "";
  if(raw.startsWith("#"))return raw;
  try{const u=new URL(raw,location.href);if(u.origin===location.origin&&u.pathname===location.pathname&&u.hash)return u.hash;}catch{}
  return null;
 }
 function metadata(link){
  const section=link.closest(".linkAnnotation,[data-annotation-id]");
  const labels=[];
  for(const el of new Set([link,section])){
   if(!el)continue;
   for(const name of ["title","aria-label","data-tooltip","data-tooltip-content","data-label"]){
    const value=el.getAttribute(name);if(value)labels.push(value);
   }
   for(const id of (el.getAttribute("aria-describedby")||"").split(/\s+/)){
    if(id){const description=document.getElementById(id);if(description)labels.push(description.textContent);}
   }
  }
  return labels;
 }
 let nativeObserver=null,nativeFrame=0,nativeTimer=0;
 const hiddenNative=new Map(),savedTitles=new Map();
 function restoreNative(){
  nativeObserver?.disconnect();nativeObserver=null;
  if(nativeFrame)cancelAnimationFrame(nativeFrame);nativeFrame=0;
  clearTimeout(nativeTimer);nativeTimer=0;
  for(const [el,old] of hiddenNative){
   if(old===null)el.removeAttribute("data-iperpaper-hide-native");else el.setAttribute("data-iperpaper-hide-native",old);
  }
  hiddenNative.clear();
  for(const [el,title] of savedTitles)if(el.isConnected&&!el.hasAttribute("title"))el.setAttribute("title",title);
  savedTitles.clear();
 }
 function suppressNative(link,key){
  const [kind,num]=key.split(":");
  function matches(text){
   const t=C.norm(text);
   return C.typed(t)===key||t===num||t==="("+num+")";
  }
  for(const el of new Set([link,link.closest(".linkAnnotation,[data-annotation-id]")])){
   if(el?.hasAttribute("title")&&matches(el.getAttribute("title"))){
    savedTitles.set(el,el.getAttribute("title"));el.removeAttribute("title");
   }
  }
  function scan(){
   nativeFrame=0;
   if(current!==link||host.style.display==="none")return;
   const r=link.getBoundingClientRect();
   const candidates=document.querySelectorAll('[role="tooltip"],[data-radix-popper-content-wrapper],[data-state="delayed-open"],[data-state="instant-open"]');
   for(const el of candidates){
    if(el===host||el.contains(host)||!matches(el.textContent))continue;
    const wrapper=el.closest("[data-radix-popper-content-wrapper]")||el;
    // Do not suppress complex native cards or anything far from this link.
    if(!matches(wrapper.textContent)||wrapper.querySelector("img,button,a"))continue;
    const box=wrapper.getBoundingClientRect();
    if(!box.width||!box.height||box.width>240||box.height>100||
       box.right<r.left-160||box.left>r.right+160||box.bottom<r.top-160||box.top>r.bottom+160)continue;
    if(!hiddenNative.has(wrapper)){
     hiddenNative.set(wrapper,wrapper.getAttribute("data-iperpaper-hide-native"));
     wrapper.setAttribute("data-iperpaper-hide-native","");
    }
   }
  }
  function schedule(){if(!nativeFrame)nativeFrame=requestAnimationFrame(scan);}
  nativeObserver=new MutationObserver(schedule);
  nativeObserver.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["data-state","role","aria-hidden"]});
  scan();
  // Native tooltip may use a delayed portal or CSS transition.
  nativeTimer=setTimeout(schedule,450);
 }
 const nativeStyle=document.createElement("style");
 nativeStyle.textContent="[data-iperpaper-hide-native]{visibility:hidden!important;pointer-events:none!important}";
 document.documentElement.append(nativeStyle);
 function close(){
  restoreNative();
  clearTimeout(showTimer);clearTimeout(hideTimer);hideTimer=0;serial++;current=null;host.style.display="none";body.replaceChildren();
 }
 function delayClose(){if(current&&!hideTimer)hideTimer=setTimeout(()=>{hideTimer=0;close();},300);}
 function cancelClose(){clearTimeout(hideTimer);hideTimer=0;}
 function position(){
  if(!current||!current.isConnected||host.style.display==="none")return;
  const r=current.getBoundingClientRect();
  const viewportWidth=document.documentElement.clientWidth,viewportHeight=document.documentElement.clientHeight;
  const below=viewportHeight-r.bottom-20,above=r.top-20;
  card.style.maxHeight=Math.max(40,Math.max(below,above))+"px";
  host.style.maxWidth=Math.max(1,viewportWidth-24)+"px";
  card.style.maxWidth=Math.min(body.dataset.kind==="table"?900:body.dataset.kind==="figure"?620:660,Math.max(1,viewportWidth-24))+"px";
  const b=card.getBoundingClientRect();
  const left=Math.max(10,Math.min(r.left,viewportWidth-b.width-10));let top=r.bottom+8;
  if(top+b.height>viewportHeight-10&&above>below)top=r.top-b.height-8;
  else top=Math.max(10,Math.min(top,viewportHeight-b.height-10));
  host.style.left=left+"px";host.style.top=top+"px";
 }
 new ResizeObserver(position).observe(card);
 async function show(link,key,id){
  const token=++serial,[kind,num]=key.split(":");
  const active=()=>token===serial&&current===link&&link.isConnected&&C.base(id)===C.base(C.paperId(location.href)||"");
  // Stage all content off-screen; reveal once the artwork is decoded.
  let fragment=document.createDocumentFragment(),index=null,target=null,error=null;
  try{
   index=await loadPaper(id);
   if(!active())return;
   target=index.resolve(key);
   if(target){
    const useKaTeX=/^(equation|theorem|lemma|proposition|corollary|definition|fact|remark)$/.test(kind)&&await IperPaperMath.ready();
    if(!active())return;
    fragment=P.preview(target,index.url,kind,useKaTeX);
    const artwork=await P.prepareArtwork(fragment,12000,url=>fetchAsset(url,id));
    if(!active())return;
    if(kind==="figure"&&(!artwork.complete||!fragment.querySelector("img,svg"))){
     const crop=PDF.figure(key);
     if(crop){
      fragment=document.createDocumentFragment();fragment.append(crop);
      const caption=fullCaption(target,key);if(caption)fragment.append(caption);
     }
    }
   }else fragment.append(document.createTextNode("No unique structured target found for this reference."));
  }catch(e){error=e;}
  if(!active())return;
  if(kind==="figure"&&!fragment.querySelector("img,svg,canvas")){
   const crop=PDF.figure(key);
   if(crop){
    fragment=document.createDocumentFragment();fragment.append(crop);
    const caption=fullCaption(target,key);if(caption)fragment.append(caption);
   }else if(!error){
    const note=document.createElement("p");note.className="ip-figure-warning";
    note.textContent="Figure artwork unavailable. Open the original reference to display the figure, then return and retry.";
    for(const missing of fragment.querySelectorAll(".ip-missing-artwork"))missing.remove();
    fragment.prepend(note);
   }
  }
  if(/^(theorem|lemma|proposition|corollary|definition|fact|remark)$/.test(kind)&&(!target||error||!fragment.childNodes.length)){
   const crop=PDF.statement(key);
   if(crop){fragment=document.createDocumentFragment();fragment.append(crop);error=null;}
   else{
    fragment=document.createDocumentFragment();
    fragment.append(document.createTextNode("Statement preview unavailable. Open the linked statement and scroll through it to render its pages, then return and retry."));
    error=null;
   }
  }
  if(error&&!fragment.childNodes.length)fragment.append(document.createTextNode("Preview unavailable: "+error.message));
  if(!fragment.textContent.trim()&&!fragment.querySelector("img,math,svg,canvas"))fragment.append(document.createTextNode("No preview content available."));
  if(!active())return;
  const actualKey=target&&index?.statementLabel(target);
  const [displayKind,displayNum]=(actualKey||key).split(":");
  header.textContent=displayKind[0].toUpperCase()+displayKind.slice(1)+" "+displayNum;
  body.dataset.kind=kind;body.replaceChildren(fragment);card.scrollTop=0;card.scrollLeft=0;body.scrollTop=0;body.scrollLeft=0;
  host.style.display="block";position();suppressNative(link,key);
 }
 function activate(link){
  if(!enabled||!C.paperId(location.href)){if(current)close();return;}
  if(link&&link===current){cancelClose();return;}
  if(!link){delayClose();return;}
  const href=internal(link);if(href===null){delayClose();return;}
  const {text,context}=textFor(link);
  const key=C.resolveLink(text,href,context,metadata(link),link.matches(".linkAnnotation,[data-annotation-id][role=link]")||!!link.closest(".annotationLayer"));
  // Only augment references not already handled by alphaXiv.
  if(!key||! /^(figure|table|equation|theorem|lemma|proposition|corollary|definition|fact|remark):/.test(key)){if(current)close();return;}
  close();current=link;const id=versionedId();if(!id){close();return;}
  // Start loading during the hover delay, without revealing a loading card.
  loadPaper(id).catch(()=>{});
  showTimer=setTimeout(()=>{if(current===link&&link.isConnected)show(link,key,id);},180);
 }
 document.addEventListener("pointermove",e=>{
  if(e.pointerType==="touch")return;
  mouse={x:e.clientX,y:e.clientY,inside:e.composedPath().includes(host)};
  if(raf)return;
  raf=requestAnimationFrame(()=>{raf=0;if(route!==location.href){route=location.href;close();prefetchPaper();}
   if(mouse.inside){cancelClose();return;}activate(linkAt(mouse.x,mouse.y));
  });
 },{passive:true});
 // Listen to direct pointer entry as well as coordinate hit testing.
 document.addEventListener("pointerover",e=>{
  if(e.pointerType==="touch"||e.composedPath().includes(host))return;
  const link=canonical(e.target);if(link)activate(link);
 },{capture:true,passive:true});
 host.addEventListener("pointerenter",cancelClose);host.addEventListener("pointerleave",delayClose);
 document.addEventListener("pointerout",e=>{if(!e.relatedTarget)delayClose();},{passive:true});
 document.addEventListener("focusin",e=>{if(e.composedPath().includes(host))return;const link=canonical(e.target);if(link)activate(link);else delayClose();});
 document.addEventListener("focusout",delayClose);
 document.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
 // A citation card may be rendered in a portal without a role or href.
 // Locate it by its association with the annotation, or by the visible
 // "Jump to page" control and proximity to the active annotation.
 function nativeCitationCard(link){
  const r=link.getBoundingClientRect(),roots=new Set();
  function near(el){
   if(!el||el===host||el.contains(host)||el.contains(link)||el.matches(PAGE)||el.closest(".textLayer"))return false;
   const box=el.getBoundingClientRect(),style=getComputedStyle(el);
   return box.width>=80&&box.height>=50&&box.width<=Math.max(1000,innerWidth*.85)&&box.height<=Math.min(800,innerHeight*.95)&&
    box.right>=r.left-80&&box.left<=r.right+80&&box.bottom>=r.top-140&&box.top<=r.bottom+140&&style.visibility!=="hidden"&&style.display!=="none";
  }
  for(const el of [link,link.closest(".linkAnnotation,[data-annotation-id]")]){
   if(!el)continue;
   for(const name of ["aria-describedby","aria-controls"])for(const id of (el.getAttribute(name)||"").split(/\s+/)){
    const root=id&&document.getElementById(id);if(near(root))roots.add(root);
   }
  }
  for(const root of document.querySelectorAll('[role="tooltip"],[data-radix-popper-content-wrapper],[role="dialog"]')){
   if(near(root)&&(/jump to page/i.test(root.textContent)||root.querySelector("img,svg")&&root.querySelector("a[href],button")))roots.add(root);
  }
  // alphaXiv's rich card can use ordinary divs. Walk up only from the
  // distinctive small jump control, not from arbitrary page text.
  for(const el of document.querySelectorAll("button,a,span,div")){
   if(el.childElementCount>3||el.closest(".textLayer")||el.contains(host)||el.contains(link))continue;
   const t=C.norm(el.textContent);
   if(!/^jump to page\s+\d+$/i.test(t))continue;
   let parent=el.parentElement;
   for(let i=0;parent&&i<7;i++,parent=parent.parentElement){
    if(near(parent)&&parent.querySelector("img,svg")&&C.norm(parent.textContent).length>70&&parent.querySelector("a[href],button,[role=button]")){roots.add(parent);break;}
   }
  }
  const complete=[...roots].filter(el=>/jump to page\s+\d+/i.test(C.norm(el.textContent))&&el.querySelector("img,svg")&&el.querySelector("a[href],button,[role=button]"));
  const pool=complete.length?complete:[...roots];
  const candidates=pool.filter(el=>!pool.some(other=>other!==el&&el.contains(other)));
  return candidates.length===1?candidates[0]:null;
 }
 function cardDetails(root,keys=[]){
  if(!root)return {destination:null,title:null,action:null};
  // Match a generic reference card to its own citation marker. Use the
  // reference block rather than the card's heading, jump link or button text.
  const entries=new Set();
  for(const el of root.querySelectorAll("p,div,span")){
   if(el.querySelector("button,a,svg,img")||el.childElementCount>12)continue;
   const entry=C.referenceEntry(el.innerText||el.textContent,keys);
   if(entry)entries.add(entry);
  }
  const texts=[...entries].filter(t=>![...entries].some(other=>other!==t&&other.startsWith(t+" ")));
  const reference=texts.length===1?texts[0]:texts.length===0?C.referenceEntry(root.innerText||root.textContent,keys):null;
  // A native Scholar hyperlink is the authoritative destination, including
  // its original query encoding. Do not substitute an arXiv title search.
  const nativeSearch=new Set();
  for(const a of root.querySelectorAll("a[href],button[data-href],button[data-url],[role=button][data-href],[role=button][data-url]")){
   try{
    const raw=a.getAttribute("href")||a.getAttribute("data-href")||a.getAttribute("data-url");
    const u=new URL(raw,location.href);
    if(u.origin==="https://scholar.google.com"&&u.pathname==="/scholar"&&C.referenceEntry(u.searchParams.get("q"),keys))nativeSearch.add(u.href);
   }catch{}
  }
  if(nativeSearch.size===1)return {destination:[...nativeSearch][0],title:null,action:null,native:true};
  if(nativeSearch.size>1)return {destination:null,title:null,action:null,ambiguous:true};
  const destinations=new Set();
  // Prefer an actual native outbound action over a printed URL.
  const nativeLinks=new Set();
  for(const a of root.querySelectorAll("a[href],button[data-href],button[data-url],[role=button][data-href],[role=button][data-url]")){
   const label=C.norm([a.getAttribute("aria-label"),a.getAttribute("title"),a.textContent].filter(Boolean).join(" "));
   if(/bookmark|jump to page|share/i.test(label))continue;
   const raw=a.getAttribute("href")||a.getAttribute("data-href")||a.getAttribute("data-url");
   const dest=C.nativeCitationDestination(raw,location.href);
   const paper=dest&&C.alphaPaperTarget(dest);
   const action=/^(?:open|read|view|go to|visit)(?: the)? (?:paper|pdf|article|link|website|reference)\b/i.test(label)||!!a.querySelector("svg.lucide-external-link,svg.lucide-arrow-right,svg[data-lucide='external-link'],svg[data-lucide='arrow-right'],svg[data-icon='arrow-right']");
   if(dest&&(paper||C.paperId(dest)||action))nativeLinks.add(dest);
  }
  if(nativeLinks.size===1)return {destination:[...nativeLinks][0],title:null,action:null,native:true};
  if(nativeLinks.size>1)return {destination:null,title:null,action:null,ambiguous:true};
  // Some native search actions are buttons, without an href. Reconstruct
  // the Scholar query only from a matching reference and a unique search
  // control, never from an arbitrary nearby citation or paper title.
  const searchActions=[...root.querySelectorAll("button,[role=button],a")].filter(el=>{
   const label=C.norm([el.getAttribute("aria-label"),el.getAttribute("title"),el.textContent].filter(Boolean).join(" "));
   return /(?:google scholar|search(?: for)?(?: this)?(?: reference| paper| citation)?$)/i.test(label)||!!el.querySelector('svg.lucide-search,svg[data-lucide="search"],svg[data-icon="search"]');
  });
  if(reference&&searchActions.length===1)return {destination:C.scholarSearch(reference),title:null,action:null,native:true};
  // Prefer a URL explicitly printed in a reference card (e.g. a blog citation).
  // Author links or internal jump controls elsewhere in a card are not its destination.
  const printed=new Set(C.citationUrls(root.textContent).map(raw=>C.citationDestination(raw,location.href)).filter(Boolean));
  if(printed.size===1)destinations.add([...printed][0]);
  else if(!printed.size)for(const a of root.querySelectorAll("a[href]")){
   const raw=a.getAttribute("href"),label=C.norm([a.getAttribute("aria-label"),a.getAttribute("title"),a.textContent].filter(Boolean).join(" "));
   if(/bookmark|jump to page|share/i.test(label))continue;
   const paper=C.paperLink(raw,location.href);
   const explicit=paper||(/^https?:\/\//i.test(raw||"")?raw:null);
   const dest=explicit&&C.citationDestination(explicit,location.href);
   if(dest&&(C.paperId(dest)||/^(?:open|read|view|go to|visit)(?: the)? (?:paper|pdf|article|link|website|reference)\b/i.test(label)||a.querySelector("svg.lucide-external-link,svg.lucide-arrow-right,svg[data-lucide='external-link']")))destinations.add(dest);
  }
  // The card title is usually a heading or a bold, text-only block.
  const titleCandidates=[];
  for(const el of root.querySelectorAll('h1,h2,h3,h4,[role="heading"],[class*="font-bold"],[class*="font-semibold"],[class*="font-medium"]')){
   const t=C.norm(el.textContent);
   if(t.length<15||t.length>350||t.split(/\s+/).length<3||/^(jump to page|bookmark|open paper|read paper)\b/i.test(t)||el.querySelector("img,button"))continue;
   const rank=el.matches("h1,h2,h3,h4,[role=heading]")?3:el.matches('[class*="font-bold"],[class*="font-semibold"]')?2:1;
   titleCandidates.push({t,rank});
  }
  titleCandidates.sort((a,b)=>b.rank-a.rank);
  const title=titleCandidates[0]?.t||null;
  // Some native cards expose their working arrow as a button rather than href.
  const actions=[...root.querySelectorAll("button,a,[role=button]")].filter(el=>{
   const label=C.norm([el.getAttribute("aria-label"),el.getAttribute("title"),el.textContent].filter(Boolean).join(" "));
   if(/bookmark|jump to page|share/i.test(label))return false;
   return /^(?:open|read|view|go to)(?: the)? (?:paper|pdf|article)\b/i.test(label)||!!el.querySelector('svg.lucide-arrow-right,svg[data-lucide="arrow-right"],svg[data-icon="arrow-right"]');
  });
  return {destination:destinations.size===1?[...destinations][0]:null,title,action:actions.length===1?actions[0]:null};
 }
 function citationIntent(e){
  if(!enabled||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.composedPath().includes(host))return null;
  // Geometric fallback only when the actual event originates on the PDF page.
  const link=canonical(e.target)|| (e.target.closest?.(PAGE)?linkAt(e.clientX,e.clientY):null);
  if(!link)return null;
  const href=internal(link),{text,context}=textFor(link),labels=metadata(link);
  const keys=C.citationKeys(text,href||"",context,labels);
  if(href!==null&&C.resolveLink(text,href,context,labels,true))return null;
  const number=IperPaperExternalCitation.number(text,labels,keys);
  const external=IperPaperExternalCitation.find(document,link,number,location.href);
  const card=nativeCitationCard(link);
  if(href===null&&!external&&!card)return null;
  // A rich citation card disambiguates a clipped number / year label.
  if(!keys.length&&!card)return null;
  const arxivId=versionedId(),id=arxivId||C.readerId(location.href);
  if(!id)return null;
  const index=arxivId&&resolved.get(arxivId),details=cardDetails(card,keys);
  if(details.ambiguous)return null;
  if(details.native&&details.destination)return {link,id,keys,destination:details.destination,title:null,action:null,native:true,external:true,route:location.href,x:e.clientX,y:e.clientY,time:performance.now()};
  if(external)return {link,id,keys,destination:external,title:null,action:null,external:true,route:location.href,x:e.clientX,y:e.clientY,time:performance.now()};
  // Exclusive papers have no matching arXiv HTML. Do not intercept an
  // unresolved native action just to perform an impossible arXiv lookup.
  if(!arxivId)return null;
  const fromIndex=C.citationDestination(index?.citation(keys),location.href);
  if(fromIndex&&details.destination){
   const a=C.paperId(fromIndex),b=C.paperId(details.destination);
   if(fromIndex!==details.destination&&(!a||!b||C.base(a)!==C.base(b)))return null;
  }
  return {link,id,keys,destination:details.destination||fromIndex,title:details.title,action:details.action,route:location.href,x:e.clientX,y:e.clientY,time:performance.now()};
 }
 function searchTitle(title,id){
  return new Promise(resolve=>chrome.runtime.sendMessage({type:"iperpaper:lookup-title",title,id},r=>{
   if(chrome.runtime.lastError||!r?.xml){resolve(null);return;}
   try{
    const doc=new DOMParser().parseFromString(r.xml,"application/xml");
    const entries=[...doc.getElementsByTagNameNS("*","entry")].map(el=>({title:el.getElementsByTagNameNS("*","title")[0]?.textContent,id:el.getElementsByTagNameNS("*","id")[0]?.textContent?.replace(/^http:/,"https:")}));
    resolve(C.chooseTitleMatch(title,entries));
   }catch{resolve(null);}
  }));
 }
 let pressedCitation=null,bypassCitation=null,noticeTimer=0;
 function citationFailed(intent){
  if(location.href!==intent.route||!enabled)return;
  bypassCitation={link:intent.link,route:intent.route,x:intent.x,y:intent.y,time:performance.now()};
  let notice=document.getElementById("iperpaper-citation-status");
  if(!notice){notice=document.createElement("div");notice.id="iperpaper-citation-status";notice.setAttribute("role","status");notice.style.cssText="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:min(420px,90vw);padding:10px 14px;border:1px solid #8888;border-radius:8px;background:#222;color:white;font:13px/1.5 system-ui;box-shadow:0 3px 14px #0005;pointer-events:none";document.documentElement.append(notice);}
  notice.textContent="Could not open citation in a new tab. Click the same citation again to use alphaXiv’s original navigation.";
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.remove(),5500);
 }
 // Snapshot before the reader's pointerdown handler can dismiss its card.
 window.addEventListener("pointerdown",e=>{pressedCitation=citationIntent(e);},{capture:true,passive:true});
 function openCitation(destination,intent){
  chrome.runtime.sendMessage({type:"iperpaper:open-citation",destination,id:intent.id,native:intent.native===true},r=>{
   if(chrome.runtime.lastError||!r?.ok)citationFailed(intent);
  });
 }
 function onCitationClick(e){
  if(e.composedPath().includes(host))return;
  if(current)close();
  if(!enabled||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!e.isTrusted)return;
  const snapshot=pressedCitation;pressedCitation=null;
  const link=canonical(e.target)||(e.target.closest?.(PAGE)?linkAt(e.clientX,e.clientY):null);
  if(bypassCitation){
   const failed=bypassCitation;
   if(failed.route===location.href&&performance.now()-failed.time<30000&&(link===failed.link||link&&Math.hypot(e.clientX-failed.x,e.clientY-failed.y)<12)){bypassCitation=null;return;}
  }
  let intent=citationIntent(e);
  if(snapshot&&snapshot.route===location.href&&performance.now()-snapshot.time<1500&&Math.hypot(e.clientX-snapshot.x,e.clientY-snapshot.y)<12){
   const sameLink=link===snapshot.link;
   // The viewer may replace the annotation between pointerdown and click.
   // Only recover a verified external reference on the same PDF page.
   const replacedExternal=snapshot.external&&!link&&e.target.closest?.(PAGE)===snapshot.link.closest(PAGE)&&!!e.target.closest?.(PAGE);
   if(sameLink||replacedExternal){
    if(!intent||!intent.destination||snapshot.native&&!intent.native)intent=snapshot.destination||snapshot.title||snapshot.action?snapshot:intent;
   }
  }
  if(!intent||!intent.id||!intent.destination&&!intent.title&&!intent.keys.length)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(intent.destination){openCitation(intent.destination,intent);return;}
  // Use exact-title arXiv lookup only on a user click; never guess a paper.
  (async()=>{
   let dest=intent.title?await searchTitle(intent.title,intent.id):null;
   if(!dest&&intent.keys.length&&enabled&&location.href===intent.route){
    try{const index=await loadPaper(intent.id);dest=index.citation(intent.keys);}catch{}
   }
   if(location.href!==intent.route||!enabled)return;
   const safe=C.citationDestination(dest,intent.route);
   if(safe)openCitation(safe,intent);else citationFailed(intent);
   // Never invoke a native action that might replace the current reading tab.
  })().catch(()=>citationFailed(intent));
 }
 window.addEventListener("click",onCitationClick,{capture:true});
 document.addEventListener("scroll",e=>{if(!e.composedPath().includes(host)&&current)close();},{capture:true,passive:true});
 window.addEventListener("resize",close);window.addEventListener("popstate",close);
 setInterval(()=>{if(route!==location.href){route=location.href;close();prefetchPaper();}else if(current&&!current.isConnected)close();},500);
})();
