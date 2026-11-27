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
  const label=document.createElement("p");label.textContent="Original PDF · approximate crop · page "+(page.dataset.pageNumber||"?");
  const trimmed=trimArtwork(out);
  trimmed.setAttribute("role","img");trimmed.setAttribute("aria-label","PDF region above figure "+key.split(":")[1]);
  wrap.append(trimmed,label);return wrap;
 }
 return {figure};
})();
