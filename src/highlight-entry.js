"use strict";
(()=>{
 let enabled=false,learning=false,signature=null;
 chrome.storage.local.get({nativeHighlight:true,learnHighlightIcon:false,highlightIconSignature:null},v=>{
  if(!chrome.runtime.lastError){enabled=v.nativeHighlight!==false;learning=v.learnHighlightIcon===true;signature=v.highlightIconSignature||null;}
 });
 chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=="local")return;
  if(changes.nativeHighlight)enabled=changes.nativeHighlight.newValue!==false;
  if(changes.learnHighlightIcon)learning=changes.learnHighlightIcon.newValue===true;
  if(changes.highlightIconSignature)signature=changes.highlightIconSignature.newValue||null;
 });
 IperPaperHighlight.install(document,()=>enabled&&!!IperPaperCore.paperId(location.href),{
  isLearning:()=>learning,
  signature:()=>signature,
  learn:value=>{
   learning=false;signature=value;
   chrome.storage.local.set({learnHighlightIcon:false,highlightIconSignature:value});
   console.info("IperPaperBrowser: native highlight icon identified.");
  }
 });
})();
