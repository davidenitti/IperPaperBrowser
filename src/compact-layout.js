"use strict";
const IperPaperCompactLayout=(()=>{
 const MARKER="data-iperpaper-compact-reader";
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
 return {install};
})();
if(typeof module!=="undefined")module.exports=IperPaperCompactLayout;
else IperPaperCompactLayout.install(document,window,chrome.storage,IperPaperCore.readerId);
