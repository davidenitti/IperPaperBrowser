"use strict";
const IperPaperPaper=(()=>{
 const C=IperPaperCore;
 const selectors={figure:".ltx_figure",table:".ltx_table",equation:".ltx_equation,.ltx_equationgroup",citation:".ltx_bibitem"};
 const all=Object.values(selectors).join(",");
 const tags={figure:".ltx_tag_figure",table:".ltx_tag_table",equation:".ltx_tag_equation",citation:".ltx_tag_bibitem,.ltx_bibtag"};
 function parse(html,url){
  // Template contents are inert; no remote script, image or stylesheet executes here.
  const template=document.createElement("template");template.innerHTML=html;
  const doc=template.content,refs=new Map();
  function add(k,el){if(!k||!el)return;const list=refs.get(k)||[];if(!list.includes(el))list.push(el);refs.set(k,list);}
  for(const [kind,sel] of Object.entries(selectors)){
   for(const el of doc.querySelectorAll(sel)){
    for(const tag of el.querySelectorAll(tags[kind])){
     if(tag.closest(sel)!==el)continue;
     const n=C.label(tag.textContent);if(n)add(C.key(kind,n),el);
    }
    if(kind==="figure"||kind==="table"){
     const k=C.typed(el.querySelector("figcaption,.ltx_caption")?.textContent);
     if(k?.startsWith(kind+":"))add(k,el);
    }
   }
  }
  for(const a of doc.querySelectorAll("a[href^='#']")){
   let id;try{id=decodeURIComponent(a.getAttribute("href").slice(1));}catch{continue;}
   const target=doc.getElementById(id),el=target?.closest(all);
   if(!el)continue;
   const kind=Object.keys(selectors).find(k=>el.matches(selectors[k]));
   const typed=C.typed(a.textContent),n=C.label(a.textContent);
   if(typed&&typed.startsWith(kind+":"))add(typed,el);
   else if(n&&!typed)add(C.key(kind,n),el);
  }
  return {url,count:refs.size,resolve(k){
   let list=refs.get(k)||[];
   list=list.filter(el=>!list.some(other=>other!==el&&el.contains(other)));
   return list.length===1?list[0]:null;
  }};
 }
 const htmlTags=new Set("div span p br figure figcaption img table caption thead tbody tfoot tr td th b strong i em sup sub ol ul li dl dt dd code pre blockquote".split(" "));
 const mathTags=new Set("math mrow mi mn mo mtext ms mspace mfrac msqrt mroot mstyle merror mpadded mphantom mfenced menclose msub msup msubsup munder mover munderover mmultiscripts mprescripts none mtable mtr mlabeledtr mtd maligngroup malignmark semantics".split(" "));
 const mathAttrs=new Set("display mathvariant mathsize stretchy symmetric fence separator form accent accentunder largeop movablelimits lspace rspace minsize maxsize linethickness numalign denomalign bevelled notation width height depth voffset lquote rquote open close separators rowalign columnalign rowspacing columnspacing rowlines columnlines frame framespacing rowspan columnspan scriptlevel displaystyle".split(" "));
 const forbidden=new Set("script style iframe object embed link meta base form input button textarea select audio video source picture svg annotation annotation-xml noscript template".split(" "));
 const mathNS="http://www.w3.org/1998/Math/MathML";
 function preview(source,base){
  const fragment=document.createDocumentFragment();let budget=12000;
  function clone(node,parent){
   if(--budget<0)return;
   if(node.nodeType===3){parent.append(document.createTextNode(node.textContent));return;}
   if(node.nodeType!==1)return;
   const tag=node.localName.toLowerCase(),math=node.namespaceURI===mathNS;
   if(forbidden.has(tag)||(math&&!mathTags.has(tag)))return;
   if(!math&&!htmlTags.has(tag)){for(const child of node.childNodes)clone(child,parent);return;}
   const out=math?document.createElementNS(mathNS,tag):document.createElement(tag);
   if(math){
    for(const a of node.attributes)if(mathAttrs.has(a.name))out.setAttribute(a.name,a.value.slice(0,300));
    if(tag==="math"&&!node.children.length&&node.getAttribute("alttext"))out.textContent=node.getAttribute("alttext");
   }else if(tag==="img"){
    const src=C.safeAsset(node.getAttribute("src"),base);
    if(!src){parent.append(document.createTextNode("[Image unavailable]"));return;}
    out.referrerPolicy="no-referrer";out.alt=node.getAttribute("alt")||"Paper figure";out.loading="lazy";out.src=src;
    out.addEventListener("error",()=>out.replaceWith(document.createTextNode("[Image unavailable — open arXiv source]")),{once:true});
   }else if(tag==="td"||tag==="th"){
    for(const a of ["rowspan","colspan"]){const n=Number(node.getAttribute(a));if(Number.isInteger(n)&&n>0&&n<=100)out.setAttribute(a,String(n));}
   }
   parent.append(out);for(const child of node.childNodes)clone(child,out);
  }
  clone(source,fragment);if(budget<0)fragment.append(document.createTextNode(" … Preview truncated."));
  return fragment;
 }
 return {parse,preview};
})();
