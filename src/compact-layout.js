"use strict";
const IperPaperCompactLayout=(()=>{
 const MARKER="data-iperpaper-compact-reader",SWITCH="data-iperpaper-paper-switch",HEADER="data-iperpaper-paper-header";
 const X="--iperpaper-switch-x",Y="--iperpaper-switch-y";
 function isPaperSwitch(el){
  const links=[...el.children].filter(child=>child.matches("a,button,[role=button]"));
  if(links.length!==2)return false;
  return links.map(child=>child.textContent.trim().toLowerCase()).join("|")==="abstract|paper";
 }
 function switchOffset(pill,workspace){
  // Only align a top-of-page switch, not a control further down the paper.
  if(pill.width<=0||pill.height<=0||workspace.width<=0||pill.top<workspace.top-2||pill.top>workspace.top+64)return null;
  return {x:(workspace.left+workspace.right-pill.left-pill.right)/2,y:workspace.top+2-pill.top};
 }
 function installSwitch(doc,win){
  let current=null,header=null,frame=0,lastRoute=null,watched=null;
  const resize=typeof win.ResizeObserver==="function"?new win.ResizeObserver(schedule):null;
  function clear(){
   if(current){
    current.removeAttribute(SWITCH);current.style.removeProperty(X);current.style.removeProperty(Y);
   }
   header?.removeAttribute(HEADER);
   current=null;header=null;
  }
  function refresh(){
   frame=0;
   if(!doc.documentElement.hasAttribute(MARKER)||win.innerWidth<640){clear();resize?.disconnect();watched=null;return;}
   const candidates=[...doc.querySelectorAll("main .rounded-full.p-1.bg-surface")].filter(el=>isPaperSwitch(el)&&el.getClientRects().length&&el.getBoundingClientRect().width>0);
   const next=candidates.length===1?candidates[0]:null;
   const route=win.location.href;
   if(current!==next||route!==lastRoute){clear();current=next;lastRoute=route;}
   if(!current){resize?.disconnect();watched=null;return;}
   const main=current.closest("main"),parent=current.parentElement;
   if(!main||!parent)return;
   current.setAttribute(SWITCH,"");
   // On the abstract page, only compact an unambiguous three-part top
   // header. Keep title, abstract, author list and action area untouched.
   const r=parent.getBoundingClientRect(),m=main.getBoundingClientRect();
   if(!current.closest(".Viewer:has(.pdfViewer)")&&parent.children.length===3&&
      r.height>0&&r.height<=80&&r.top>=m.top-2&&r.top<=m.top+40){
    header=parent;header.setAttribute(HEADER,"");
   }
   // Calculate relative offsets without moving the control out of normal
   // flow; scrolling the abstract keeps its original scroll behavior.
   const oldX=current.style.getPropertyValue(X),oldY=current.style.getPropertyValue(Y);
   current.style.removeProperty(X);current.style.removeProperty(Y);
   const offset=switchOffset(current.getBoundingClientRect(),main.getBoundingClientRect());
   if(offset){
    current.style.setProperty(X,offset.x+"px");current.style.setProperty(Y,offset.y+"px");
   }else{
    if(oldX)current.style.setProperty(X,oldX);
    if(oldY)current.style.setProperty(Y,oldY);
   }
   if(watched!==main){
    resize?.disconnect();resize?.observe(main);resize?.observe(parent);watched=main;
   }
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(refresh);}
  const observer=new win.MutationObserver(records=>{
   if(win.location.href!==lastRoute||records.some(r=>r.target===doc.documentElement||r.target.closest?.("main")&&!r.target.closest?.(".pdfViewer")))schedule();
  });
  observer.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:[MARKER,"href"]});
  win.addEventListener("resize",schedule);win.addEventListener("popstate",schedule);win.addEventListener("pageshow",schedule);
  schedule();
 }
 function install(doc,win,storage,isReader){
  let enabled=false,lastRoute=null,active=false;
  function refresh(){
   lastRoute=win.location.href;
   active=enabled&&!!isReader(lastRoute);
   doc.documentElement.toggleAttribute(MARKER,active);
  }
  // alphaXiv uses client-side navigation. Update only when the URL
  // changes; CSS handles lazily mounted reader elements automatically.
  const observer=new win.MutationObserver(()=>{
   if(win.location.href!==lastRoute)refresh();
  });
  observer.observe(doc.documentElement,{subtree:true,childList:true});
  win.addEventListener("popstate",refresh);
  win.addEventListener("pageshow",refresh);
  let changed=false;
  storage.onChanged.addListener((changes,area)=>{
   if(area==="local"&&changes.compactReader){
    changed=true;
    enabled=changes.compactReader.newValue!==false;
    refresh();
   }
  });
  storage.local.get({compactReader:true},v=>{
   if(win.chrome?.runtime?.lastError||changed)return;
   enabled=v.compactReader!==false;
   refresh();
  });
  refresh();
 }
 return {install,isPaperSwitch,switchOffset,installSwitch};
})();
if(typeof module!=="undefined")module.exports=IperPaperCompactLayout;
else {
 IperPaperCompactLayout.install(document,window,chrome.storage,url=>IperPaperCore.alphaPaperTarget(url));
 IperPaperCompactLayout.installSwitch(document,window);
}
