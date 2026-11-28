"use strict";
// Native highlight integration. No annotation storage, overlays, API writes or auth access.
const IperPaperHighlight=(()=>{
 const PAGE=".page,[data-page-number]", LAYER=".textLayer";
 const abbreviations=/(?:\bet\s+al|\b(?:e\.g|i\.e|cf|vs|etc|figs?|eqs?|secs?|refs?|tab|dr|mr|mrs|prof|no|vol|pp|approx|resp|al|st))\.$/i;
 function sentence(text,offset){
  if(!text.trim()||offset<0||offset>=text.length)return null;
  const cuts=[0];
  const punctuation=/[.!?]+(?:["'’”)\]]+)?(?=\s|$)/g;
  for(const match of text.matchAll(punctuation)){
   const end=match.index+match[0].length;
   if(match[0][0]==="."&&(abbreviations.test(text.slice(Math.max(0,match.index-24),match.index+1))||/\b[A-Z]\.$/.test(text.slice(Math.max(0,match.index-2),match.index+1))))continue;
   cuts.push(end);
  }
  if(cuts.at(-1)!==text.length)cuts.push(text.length);
  for(let i=1;i<cuts.length;i++){
   let start=cuts[i-1],end=cuts[i];
   while(start<end&&/\s/.test(text[start]))start++;
   while(end>start&&/\s/.test(text[end-1]))end--;
   if(offset>=start&&offset<end&&end-start<=2400)return {start,end};
  }
  return null;
 }
 function contains(r,x,y,pad=0){return x>=r.left-pad&&x<=r.right+pad&&y>=r.top-pad&&y<=r.bottom+pad;}
 function layerAt(doc,x,y){
  for(const el of doc.elementsFromPoint(x,y)){
   if(el.closest("#iperpaper-browser-preview"))return null;
   const page=el.closest(PAGE),layer=el.closest(LAYER)||page?.querySelector(LAYER);
   if(layer&&contains(layer.getBoundingClientRect(),x,y))return layer;
  }
  return null;
 }
 function rangeAt(doc,layer,x,y){
  const walker=doc.createTreeWalker(layer,doc.defaultView.NodeFilter.SHOW_TEXT);
  const items=[];let node;
  while((node=walker.nextNode())){
   if(!node.data.trim()||node.parentElement.closest(".endOfContent,[aria-hidden=true]"))continue;
   const range=doc.createRange();range.selectNodeContents(node);
   const r=range.getBoundingClientRect();
   if(r.width<.1||r.height<.1)continue;
   items.push({node,r});
  }
  if(!items.length||items.length>12000)return null;
  let hit=null,best=Infinity;
  for(let i=0;i<items.length;i++){
   const r=items[i].r;
   if(!contains(r,x,y,2))continue;
   const score=Math.abs(y-(r.top+r.bottom)/2)+Math.max(r.left-x,x-r.right,0)*5;
   if(score<best){best=score;hit=i;}
  }
  if(hit===null)return null;
  const range=doc.createRange(),clicked=items[hit].node;
  let char=0,dist=Infinity;
  for(let i=0;i<clicked.length;i++){
   range.setStart(clicked,i);range.setEnd(clicked,i+1);
   const r=range.getBoundingClientRect();
   if(!r.width)continue;
   const score=Math.abs(x-(r.left+r.right)/2)+Math.abs(y-(r.top+r.bottom)/2)*.2;
   if(score<dist){dist=score;char=i;}
  }
  // Keep the PDF DOM reading order, but stop at large vertical gaps, column
  // changes and separate same-line blocks. Never span two PDF pages.
  function gap(a,b){
   const h=Math.max(a.height,b.height,8),dy=b.top-a.top;
   if(Math.abs(dy)<=h*.72)return b.left<a.left-h*2||b.left-a.right>h*4;
   if(dy< -h*.72||dy>h*2.15)return true;
   if(b.left>a.right+h*2||b.right<a.left-h*2)return true;
   return false;
  }
  let first=hit,last=hit;
  while(first>0&&hit-first<400&&!gap(items[first-1].r,items[first].r))first--;
  while(last+1<items.length&&last-hit<400&&!gap(items[last].r,items[last+1].r))last++;
  let text="",offset=-1;const positions=[];
  for(let i=first;i<=last;i++){
   const item=items[i],prev=items[i-1];
   if(i>first){
    const h=Math.max(item.r.height,prev.r.height,8);
    if(Math.abs(item.r.top-prev.r.top)>h*.6||item.r.left-prev.r.right>h*.14){
     if(!/\s$/.test(text)&&!/^\s/.test(item.node.data))text+=" ";
    }
   }
   const start=text.length;
   text+=item.node.data;positions.push({node:item.node,start,end:text.length});
   if(i===hit)offset=start+char;
  }
  // An isolated numbered display equation: select its actual row, including
  // the equation number if it is in the same contiguous DOM run.
  // Multi-row/unnumbered equations intentionally use manual selection.
  const row=items.filter(item=>Math.abs((item.r.top+item.r.bottom)/2-(items[hit].r.top+items[hit].r.bottom)/2)<Math.max(item.r.height,items[hit].r.height)*.7);
  const rowText=row.map(item=>item.node.data).join(" ");
  let bounds=sentence(text,offset);
  if(/\(\s*\d+(?:\.\d+)*[a-z]?\s*\)\s*$/i.test(rowText)&&/[=∫∑∏≤≥≈]/.test(rowText)&&!/[\p{L}]{4,}\s+[\p{L}]{4,}\s+[\p{L}]{4,}/u.test(rowText)){
   const a=positions.find(p=>p.node===row[0].node),z=positions.find(p=>p.node===row.at(-1).node);
   if(a&&z&&a.start<=offset&&offset<z.end)bounds={start:a.start,end:z.end};
  }
  if(!bounds)return null;
  const a=positions.find(p=>bounds.start>=p.start&&bounds.start<p.end);
  const z=positions.find(p=>bounds.end>p.start&&bounds.end<=p.end);
  if(!a||!z)return null;
  range.setStart(a.node,bounds.start-a.start);range.setEnd(z.node,bounds.end-z.start);
  return range.collapsed||!range.toString().trim()?null:range;
 }
 function selectedAt(doc,layer,x,y){
  const selection=doc.getSelection();
  if(!selection||selection.isCollapsed||selection.rangeCount!==1)return null;
  const r=selection.getRangeAt(0);
  if(!layer.contains(r.startContainer)||!layer.contains(r.endContainer))return null;
  return [...r.getClientRects()].some(box=>contains(box,x,y,3))?r.cloneRange():null;
 }
 function actionName(el){
  const pieces=[el.getAttribute("aria-label"),el.getAttribute("title"),el.getAttribute("data-tooltip"),el.getAttribute("data-tooltip-content"),el.textContent];
  return pieces.map(x=>String(x||"").replace(/\s+/g," ").trim()).filter(Boolean);
 }
 function isHighlightName(label){
  return /^(?:(?:add|create|save)\s+(?:a\s+)?highlight|highlight(?:\s+(?:text|selection|in yellow|yellow))?|yellow highlight)$/i.test(label.trim());
 }
 function nativeAction(doc,range){
  const win=doc.defaultView,rect=range.getBoundingClientRect();
  const candidates=[];
  for(const el of doc.querySelectorAll("button,[role=button]")){
   if(el.closest(".textLayer,.annotationLayer,#iperpaper-browser-preview")||el.disabled||el.getAttribute("aria-disabled")==="true")continue;
   const r=el.getBoundingClientRect(),style=win.getComputedStyle(el);
   if(!r.width||!r.height||style.display==="none"||style.visibility==="hidden"||style.opacity==="0")continue;
   if(r.right<rect.left-140||r.left>rect.right+140||r.bottom<rect.top-140||r.top>rect.bottom+140)continue;
   const labels=actionName(el);
   if(labels.some(s=>/remove|delete|unhighlight|ask|comment|copy/i.test(s)))continue;
   if(labels.some(isHighlightName))candidates.push(el);
   else if(!labels.length&&el.querySelector('svg.lucide-highlighter,svg[data-lucide="highlighter"],svg[data-icon="highlighter"]')&&el.closest('[role=toolbar],[role=menu],[data-radix-popper-content-wrapper]'))candidates.push(el);
  }
  return candidates.length===1?candidates[0]:null;
 }
 function install(doc,enabled){
  const win=doc.defaultView;let pending=0,snapshot=null;
  function cancel(){pending++;snapshot=null;}
  win.addEventListener("pointerdown",e=>{
   cancel();
   if(e.button!==2||e.shiftKey||!enabled())return;
   const layer=layerAt(doc,e.clientX,e.clientY);
   if(layer)snapshot={layer,range:selectedAt(doc,layer,e.clientX,e.clientY),x:e.clientX,y:e.clientY};
  },{capture:true,passive:true});
  win.addEventListener("keydown",cancel,{capture:true});
  win.addEventListener("contextmenu",e=>{
   if(e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||!enabled()||e.button!==2)return;
   if(e.target.closest?.("input,textarea,[contenteditable=true],#iperpaper-browser-preview"))return;
   const layer=layerAt(doc,e.clientX,e.clientY);
   if(!layer)return;
   // Do not steal context menus from interactive native annotations.
   if(e.target.closest?.(".annotationEditorLayer button,.annotationLayer a,.linkAnnotation"))return;
   const old=snapshot;snapshot=null;
   const saved=old?.layer===layer&&Math.hypot(old.x-e.clientX,old.y-e.clientY)<8?old.range:null;
   const range=saved||selectedAt(doc,layer,e.clientX,e.clientY)||rangeAt(doc,layer,e.clientX,e.clientY);
   if(!range)return;
   const selection=doc.getSelection();if(!selection)return;
   e.preventDefault();e.stopImmediatePropagation();
   selection.removeAllRanges();selection.addRange(range);
   const token=++pending,route=win.location.href;
   const sameSelection=()=>token===pending&&enabled()&&win.location.href===route&&layer.isConnected&&selection.rangeCount===1&&!selection.isCollapsed&&
    selection.getRangeAt(0).startContainer===range.startContainer&&selection.getRangeAt(0).startOffset===range.startOffset&&
    selection.getRangeAt(0).endContainer===range.endContainer&&selection.getRangeAt(0).endOffset===range.endOffset;
   // Selectionchange is dispatched by the browser. Some readers also update
   // their selection toolbar on left mouseup; notify that existing listener.
   win.setTimeout(()=>{
    if(!sameSelection())return;
    const target=range.endContainer.parentElement||layer;
    const box=range.getBoundingClientRect();
    target.dispatchEvent(new win.MouseEvent("mouseup",{bubbles:true,cancelable:true,button:0,buttons:0,clientX:Math.round(box.right),clientY:Math.round(box.bottom)}));
    const deadline=win.performance.now()+1200;
    function attempt(){
     if(!sameSelection())return;
     const action=nativeAction(doc,range);
     if(action){pending++;action.click();return;}
     if(win.performance.now()<deadline)win.setTimeout(attempt,60);
     else console.debug("IperPaperBrowser: sentence selected; use alphaXiv's native Highlight action if it appears.");
    }
    attempt();
   },0);
  },{capture:true});
 }
 return {sentence,rangeAt,selectedAt,isHighlightName,nativeAction,install};
})();
if(typeof module!=="undefined")module.exports=IperPaperHighlight;
