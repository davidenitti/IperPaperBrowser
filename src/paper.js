"use strict";
const IperPaperPaper=(()=>{
 const C=IperPaperCore;
 const selectors={figure:".ltx_figure",table:".ltx_table",equation:".ltx_equation,.ltx_equationgroup"};
 const all=Object.values(selectors).join(",");
 const tags={figure:".ltx_tag_figure",table:".ltx_tag_table",equation:".ltx_tag_equation"};
 function parse(html,url){
  // Template contents are inert; no remote script, image or stylesheet executes here.
  const template=document.createElement("template");template.innerHTML=html;
  const doc=template.content,refs=new Map(),explicitEquations=new Map();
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
  // LaTeXML can place several numbered rows in a single equationgroup.
  // Bind each equation tag to the closest actual numbered row instead of
  // treating the whole group as the target of every reference.
  for(const tag of doc.querySelectorAll(".ltx_tag_equation,.ltx_eqn_eqno")){
   const n=C.label(tag.textContent);if(!n)continue;
   const owner=tag.closest(selectors.equation);
   if(!owner)continue;
   const row=tag.closest("tr");
   const target=row&&owner.contains(row)&&row.querySelector("math")?row:owner;
   const k=C.key("equation",n),list=explicitEquations.get(k)||[];
   if(!list.includes(target))list.push(target);
   explicitEquations.set(k,list);
   add(k,target);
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
   // Explicit numbered targets take precedence over inferred reference links.
   let list=explicitEquations.get(k)||refs.get(k)||[];
   list=list.filter(el=>!list.some(other=>other!==el&&el.contains(other)));
   return list.length===1?list[0]:null;
  }};
 }
 const htmlTags=new Set("div span p br figure figcaption img table caption colgroup col thead tbody tfoot tr td th b strong i em sup sub ol ul li dl dt dd code pre blockquote".split(" "));
 const mathTags=new Set("math mrow mi mn mo mtext ms mspace mfrac msqrt mroot mstyle merror mpadded mphantom mfenced menclose msub msup msubsup munder mover munderover mmultiscripts mprescripts none mtable mtr mlabeledtr mtd maligngroup malignmark semantics".split(" "));
 const mathAttrs=new Set("display mathvariant mathsize stretchy symmetric fence separator form accent accentunder largeop movablelimits lspace rspace minsize maxsize linethickness numalign denomalign bevelled notation width height depth voffset lquote rquote open close separators rowalign columnalign rowspacing columnspacing rowlines columnlines frame framespacing rowspan columnspan scriptlevel displaystyle".split(" "));
 const forbidden=new Set("script style iframe object embed link meta base form input button textarea select audio video source picture svg annotation annotation-xml noscript template".split(" "));
 const mathNS="http://www.w3.org/1998/Math/MathML",svgNS="http://www.w3.org/2000/svg";
 const svgTags=new Set("svg g path rect circle ellipse line polyline polygon text tspan defs clipPath mask linearGradient radialGradient stop symbol use pattern title desc".split(" "));
 const svgAttrs=new Set("viewBox width height x y x1 y1 x2 y2 cx cy r rx ry d points transform fill stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit opacity fill-opacity stroke-opacity fill-rule clip-rule clip-path mask font-family font-size font-weight font-style text-anchor dominant-baseline dx dy rotate preserveAspectRatio gradientUnits gradientTransform offset stop-color stop-opacity fx fy spreadMethod patternUnits patternContentUnits patternTransform clipPathUnits maskUnits maskContentUnits id href".split(" "));
 let svgSerial=0;
 function safeSvg(source){
  const prefix="ip-svg-"+(++svgSerial)+"-",ids=new Map();
  for(const el of [source,...source.querySelectorAll("[id]")])if(el.id)ids.set(el.id,prefix+ids.size);
  let count=0;
  function copy(node){
   if(++count>30000)return null;
   if(node.nodeType===3)return document.createTextNode(node.textContent);
   if(node.nodeType!==1||node.namespaceURI!==svgNS||!svgTags.has(node.localName))return null;
   const out=document.createElementNS(svgNS,node.localName);
   for(const a of node.attributes){
    const name=a.localName;let v=a.value;
    if(!svgAttrs.has(name)||v.length>500000)continue;
    if(name==="id"){if(ids.has(v))out.setAttribute(name,ids.get(v));continue;}
    if(name==="href"){if(v.startsWith("#")&&ids.has(v.slice(1)))out.setAttribute("href","#"+ids.get(v.slice(1)));continue;}
    if(/url\s*\(/i.test(v)){
     const m=v.match(/^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)$/i);
     if(!m||!ids.has(m[1]))continue;
     v="url(#"+ids.get(m[1])+")";
    }
    out.setAttribute(name,v);
   }
   for(const child of node.childNodes){const c=copy(child);if(c)out.append(c);}
   return out;
  }
  const out=copy(source);
  if(!out||!out.querySelector("path,rect,circle,ellipse,line,polyline,polygon,text,use"))return null;
  out.setAttribute("role","img");return out;
 }
 // Preserve only known, non-executable LaTeXML formatting in table previews.
 // Never copy raw class/style attributes or external stylesheet references.
 // LaTeXML also uses div/span elements with table roles/classes.
 function tableTag(node){
  const tag=node.localName;
  if(/^(table|thead|tbody|tfoot|tr|td|th|col|colgroup|caption)$/.test(tag))return tag;
  if(!/^(div|span|section)$/.test(tag))return tag;
  const classes=new Set((node.getAttribute("class")||"").split(/\s+/));
  const role=node.getAttribute("role");
  if(classes.has("ltx_td")||role==="cell"||role==="gridcell")return "td";
  if(classes.has("ltx_th")||role==="columnheader"||role==="rowheader")return "th";
  if(classes.has("ltx_tr")||role==="row")return "tr";
  if(classes.has("ltx_thead"))return "thead";
  if(classes.has("ltx_tfoot"))return "tfoot";
  if(classes.has("ltx_tbody")||role==="rowgroup")return "tbody";
  if(classes.has("ltx_tabular")||role==="table"||role==="grid")return "table";
  return tag;
 }
 const tableDisplay={table:"table",thead:"table-header-group",tbody:"table-row-group",tfoot:"table-footer-group",tr:"table-row",td:"table-cell",th:"table-cell",col:"table-column",colgroup:"table-column-group",caption:"table-caption"};
 function tableFormatting(source,out){
  // LaTeXML uses <th> for row labels as well as actual emphasized headings.
  // Neutralize browser defaults before applying explicit author formatting.
  const rules={};
  const tag=out.localName||tableTag(source);
  if(tag==="table")Object.assign(rules,{"font-family":'"Times New Roman", Times, serif',"font-size":"13px","line-height":"1.3","font-weight":"normal","border-collapse":"collapse","border":"0","margin":"7px auto 2px","width":"max-content","max-width":"none"});
  if(tag==="td"||tag==="th")Object.assign(rules,{"font-family":"inherit","font-size":"inherit","font-weight":"inherit","font-style":"inherit","border":"0","padding":"2px 6px","text-align":"center","vertical-align":"middle","white-space":"nowrap"});
  if(tag==="figcaption"||tag==="caption")Object.assign(rules,{"font-family":'"Times New Roman", Times, serif',"font-size":"13px","font-weight":"normal","line-height":"1.35","text-align":"left","white-space":"normal","margin":"3px 0 6px"});
  if((tag==="td"||tag==="th")&&!source.previousElementSibling)rules["text-align"]="left";
  const apply=(name,value)=>{rules[name]=value;};
  for(const name of (source.getAttribute("class")||"").split(/\s+/)){
   const font=name.match(/^ltx_font_(bold|medium|upright|italic|slanted|smallcaps|serif|sansserif|typewriter)$/);
   if(font){
    switch(font[1]){
     case "bold":apply("font-weight","bold");break;
     case "medium":apply("font-weight","normal");break;
     case "upright":apply("font-style","normal");break;
     case "italic":case "slanted":apply("font-style","italic");break;
     case "smallcaps":apply("font-variant","small-caps");break;
     case "serif":apply("font-family","serif");break;
     case "sansserif":apply("font-family","sans-serif");break;
     case "typewriter":apply("font-family","monospace");break;
    }
   }
   const align=name.match(/^ltx_align_(left|right|center|justify|top|bottom|middle|baseline)$/);
   if(align)apply(/^(left|right|center|justify)$/.test(align[1])?"text-align":"vertical-align",align[1]);
   if(name==="ltx_centering")apply("text-align","center");
   if(name==="ltx_align_char")apply("text-align","right");
   if(name==="ltx_tag_table")apply("font-weight","bold");
   if(/^ltx_border_[trbl]+$/.test(name)){
    const edges=name.slice("ltx_border_".length);
    for(const [letter,side] of [["t","top"],["r","right"],["b","bottom"],["l","left"]]){
     if(edges.includes(letter))apply("border-"+side,edges.includes(letter+letter)?"3px double currentColor":"1px solid currentColor");
    }
   }
  }
  // CSSOM parses declarations on the inert source; copy only validated values.
  const allowed={
   "text-align":/^(left|right|center|justify|start|end)$/,
   "vertical-align":/^(top|bottom|middle|baseline|sub|super)$/,
   "font-weight":/^(normal|bold|[1-9]00)$/,
   "font-style":/^(normal|italic|oblique)$/,
   "font-variant":/^(normal|small-caps)$/,
   "text-decoration-line":/^(none|underline|line-through|overline)$/,
   "color":/^(?:#[0-9a-f]{3,8}|[a-z]{3,24}|rgba?\([\d.,% /\s]+\)|hsla?\([\d.,% /\s-]+\))$/i,
   "background-color":/^(?:#[0-9a-f]{3,8}|[a-z]{3,24}|rgba?\([\d.,% /\s]+\)|hsla?\([\d.,% /\s-]+\))$/i
  };
  for(const [name,pattern] of Object.entries(allowed)){
   const value=source.style?.getPropertyValue(name)?.trim();
   if(value&&pattern.test(value)&&! /^(inherit|initial|unset|revert|revert-layer)$/i.test(value))apply(name,value);
  }
  for(const side of ["top","right","bottom","left"]){
   const style=source.style?.getPropertyValue("border-"+side+"-style");
   if(/^(solid|double|dashed|dotted|none)$/.test(style||"")){
    const width=source.style?.getPropertyValue("border-"+side+"-width")||"1px";
    const color=source.style?.getPropertyValue("border-"+side+"-color")||"currentColor";
    if(/^(?:[0-4](?:\.\d+)?px|thin|medium|thick)$/.test(width)&&allowed.color.test(color))apply("border-"+side,width+" "+style+" "+color);
   }
  }
  for(const [name,value] of Object.entries(rules))out.style.setProperty(name,value);
  if(tableDisplay[tag])out.style.setProperty("display",tableDisplay[tag],"important");
 }
 function preview(source,base,kind="",useKaTeX=false){
  const fragment=document.createDocumentFragment();let budget=12000;
  function clone(node,parent){
   if(--budget<0)return;
   if(node.nodeType===3){parent.append(document.createTextNode(node.textContent));return;}
   if(node.nodeType!==1)return;
   if(kind==="equation"&&node.matches(".ltx_tag_equation,.ltx_eqn_eqno"))return;
   const math=node.namespaceURI===mathNS;
   const tag=kind==="table"&&!math?tableTag(node):node.localName.toLowerCase();
   if(useKaTeX&&math&&tag==="math"&&typeof IperPaperMath!=="undefined"&&IperPaperMath.render(node,parent,node.getAttribute("display")==="block"))return;
   if(node.namespaceURI===svgNS&&tag==="svg"){const safe=safeSvg(node);if(safe)parent.append(safe);return;}
   if(forbidden.has(tag)||(math&&!mathTags.has(tag)))return;
   if(!math&&!htmlTags.has(tag)){for(const child of node.childNodes)clone(child,parent);return;}
   const out=math?document.createElementNS(mathNS,tag):document.createElement(tag);
   if(math){
    for(const a of node.attributes)if(mathAttrs.has(a.name))out.setAttribute(a.name,a.value.slice(0,300));
    if(tag==="math"&&!node.children.length&&node.getAttribute("alttext"))out.textContent=node.getAttribute("alttext");
   }else if(tag==="img"){
    const src=C.safeAsset(node.getAttribute("src"),base);
    if(!src){parent.append(document.createTextNode("[Image unavailable]"));return;}
    out.referrerPolicy="no-referrer";out.alt=node.getAttribute("alt")||"Paper figure";out.loading="eager";out.src=src;
    out.addEventListener("error",()=>out.replaceWith(document.createTextNode("[Image unavailable — open arXiv source]")),{once:true});
   }else if(tag==="td"||tag==="th"||tag==="col"||tag==="colgroup"){
    for(const a of (tag==="col"||tag==="colgroup"?["span"]:["rowspan","colspan"])){const n=Number(node.getAttribute(a)||node.getAttribute("aria-"+a)||node.getAttribute("data-"+a));if(Number.isInteger(n)&&n>0&&n<=100)out.setAttribute(a,String(n));}
   }
   if(kind==="table"&&!math)tableFormatting(node,out);
   parent.append(out);for(const child of node.childNodes)clone(child,out);
  }
  if(source.localName==="tr"){
   const table=document.createElement("table"),tbody=document.createElement("tbody");
   table.append(tbody);fragment.append(table);clone(source,tbody);
  }else clone(source,fragment);
  if(kind==="table"){
   for(const table of [...fragment.querySelectorAll("table")]){
    // A semantic table may have a wrapper around its rows. Only lift rows
    // owned by this table, preserving nested tables and row order.
    for(const row of [...table.querySelectorAll("tr")]){
     if(row.closest("table")!==table)continue;
     const group=row.parentElement;
     if(group===table||/^(thead|tbody|tfoot)$/.test(group?.localName||"")&&group.parentElement===table)continue;
     let body=table.querySelector(":scope > tbody:last-child");
     if(!body){body=document.createElement("tbody");body.style.setProperty("display","table-row-group","important");table.append(body);}
     body.append(row);
    }
    for(const row of table.querySelectorAll("tr")){
     if(row.closest("table")!==table)continue;
     for(const cell of [...row.querySelectorAll("td,th")])if(cell.closest("tr")===row&&cell.parentElement!==row)row.append(cell);
    }
   }
  }
  if(budget<0)fragment.append(document.createTextNode(" … Preview truncated."));
  return fragment;
 }
 // Prefer the main caption, not the separate captions of subfigures.
 function mainCaption(source,key){
  if(!source)return "";
  const matches=[...source.querySelectorAll("figcaption,.ltx_caption")].filter(el=>el.closest(".ltx_figure")===source);
  const exact=matches.find(el=>C.typed(el.textContent)===key);
  return C.norm(exact?.textContent||matches[0]?.textContent||"");
 }
 async function prepareArtwork(fragment,timeoutMs=8000){
  const images=[...fragment.querySelectorAll("img")];
  const pending=new Set(images),failed=new Set();let timer;
  const wait=Promise.all(images.map(async img=>{
   try{await img.decode();if(!img.naturalWidth||!img.naturalHeight)failed.add(img);}
   catch{failed.add(img);}finally{pending.delete(img);}
  }));
  try{
   await Promise.race([wait,new Promise(resolve=>{timer=setTimeout(resolve,timeoutMs);})]);
   for(const img of pending)failed.add(img);
   for(const img of failed)if(img.parentNode)img.replaceWith(document.createTextNode("[Image unavailable]"));
   return {complete:failed.size===0,images:images.length,failed:failed.size};
  }finally{clearTimeout(timer);}
 }
 return {parse,preview,mainCaption,prepareArtwork};
})();
