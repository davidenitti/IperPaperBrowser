"use strict";
// Non-paper citation cards may contain only a placeholder SVG and a plain-text
// bibliography entry. Match the clicked reference number, not the card's CSS.
const IperPaperExternalCitation=(()=>{
 const C=IperPaperCore;
 function number(text,labels,keys){
  const values=new Set(keys.filter(k=>/^num:\d+$/.test(k)).map(k=>k.slice(4)));
  for(const raw of [text,...labels]){
   const m=C.norm(raw).match(/^\[?(\d+)\]?$/);
   if(m)values.add(m[1]);
  }
  return values.size===1?[...values][0]:null;
 }
 function explicit(text,n,current){
  // The citation marker must introduce the reference, not occur in its prose.
  const source=String(text||"");
  const m=source.match(/^\s*(?:Reference\s*)?\[(\d+)\]\s*/i);
  if(!m||m[1]!==n)return null;
  const urls=[...new Set(C.citationUrls(source).map(x=>C.citationDestination(x,current)).filter(x=>x&&!C.paperId(x)))];
  return urls.length===1?urls[0]:null;
 }
 function find(doc,link,n,current){
  if(!n||!link)return null;
  const r=link.getBoundingClientRect(),win=doc.defaultView,found=new Set();
  const walker=doc.createTreeWalker(doc.body,win.NodeFilter.SHOW_TEXT,{
   acceptNode(node){
    return /^\s*(?:Reference\s*)?\[/.test(node.data)?win.NodeFilter.FILTER_ACCEPT:win.NodeFilter.FILTER_SKIP;
   }
  });
  let node;
  while((node=walker.nextNode())){
   let el=node.parentElement;
   for(let i=0;el&&i<6;i++,el=el.parentElement){
    if(el===doc.body||el.closest(".textLayer,.annotationLayer,#iperpaper-browser-preview"))break;
    const rect=el.getBoundingClientRect();
    if(!rect.width||!rect.height||rect.width>win.innerWidth-1||rect.height>win.innerHeight*.95)continue;
    if(rect.right<r.left-80||rect.left>r.right+80||rect.bottom<r.top-160||rect.top>r.bottom+160)continue;
    const style=win.getComputedStyle(el);
    if(style.visibility==="hidden"||style.display==="none"||style.opacity==="0")continue;
    const text=el.innerText||el.textContent||"";
    const destination=explicit(text,n,current);
    if(!destination)continue;
    // Confirm this is a reference card, not a numbered bibliography entry
    // elsewhere in the PDF or unrelated page text.
    let card=el,verified=false;
    for(let j=0;card&&j<5&&card!==doc.body;j++,card=card.parentElement){
     if(card.closest(".textLayer,.annotationLayer"))break;
     const cardText=card.innerText||card.textContent||"";
     const box=card.getBoundingClientRect();
     if(box.width>win.innerWidth-1||box.height>win.innerHeight*.95)break;
     if(/\bReference\b/i.test(cardText)&&/\bJump to page\s+\d+\b/i.test(cardText)&&card.querySelector("button,a,[role=button]")){
      verified=true;break;
     }
    }
    if(verified)found.add(destination);
   }
  }
  return found.size===1?[...found][0]:null;
 }
 return {number,explicit,find};
})();
if(typeof module!=="undefined")module.exports=IperPaperExternalCitation;
