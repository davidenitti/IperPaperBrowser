"use strict";
// TeX metadata is untrusted paper content. KaTeX is bundled, never remotely loaded.
const IperPaperMath=(()=>{
 const renderer=typeof katex!=="undefined"?katex:null;
 let readyPromise;
 function source(math){
  const annotations=[...math.querySelectorAll("annotation")].filter(a=>a.closest("math")===math&&/^(?:application\/x-(?:tex|latex)|application\/tex|text\/(?:x-)?(?:tex|latex)|tex|latex)$/i.test((a.getAttribute("encoding")||"").trim()));
  let tex=annotations[0]?.textContent?.trim()||math.getAttribute("alttext")?.trim()||"";
  if(!tex||tex.length>16000)return null;
  if(!annotations.length&&!/[\\^_{}=+*/<>]/.test(tex)&&/\b[a-zA-Z]{3,}\s+[a-zA-Z]{3,}\b/.test(tex))return null;
  // Strip only outer math delimiters; leave the expression itself unchanged.
  if(tex.startsWith("\\[")&&tex.endsWith("\\]")||tex.startsWith("\\(")&&tex.endsWith("\\)"))tex=tex.slice(2,-2).trim();
  else if(tex.startsWith("$$")&&tex.endsWith("$$"))tex=tex.slice(2,-2).trim();
  else if(tex.startsWith("$")&&tex.endsWith("$"))tex=tex.slice(1,-1).trim();
  if(!tex||/\\(?:href|url|includegraphics|htmlClass|htmlId|htmlStyle|htmlData)\b/.test(tex))return null;
  return tex;
 }
 function render(math,parent,displayMode=false){
  if(!renderer)return false;
  const tex=source(math);if(!tex)return false;
  const out=document.createElement("span");out.className="ip-katex";
  try{
   renderer.render(tex,out,{displayMode,output:"htmlAndMathml",throwOnError:true,strict:"error",trust:false,maxExpand:500,maxSize:20,macros:{}});
   if(!out.querySelector(".katex-html"))return false;
   parent.append(out);return true;
  }catch{return false;}
 }
 function ready(){
  if(!renderer||typeof FontFace==="undefined"||!document.fonts||typeof IP_KATEX_FONTS==="undefined")return Promise.resolve(false);
  if(!readyPromise)readyPromise=(async()=>{
   try{
    const faces=IP_KATEX_FONTS.map(f=>{
     const relative="vendor/katex/fonts/"+f.file;
     const url=typeof chrome!=="undefined"&&chrome.runtime?.getURL?chrome.runtime.getURL(relative):new URL("../"+relative,location.href).href;
     return new FontFace(f.family,'url("'+url+'") format("woff2")',{weight:f.weight,style:f.style,display:"block"});
    });
    let timer;
    try{
     const loaded=await Promise.race([Promise.all(faces.map(face=>face.load())),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Math fonts timed out")),4000);})]);
     for(const face of loaded)document.fonts.add(face);
     return true;
    }finally{clearTimeout(timer);}
   }catch{return false;}
  })();
  return readyPromise;
 }
 return {source,render,ready};
})();
