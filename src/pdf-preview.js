"use strict";
// Approximate crop of actual PDF pixels; no source reconstruction.
const IperPaperPDF=(()=>{
 const C=IperPaperCore;
 function lines(page,canvas){
  const cr=canvas.getBoundingClientRect(),spans=[];
  if(!cr.width||!cr.height)return [];
  for(const el of page.querySelectorAll(".textLayer span")){
   if(el.querySelector("span")||!C.norm(el.textContent))continue;
   const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
   spans.push({text:C.norm(el.textContent),x:(r.left-cr.left)/cr.width,right:(r.right-cr.left)/cr.width,y:(r.top-cr.top)/cr.height,bottom:(r.bottom-cr.top)/cr.height});
  }
  spans.sort((a,b)=>a.y-b.y||a.x-b.x);
  const rows=[];
  for(const s of spans){
   let row=rows.findLast(r=>Math.abs(r.y-s.y)<Math.max(.002,Math.min(.009,(s.bottom-s.y)*.45)));
   if(!row){row={y:s.y,bottom:s.bottom,parts:[]};rows.push(row);}
   row.parts.push(s);row.bottom=Math.max(row.bottom,s.bottom);
  }
  return rows.flatMap(row=>{
   const groups=[];let g;
   for(const p of row.parts.sort((a,b)=>a.x-b.x)){
    if(!g||p.x-g.right>.055){g={x:p.x,right:p.right,y:row.y,bottom:row.bottom,parts:[]};groups.push(g);}
    g.parts.push(p);g.right=Math.max(g.right,p.right);
   }
   return groups.map(g=>({...g,text:g.parts.map(p=>p.text).join(" ")}));
  }).sort((a,b)=>a.y-b.y||a.x-b.x);
 }
 function trimArtwork(canvas){
  const w=canvas.width,h=canvas.height;
  try{
   const ctx=canvas.getContext("2d"),data=ctx.getImageData(0,0,w,h).data;
   const counts=new Uint32Array(h);let left=w,right=-1;
   function ink(i){return data[i+3]>35&&Math.min(data[i],data[i+1],data[i+2])<225;}
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(ink((y*w+x)*4))counts[y]++;
   const active=y=>counts[y]>=Math.max(2,Math.floor(w*.002));
   let top=0,bottom=h-1;
   while(top<h&&!active(top))top++;
   while(bottom>top&&!active(bottom))bottom--;
   if(bottom-top<8)return canvas;
   // A thin page header rule followed by whitespace is not figure artwork.
   let end=top;while(end<bottom&&active(end+1))end++;
   let next=end+1;while(next<bottom&&!active(next))next++;
   if(end-top<=Math.max(3,Math.floor(h*.012))&&counts[top]>w*.40&&next-end>h*.035&&bottom-next>h*.25)top=next;
   for(let y=top;y<=bottom;y++)for(let x=0;x<w;x++)if(ink((y*w+x)*4)){left=Math.min(left,x);right=Math.max(right,x);}
   if(right-left<8)return canvas;
   const pad=6,x=Math.max(0,left-pad),y=Math.max(0,top-pad),r=Math.min(w,right+pad+1),b=Math.min(h,bottom+pad+1);
   const out=document.createElement("canvas");out.width=r-x;out.height=b-y;
   out.getContext("2d").drawImage(canvas,x,y,r-x,b-y,0,0,r-x,b-y);
   return out;
  }catch{return canvas;}
 }
 function figure(key){
  if(!/^figure:[a-z]?\d+(?:\.\d+)*[a-z]?$/i.test(key))return null;
  const n=key.split(":")[1].replace(/\./g,"\\.");
  const pattern=new RegExp("^\\s*(?:Figure|Fig\\.)\\s*"+n+"\\s*[:.]\\s*","i"),matches=[];
  for(const page of document.querySelectorAll(".page[data-page-number],.pdfViewer [data-page-number]")){
   const canvas=page.querySelector(".canvasWrapper canvas,canvas");
   if(!canvas||canvas.width<100||canvas.height<100)continue;
   const rows=lines(page,canvas);rows.forEach((row,i)=>{if(pattern.test(row.text))matches.push({page,canvas,rows,i});});
  }
  if(matches.length!==1)return null;
  const {page,canvas,rows,i}=matches[0],caption=rows[i];
  const column=caption.right-caption.x<.49?(caption.x>.43?[.48,.99]:[.01,.53]):[.01,.99];
  let top=.035;
  for(const r of rows){
   if(r.bottom>=caption.y-.012||r.right<column[0]||r.x>column[1])continue;
   if(r.text.length>=65&&/[.!?;:]\s*$/.test(r.text)&&/[a-z]{3}/i.test(r.text))top=Math.max(top,r.bottom+.008);
  }
  if(caption.y-top<.065)top=Math.max(.02,caption.y-.32);
  const bottom=Math.min(.99,caption.y-.004);
  if(bottom-top<.025)return null;
  const sx=Math.round(column[0]*canvas.width),sy=Math.round(top*canvas.height);
  const sw=Math.min(canvas.width-sx,Math.round((column[1]-column[0])*canvas.width)),sh=Math.min(canvas.height-sy,Math.round((bottom-top)*canvas.height));
  if(sw<=0||sh<=0)return null;
  const out=document.createElement("canvas"),scale=Math.min(1,1200/sw,1200/sh);
  out.width=Math.max(1,Math.round(sw*scale));out.height=Math.max(1,Math.round(sh*scale));
  try{out.getContext("2d").drawImage(canvas,sx,sy,sw,sh,0,0,out.width,out.height);}catch{return null;}
  const wrap=document.createElement("div");wrap.className="ip-pdf-fallback";
  const trimmed=trimArtwork(out);
  trimmed.setAttribute("role","img");trimmed.setAttribute("aria-label","PDF region above figure "+key.split(":")[1]);
  wrap.append(trimmed);return wrap;
 }
 // Use the reader's own PDF pixels for statements whose matching HTML is
 // unavailable. Require a unique heading and a recognizable following boundary.
 function statementRegions(key,pages){
  if(!/^(theorem|lemma|proposition|corollary|definition):[a-z]?\d+(?:\.\d+)*[a-z]?$/i.test(key))return null;
  const [kind,num]=key.split(":"),escaped=num.replace(/\./g,"\\.");
  const heading=new RegExp("^"+kind+"\\s+"+escaped+"(?=$|\\s|[(:.]\\s*[^\\d])","i");
  const proof=new RegExp("^(?:the\\s+)?proof\\s+of\\s+(?:the\\s+)?"+kind+"\\s+"+escaped+"(?=$|\\s|[.:,])","i");
  const standalone=/^(?:Proof[.:]|[A-Z]?\d+(?:\.\d+)*\s+[A-Z][A-Za-z].{2,80}$)/;
  const pagesSorted=[...pages].sort((a,b)=>a.number-b.number);
  const hits=[];
  for(const p of pagesSorted)for(let i=0;i<p.rows.length;i++){
   const r=p.rows[i],text=C.norm(r.text);
   if(heading.test(text)&&C.typed(text)===key&&r.y>.025&&r.bottom<.97)hits.push({p,i});
  }
  if(hits.length!==1)return null;
  const {p,i}=hits[0],start=p.rows[i];
  const initial=pagesSorted.indexOf(p);
  const regions=[];
  // A full-width block is safe only when the text spans the center of the
  // page. Refuse uncertain multi-column layout rather than include a neighbor.
  const bodyRow=r=>r.y>.025&&r.bottom<.97&&!/^\d{1,4}$/.test(C.norm(r.text));
  let foundWide=false;
  for(let offset=0;offset<3;offset++){
   const page=pagesSorted[initial+offset];
   if(!page||page.number!==p.number+offset)return null;
   const rows=page.rows.filter(bodyRow);
   const from=offset===0?start.y:Math.min(...rows.map(r=>r.y));
   if(!Number.isFinite(from))return null;
   const block=rows.filter(r=>r.y>=from-.001);
   const boundary=block.find(r=>{
    if(offset===0&&Math.abs(r.y-start.y)<.003)return false;
    const t=C.norm(r.text);
    return proof.test(t)||standalone.test(t)||(/^(theorem|lemma|proposition|corollary|definition):/.test(C.typed(t)||"")&&C.typed(t)!==key);
   });
   const included=block.filter(r=>!boundary||r.y<boundary.y-.003);
   if(included.some(r=>r.x<.42&&r.right>.58&&r.right-r.x>.46))foundWide=true;
   if(included.length){
    const left=Math.max(0,Math.min(...included.map(r=>r.x))-.025);
    const right=Math.min(1,Math.max(...included.map(r=>r.right))+.025);
    const top=Math.max(0,from-.008);
    const last=Math.max(...included.map(r=>r.bottom));
    const bottom=Math.min(.99,boundary?Math.min(boundary.y-.003,last+.012):last+.012);
    if(bottom-top<.01||right-left<.08)return null;
    regions.push({number:page.number,left,right,top,bottom});
   }
   if(boundary)return foundWide&&regions.length?regions:null;
  }
  return null;
 }
 function statement(key){
  const pages=[],seen=new Set();
  for(const page of document.querySelectorAll(".page[data-page-number],.pdfViewer [data-page-number]")){
   const number=Number(page.getAttribute("data-page-number")),canvas=page.querySelector(".canvasWrapper canvas,canvas");
   if(!Number.isInteger(number)||number<1||seen.has(number)||!canvas||canvas.width<100||canvas.height<100)continue;
   const rows=lines(page,canvas);if(!rows.length)continue;
   seen.add(number);pages.push({number,canvas,rows});
  }
  const regions=statementRegions(key,pages);if(!regions)return null;
  const wrap=document.createElement("div");wrap.className="ip-pdf-fallback ip-statement-fallback";
  for(const region of regions){
   const {canvas}=pages.find(p=>p.number===region.number);
   const sx=Math.max(0,Math.floor(region.left*canvas.width)),sy=Math.max(0,Math.floor(region.top*canvas.height));
   const sw=Math.min(canvas.width-sx,Math.ceil(region.right*canvas.width)-sx),sh=Math.min(canvas.height-sy,Math.ceil(region.bottom*canvas.height)-sy);
   if(sw<=0||sh<=0)return null;
   const out=document.createElement("canvas"),scale=Math.min(1,1800/sw,1800/sh);
   out.width=Math.max(1,Math.round(sw*scale));out.height=Math.max(1,Math.round(sh*scale));
   try{out.getContext("2d").drawImage(canvas,sx,sy,sw,sh,0,0,out.width,out.height);}catch{return null;}
   out.setAttribute("role","img");out.setAttribute("aria-label",key.replace(":"," ")+" — PDF page "+region.number);
   wrap.append(out);
  }
  return wrap;
 }
 return {figure,statement,statementRegions};
})();

if(typeof module!=="undefined")module.exports=IperPaperPDF;
