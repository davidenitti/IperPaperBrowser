"use strict";
const input=document.getElementById("enabled");
chrome.storage.local.get({enabled:true},v=>{if(!chrome.runtime.lastError)input.checked=v.enabled!==false;});
input.addEventListener("change",()=>chrome.storage.local.set({enabled:input.checked}));
