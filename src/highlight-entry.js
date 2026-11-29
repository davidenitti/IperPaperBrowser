"use strict";
(()=>{
 let enabled=false;
 const active=()=>enabled&&!!IperPaperCore.readerId(location.href);
 const refresh=IperPaperHighlight.installUniformHighlights(document,active);
 chrome.storage.local.get({nativeHighlight:true},v=>{if(!chrome.runtime.lastError){enabled=v.nativeHighlight!==false;refresh();}});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&changes.nativeHighlight){enabled=changes.nativeHighlight.newValue!==false;refresh();}});
 IperPaperHighlight.install(document,active);
 chrome.storage.local.remove(["learnHighlightIcon","highlightIconSignature","enabled"]);
})();
