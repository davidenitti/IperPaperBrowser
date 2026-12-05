"use strict";
const remote=document.getElementById("remoteEnabled"),highlight=document.getElementById("nativeHighlight"),compact=document.getElementById("compactReader");
chrome.storage.local.get({remoteEnabled:true,nativeHighlight:true,compactReader:true},v=>{
 if(chrome.runtime.lastError)return;
 remote.checked=v.remoteEnabled!==false;remote.disabled=false;highlight.checked=v.nativeHighlight!==false;compact.checked=v.compactReader!==false;compact.disabled=false;
});
remote.addEventListener("change",()=>chrome.storage.local.set({remoteEnabled:remote.checked}));
highlight.addEventListener("change",()=>chrome.storage.local.set({nativeHighlight:highlight.checked}));
compact.addEventListener("change",()=>chrome.storage.local.set({compactReader:compact.checked}));
chrome.storage.onChanged.addListener((changes,area)=>{if(area!=="local")return;if(changes.remoteEnabled)remote.checked=changes.remoteEnabled.newValue!==false;if(changes.nativeHighlight)highlight.checked=changes.nativeHighlight.newValue!==false;if(changes.compactReader)compact.checked=changes.compactReader.newValue!==false;});
