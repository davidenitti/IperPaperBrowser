"use strict";
const IperPaperCore=(function createCore(){
 const norm=s=>String(s??"").replace(/\s+/g," ").trim();
 const id=/^(?:\d{4}\.\d{4,5}|[a-z][a-z.-]*\/\d{7})(?:v[1-9]\d*)?$/i;
 const base=s=>s.replace(/v\d+$/i,""), versioned=s=>/v[1-9]\d*$/i.test(s);
 const kinds={figure:"figure",fig:"figure",table:"table",tab:"table",equation:"equation",eq:"equation"};
 const key=(k,n)=>k+":"+String(n).toLowerCase();
 const number="[A-Z]?\\d+(?:\\.\\d+)*(?:[a-z])?";
 function typed(s){
  const m=norm(s).match(new RegExp("^(Figure|Fig\\.?|Table|Tab\\.?|Equation|Eq\\.?)\\s*\\(?("+number+")\\)?(?=$|[\\s:.,])","i"));
  return m?key(kinds[m[1].toLowerCase().replace(".","")],m[2]):null;
 }
 function label(s){
  const t=norm(s),k=typed(t);if(k)return k.split(":")[1];
  const m=t.match(new RegExp("^\\[?\\(?("+number+")\\)?\\]?[.:]?$","i"));return m?m[1].toLowerCase():null;
 }
 function ref(s,href="",context=""){
  const t=norm(s);let dest=href;
  try{dest=decodeURIComponent(href);}catch{}
  const h=dest.replace(/^.*#/,"").match(/^(figure|fig|table|tab|equation|eq|cite|citation|bib)[.:-](.+)$/i);
  const kind=h?(/^(cite|citation|bib)$/i.test(h[1])?"citation":kinds[h[1].toLowerCase()]):null;
  // alphaXiv already provides citation hover cards. Never handle those links.
  if(kind==="citation")return null;
  if(/^\[\d+\]$/.test(t))return null;
  // Do not guess individual members of multi-reference links.
  if(/[,–—]\s*\d/.test(t))return null;
  const k=typed(t);if(k)return kind&&!k.startsWith(kind+":")?null:k;
  const n=label(t);
  if(n){
   if(kind)return key(kind,n);
   if(/^\(\d+(?:\.\d+)*[a-z]?\)$/i.test(t))return key("equation",n);
   const esc=n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),c=norm(context);
   const match=c.match(new RegExp("\\b(Figure|Fig\\.?|Table|Tab\\.?|Equation|Eq\\.?)\\s*\\(?"+esc+"\\)?(?=$|[^\\w.])","i"));
   const bracket=new RegExp("\\[[^\\]]*\\b"+esc+"\\b[^\\]]*\\]").test(c);
   if(match&&!bracket)return key(kinds[match[1].toLowerCase().replace(".","")],n);
  }
  // Only infer a type from named PDF destinations, not arbitrary page coordinates.
  if(!t&&h&&/^[A-Z]?\d+[a-z]?$/i.test(h[2]))return key(kind,h[2]);
  return null;
 }
 function paperId(url){
  try{const u=new URL(url),m=u.pathname.match(/^\/pdf\/(.+?)\/?$/);return u.protocol==="https:"&&["alphaxiv.org","www.alphaxiv.org"].includes(u.hostname)&&m&&id.test(m[1])?m[1]:null;}catch{return null;}
 }
 function assetVersion(paper,urls){
  if(versioned(paper))return paper;
  const matches=new Set();
  for(const raw of urls)try{const u=new URL(raw);
   if(u.protocol!=="https:")continue;
   let v="";
   if(u.hostname==="pdfs.assets.alphaxiv.org")v=u.pathname.slice(1).replace(/\.pdf$/i,"");
   else if(u.hostname==="arxiv.org"&&u.pathname.startsWith("/pdf/"))v=u.pathname.slice(5).replace(/\.pdf$/i,"");
   if(id.test(v)&&versioned(v)&&base(v)===paper)matches.add(v);
  }catch{}
  return matches.size===1?[...matches][0]:paper;
 }
 function safeAsset(raw,source){
  try{const u=new URL(raw,source),b=new URL(source);return u.origin==="https://arxiv.org"&&!u.username&&!u.password&&u.pathname.startsWith(b.pathname.replace(/\/$/,"")+"/")&&/\.(png|jpe?g|gif|webp|svg)$/i.test(u.pathname)?u.href:null;}catch{return null;}
 }
 return {norm,id,base,versioned,key,typed,label,ref,paperId,assetVersion,safeAsset};
})();
if(typeof module!=="undefined")module.exports=IperPaperCore;
