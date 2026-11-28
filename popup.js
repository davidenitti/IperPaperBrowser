"use strict";
const input=document.getElementById("enabled");
chrome.storage.local.get({enabled:true},v=>{if(!chrome.runtime.lastError)input.checked=v.enabled!==false;});
input.addEventListener("change",()=>chrome.storage.local.set({enabled:input.checked}));

const highlightInput=document.getElementById("nativeHighlight");
chrome.storage.local.get({nativeHighlight:true},value=>{if(!chrome.runtime.lastError)highlightInput.checked=value.nativeHighlight!==false;});
highlightInput.addEventListener("change",()=>chrome.storage.local.set({nativeHighlight:highlightInput.checked}));

const learnButton=document.getElementById("learnHighlight"),resetButton=document.getElementById("resetHighlight"),learnStatus=document.getElementById("learnStatus");
function updateLearning(){
 chrome.storage.local.get({learnHighlightIcon:false,highlightIconSignature:null},v=>{
  if(chrome.runtime.lastError)return;
  learnButton.textContent=v.learnHighlightIcon?"Cancel identification":"Identify highlight icon";
  resetButton.hidden=!v.highlightIconSignature;
  learnStatus.textContent=v.learnHighlightIcon?"Right-click a sentence, then click only the native Highlight icon once.":v.highlightIconSignature?"Native highlight icon identified.":"Use this if automatic highlighting does not work.";
 });
}
learnButton.addEventListener("click",()=>chrome.storage.local.get({learnHighlightIcon:false},v=>{
 chrome.storage.local.set({learnHighlightIcon:!v.learnHighlightIcon},updateLearning);
}));
resetButton.addEventListener("click",()=>chrome.storage.local.set({learnHighlightIcon:false,highlightIconSignature:null},updateLearning));
chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&(changes.learnHighlightIcon||changes.highlightIconSignature))updateLearning();});
updateLearning();
