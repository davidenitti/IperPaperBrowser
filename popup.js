"use strict";
const input=document.getElementById("enabled");
chrome.storage.local.get({enabled:true},v=>{if(!chrome.runtime.lastError)input.checked=v.enabled!==false;});
input.addEventListener("change",()=>chrome.storage.local.set({enabled:input.checked}));

const highlightInput=document.getElementById("nativeHighlight");
chrome.storage.local.get({nativeHighlight:true},value=>{if(!chrome.runtime.lastError)highlightInput.checked=value.nativeHighlight!==false;});
highlightInput.addEventListener("change",()=>chrome.storage.local.set({nativeHighlight:highlightInput.checked}));
