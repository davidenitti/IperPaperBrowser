"use strict";
(()=>{
 let enabled=false;
 chrome.storage.local.get({nativeHighlight:true},v=>{if(!chrome.runtime.lastError)enabled=v.nativeHighlight!==false;});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&changes.nativeHighlight)enabled=changes.nativeHighlight.newValue!==false;});
 IperPaperHighlight.install(document,()=>enabled&&!!IperPaperCore.paperId(location.href));
 chrome.storage.local.remove(["learnHighlightIcon","highlightIconSignature","enabled"]);
})();
