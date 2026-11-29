"use strict";
// Native highlight integration. No annotation storage, overlays, API writes or auth access.
const IperPaperHighlight=(()=>{
 const PAGE=".page,[data-page-number]", LAYER=".textLayer";
 const abbreviations=/(?:\bet\s+al|\b(?:e\.g|i\.e|cf|vs|figs?|eqs?|secs?|refs?|tab|dr|mr|mrs|prof|no|vol|pp|approx|resp|al|st))\.$/i;
 function sentence(text,offset){
  if(!text.trim()||offset<0||offset>=text.length)return null;
  const cuts=[0],groups=[];
  // Citation periods, decimal numbers and initials are not sentence ends.
  // PDF spans can omit a space after terminal punctuation, so recognize
  // a capitalized next sentence even when those spans touch.
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(ch==="("||ch==="["){groups.push(ch);continue;}
   if(ch===")"||ch==="]"){
    if(groups.at(-1)===(ch===")"?"(":"["))groups.pop();
    continue;
   }
   if(!/[.!?]/.test(ch))continue;
   if(ch==="."&&/\d/.test(text[i-1]||"")&&/\d/.test(text[i+1]||""))continue;
   let end=i+1;
   while(end<text.length&&/[.!?]/.test(text[end]))end++;
   const remaining=groups.slice();
   while(end<text.length&&/["'’”)\]]/.test(text[end])){
    const closer=text[end];
    if(remaining.at(-1)===(closer===")"?"(":closer==="]"?"[":null))remaining.pop();
    end++;
   }
   if(remaining.length)continue;
   const tail=text.slice(Math.max(0,i-24),i+1),next=text.slice(end).trimStart();
   if(ch==="."&&(abbreviations.test(tail)||/\b[A-Z]\.$/.test(tail)))continue;
   if(ch==="."&&/\betc\.$/i.test(tail)&&next&&!/^[\p{Lu}]/u.test(next))continue;
   if(ch==="."&&/\b(?:e|i)\.$/i.test(tail)&&/^[gi]\./i.test(next))continue;
   // Do not split words, URLs, or decimal-like tokens. A period directly
   // before an uppercase letter can also be a lost PDF inter-span space.
   if(end<text.length&&!/\s/.test(text[end])&&!/^[\p{Lu}]/u.test(text.slice(end)))continue;
   // Keep a trailing citation with its sentence, not the next sentence.
   // Bracketed numbers or author/year markers only, not arbitrary prose.
   let citationEnd=end;
   while(true){
    const m=text.slice(citationEnd).match(/^\s*(?:\[(?:\d+(?:\s*[,;–-]\s*\d+)*|[A-Za-z][A-Za-z0-9 ,;-]{0,50}\d{2,4}[a-z]?)\]|\([^()\n]{1,250}\b(?:19|20)\d{2}[a-z]?[^()\n]*\))(?=\s|[.!?]|$)/);
    if(!m)break;
    citationEnd+=m[0].length;
   }
   if(citationEnd>end){end=citationEnd;if(/[.!?]/.test(text[end]||""))end++;}
   cuts.push(end);groups.length=0;i=end-1;
  }
  if(cuts.at(-1)!==text.length)cuts.push(text.length);
  for(let i=1;i<cuts.length;i++){
   let start=cuts[i-1],end=cuts[i];
   while(start<end&&/\s/.test(text[start]))start++;
   while(end>start&&/\s/.test(text[end-1]))end--;
   if(offset>=start&&offset<end&&end-start<=2400)return {start,end};
  }
  return null;
 }
 // Build contiguous visual lines in DOM order before checking wraps. Comparing
 // only the last italic/math span of one row with the first span of the next
 // can incorrectly classify an ordinary wrap as a column change.
 function visualLines(items){
  const rows=[];
  for(let i=0;i<items.length;i++){
   const r=items[i].r,prev=rows.at(-1),h=Math.max(r.height||r.bottom-r.top,prev?.height||0,8);
   const center=(r.top+r.bottom)/2;
   if(prev&&Math.abs(center-prev.center)<=h*.62&&r.left>=prev.lastLeft-h*1.5&&r.left-prev.right<=h*4){
    prev.end=i;prev.left=Math.min(prev.left,r.left);prev.right=Math.max(prev.right,r.right);
    prev.top=Math.min(prev.top,r.top);prev.bottom=Math.max(prev.bottom,r.bottom);prev.height=Math.max(prev.height,r.height||r.bottom-r.top);prev.lastLeft=r.left;
    continue;
   }
   rows.push({start:i,end:i,left:r.left,right:r.right,top:r.top,bottom:r.bottom,center,height:r.height||r.bottom-r.top,lastLeft:r.left});
  }
  return rows;
 }
 function lineRun(items,hit){
  const rows=visualLines(items),at=rows.findIndex(r=>r.start<=hit&&hit<=r.end);
  if(at<0)return null;
  function heading(row,neighbor){
   const t=items.slice(row.start,row.end+1).map(item=>item.node.data.trim()).filter(Boolean).join(" ").replace(/\s+/g," ").trim();
   if(!t||t.length>160)return false;
   // Numbered section titles and conventional standalone section names.
   // Require title-like text, not a numbered sentence or equation.
   if(/^(?:\d+(?:\.\d+)*\.?\s+|(?:Appendix|Chapter|Section)\s+[A-Z0-9]+[.:]?\s+)\p{Lu}/u.test(t)&&!/[.!?;]$/.test(t)&&t.split(/\s+/).length<=16)return true;
   if(/^(?:abstract|introduction|background|related work|methods?|methodology|experiments?|results|discussion|conclusions?|limitations|references|acknowledg(?:e)?ments?|appendix)$/i.test(t))return true;
   // Large titles need not have section numbers. Do not join a larger
   // unpunctuated heading to the smaller body text.
   return !!neighbor&&row.height>neighbor.height*1.22&&!/[.!?;]$/.test(t);
  }
  function gap(a,b){
   if(heading(a,b)||heading(b,a))return true;
   const h=Math.max(a.height,b.height,8),dy=b.center-a.center;
   if(dy<=h*.55||dy>h*2.15)return true;
   // Whole-line overlap or a modest indentation on the same column.
   if(b.left>a.right+h*2||b.right<a.left-h*2)return true;
   return false;
  }
  let first=at,last=at;
  while(first>0&&hit-rows[first-1].start<=400&&!gap(rows[first-1],rows[first]))first--;
  while(last+1<rows.length&&rows[last+1].end-hit<=400&&!gap(rows[last],rows[last+1]))last++;
  return {first:rows[first].start,last:rows[last].end,row:rows[at],rows:rows.slice(first,last+1)};
 }
 function contains(r,x,y,pad=0){return x>=r.left-pad&&x<=r.right+pad&&y>=r.top-pad&&y<=r.bottom+pad;}
 function layerAt(doc,x,y){
  for(const el of doc.elementsFromPoint(x,y)){
   if(el.closest("#iperpaper-browser-preview"))return null;
   const page=el.closest(PAGE),layer=el.closest(LAYER)||page?.querySelector(LAYER);
   if(layer&&contains(layer.getBoundingClientRect(),x,y))return layer;
  }
  return null;
 }
 function rangeAt(doc,layer,x,y){
  const walker=doc.createTreeWalker(layer,doc.defaultView.NodeFilter.SHOW_TEXT);
  const items=[];let node;
  while((node=walker.nextNode())){
   if(!node.data.trim()||node.parentElement.closest(".endOfContent,[aria-hidden=true]"))continue;
   const range=doc.createRange();range.selectNodeContents(node);
   const r=range.getBoundingClientRect();
   if(r.width<.1||r.height<.1)continue;
   items.push({node,r});
  }
  if(!items.length||items.length>12000)return null;
  let hit=null,best=Infinity;
  for(let i=0;i<items.length;i++){
   const r=items[i].r;
   if(!contains(r,x,y,2))continue;
   const score=Math.abs(y-(r.top+r.bottom)/2)+Math.max(r.left-x,x-r.right,0)*5;
   if(score<best){best=score;hit=i;}
  }
  if(hit===null)return null;
  const range=doc.createRange(),clicked=items[hit].node;
  let char=0,dist=Infinity;
  for(let i=0;i<clicked.length;i++){
   range.setStart(clicked,i);range.setEnd(clicked,i+1);
   const r=range.getBoundingClientRect();
   if(!r.width)continue;
   const score=Math.abs(x-(r.left+r.right)/2)+Math.abs(y-(r.top+r.bottom)/2)*.2;
   if(score<dist){dist=score;char=i;}
  }
  const run=lineRun(items,hit);if(!run)return null;
  const {first,last}=run;
  const rowStarts=new Set(run.rows.map(r=>r.start));
  let text="",offset=-1;const positions=[];
  for(let i=first;i<=last;i++){
   const item=items[i],prev=items[i-1];
   if(i>first){
    const h=Math.max(item.r.height,prev.r.height,8);
    if(rowStarts.has(i)||item.r.left-prev.r.right>h*.10||(/[.!?]["'’”\)\]]*$/.test(text)&&/^\p{Lu}/u.test(item.node.data))){
     if(!/\s$/.test(text)&&!/^\s/.test(item.node.data))text+=" ";
    }
   }
   const start=text.length;
   text+=item.node.data;positions.push({node:item.node,start,end:text.length});
   if(i===hit)offset=start+char;
  }
  // An isolated numbered display equation: select its actual row, including
  // the equation number if it is in the same contiguous DOM run.
  // Multi-row/unnumbered equations intentionally use manual selection.
  const row=items.slice(run.row.start,run.row.end+1);
  const rowText=row.map(item=>item.node.data).join(" ");
  let bounds=sentence(text,offset);
  if(/\(\s*\d+(?:\.\d+)*[a-z]?\s*\)\s*$/i.test(rowText)&&/[=∫∑∏≤≥≈]/.test(rowText)&&!/[\p{L}]{4,}\s+[\p{L}]{4,}\s+[\p{L}]{4,}/u.test(rowText)){
   const a=positions.find(p=>p.node===row[0].node),z=positions.find(p=>p.node===row.at(-1).node);
   if(a&&z&&a.start<=offset&&offset<z.end)bounds={start:a.start,end:z.end};
  }
  if(!bounds)return null;
  const a=positions.find(p=>bounds.start>=p.start&&bounds.start<p.end);
  const z=positions.find(p=>bounds.end>p.start&&bounds.end<=p.end);
  if(!a||!z)return null;
  range.setStart(a.node,bounds.start-a.start);range.setEnd(z.node,bounds.end-z.start);
  return range.collapsed||!range.toString().trim()?null:range;
 }
 function selectedAt(doc,layer,x,y){
  const selection=doc.getSelection();
  if(!selection||selection.isCollapsed||selection.rangeCount!==1)return null;
  const r=selection.getRangeAt(0);
  if(!layer.contains(r.startContainer)||!layer.contains(r.endContainer))return null;
  return [...r.getClientRects()].some(box=>contains(box,x,y,3))?r.cloneRange():null;
 }
 function actionName(el){
  const values=[];
  function read(node){
   if(!node)return;
   for(const name of ["aria-label","title","data-tooltip","data-tooltip-content","data-label","data-action","data-testid"]){
    const value=node.getAttribute(name);
    if(value)values.push(value);
   }
   for(const id of ((node.getAttribute("aria-labelledby")||"")+" "+(node.getAttribute("aria-describedby")||"")).split(/\s+/)){
    const label=id&&node.ownerDocument.getElementById(id);
    if(label)values.push(label.textContent);
   }
  }
  read(el);
  // Some icon-only buttons place their accessible title on the SVG or trigger wrapper.
  for(const node of el.querySelectorAll("svg,svg title")){read(node);if(node.localName==="title")values.push(node.textContent);}
  if(el.parentElement?.childElementCount===1)read(el.parentElement);
  values.push(el.textContent);
  return values.map(x=>String(x||"").replace(/\s+/g," ").trim()).filter(Boolean);
 }
 function visible(doc,el){
  if(!el||!el.isConnected||el.disabled||el.getAttribute("aria-disabled")==="true")return false;
  const r=el.getBoundingClientRect(),style=doc.defaultView.getComputedStyle(el);
  return !!(r.width&&r.height&&style.display!=="none"&&style.visibility!=="hidden"&&style.opacity!=="0");
 }
 function tooltipLabels(doc,el){
  const labels=new Map(),r=el.getBoundingClientRect();
  for(const tip of doc.querySelectorAll('[role=tooltip],[data-radix-popper-content-wrapper],[data-state="delayed-open"],[data-state="instant-open"]')){
   if(tip===el||tip.contains(el)||!visible(doc,tip))continue;
   const b=tip.getBoundingClientRect(),t=String(tip.textContent||"").replace(/\s+/g," ").trim();
   if(t&&t.length<=100&&b.width<=300&&b.height<=100&&b.right>=r.left-80&&b.left<=r.right+80&&b.bottom>=r.top-100&&b.top<=r.bottom+100)labels.set(tip,t);
  }
  return labels;
 }
 function hover(el,on){
  if(!el.isConnected)return;
  const win=el.ownerDocument.defaultView,r=el.getBoundingClientRect();
  const options={bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,relatedTarget:null,pointerType:"mouse"};
  // React/Radix tooltips commonly listen to pointermove, not mouseenter alone.
  for(const type of on?["pointerover","pointermove","mouseover","mousemove"]:["pointerout","mouseout"]){
   const Constructor=type.startsWith("pointer")?win.PointerEvent:win.MouseEvent;
   if(Constructor)el.dispatchEvent(new Constructor(type,options));
  }
 }
 function negativeLabel(label){return /\b(?:remove|delete|undo|settings|ask|comment|copy|note|translate|explain|share|sign in)\b/i.test(label.replace(/[-_]+/g," "));}
 function isSaveNote(label){
  return /^(?:save|add|create)\s+(?:a\s+)?note(?:\s*(?:\(|\[)?(?:ctrl|control|cmd|command|⌘)\s*\+?\s*(?:enter|return|↵|↩|⏎)(?:\)|\])?)?$/i.test(String(label||"").replace(/[-_]+/g," ").replace(/\s+/g," ").trim());
 }
 function noteEmpty(el){
  return !String(typeof el.value==="string"?el.value:el.textContent||"").replace(/[\u200b\u00a0]/g," ").trim();
 }
 function modeOf(note,ask){
  function state(el){
   for(const name of ["aria-selected","aria-pressed","data-active","data-selected"]){
    const val=el.getAttribute(name);
    if(val==="true")return true;if(val==="false")return false;
   }
   const data=el.getAttribute("data-state")||"";
   if(/^(active|selected|on|checked)$/.test(data))return true;
   if(/^(inactive|unselected|off|unchecked)$/.test(data))return false;
   const classes=String(el.getAttribute("class")||"").split(/\s+/);
   if(classes.some(x=>/^(?:bg-(?:primary|brand|accent|red-\d+|rose-\d+|burgundy)|active|selected)$/.test(x)))return true;
   return null;
  }
  const n=state(note),a=state(ask);
  if(n===true&&a!==true||a===false&&n!==false)return "note";
  if(a===true&&n!==true||n===false&&a!==false)return "ask";
  // The actual selected tab in this composer has a filled background,
  // while the other one is transparent.
  const win=note.ownerDocument.defaultView;
  const solid=el=>{const c=win.getComputedStyle(el).backgroundColor;return !!c&&!/^(?:transparent|rgba\(\s*0,\s*0,\s*0,\s*0\s*\))$/i.test(c)&&!/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(c);};
  if(n===null&&a===null&&solid(note)!==solid(ask))return solid(note)?"note":"ask";
  return "unknown";
 }
 const NOTE_CONTROLS="button,[role=button],[role=tab],[role=menuitem],[tabindex='0']";
 function findNoteComposer(doc,range){
  const found=new Map(),bounds=range.getBoundingClientRect();
  const inputs=doc.querySelectorAll("textarea,input,[contenteditable=true],[role=textbox]");
  for(const input of inputs){
   if(!visible(doc,input))continue;
   const placeholder=[input.getAttribute("placeholder"),input.getAttribute("data-placeholder"),input.getAttribute("aria-label"),input.parentElement?.getAttribute("data-placeholder")].filter(Boolean).join(" ");
   let root=input.parentElement;
   for(let i=0;root&&root!==doc.body&&i<7;i++,root=root.parentElement){
    const r=root.getBoundingClientRect();
    if(r.width>Math.min(doc.defaultView.innerWidth,850)||r.height>330)break;
    if(r.right<bounds.left-200||r.left>bounds.right+200||r.bottom<bounds.top-200||r.top>bounds.bottom+200)continue;
    const controls=[...root.querySelectorAll(NOTE_CONTROLS)].filter(el=>visible(doc,el));
    const named=t=>controls.filter(el=>actionName(el).some(s=>s.toLowerCase()===t));
    const notes=named("note"),asks=named("ask ai");
    if(notes.length!==1||asks.length!==1)continue;
    // Both mode controls plus the known composer prompt identify the native UI.
    const prompt=placeholder+" "+(root.textContent||"");
    if(!/ask ai a question,\s*or save a note/i.test(prompt)&&!controls.some(el=>actionName(el).some(isSaveNote)))continue;
    found.set(root,{root,input,note:notes[0],ask:asks[0],controls});break;
   }
  }
  return found.size===1?[...found.values()][0]:null;
 }
 function saveControl(composer){
  if(!composer||!noteEmpty(composer.input)||modeOf(composer.note,composer.ask)!=="note")return null;
  const others=composer.controls.filter(el=>el!==composer.note&&el!==composer.ask&&!el.contains(composer.note)&&!el.contains(composer.ask));
  const explicit=others.filter(el=>actionName(el).some(isSaveNote));
  if(explicit.length)return explicit.length===1?explicit[0]:null;
  // Match the observed composer layout only: a row of color swatches followed
  // by a single trailing icon button. Do not select by index alone.
  const nr=composer.note.getBoundingClientRect();
  const sameRow=el=>{const r=el.getBoundingClientRect();return Math.abs((r.top+r.bottom)/2-(nr.top+nr.bottom)/2)<=Math.max(14,nr.height*.65)&&r.left>=nr.right-4;};
  const colored=others.filter(el=>{
   if(!sameRow(el)||el.querySelector("svg"))return false;
   const r=el.getBoundingClientRect();if(r.width<10||r.width>44||r.height<10||r.height>44)return false;
   const w=el.ownerDocument.defaultView;
   const nodes=[el,...el.querySelectorAll("span,div")].slice(0,5);
   return nodes.some(n=>{const c=w.getComputedStyle(n).backgroundColor||"";const m=c.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/);return m&&Math.max(...m.slice(1).map(Number))-Math.min(...m.slice(1).map(Number))>45;});
  });
  if(colored.length<3)return null;
  const last=Math.max(...colored.map(el=>el.getBoundingClientRect().right));
  const trailing=others.filter(el=>sameRow(el)&&el.getBoundingClientRect().left>=last-3&&el.querySelector("svg")&&!actionName(el).some(s=>negativeLabel(s)&&!isSaveNote(s)));
  return trailing.length===1?trailing[0]:null;
 }
 async function waitForNoteSave(doc,range,sameSelection){
  const win=doc.defaultView,wait=ms=>new Promise(resolve=>win.setTimeout(resolve,ms));
  const deadline=win.performance.now()+1700;let switched=false,seen=false;
  while(sameSelection()&&win.performance.now()<deadline){
   const composer=findNoteComposer(doc,range);
   if(!composer){await wait(50);continue;}
   seen=true;
   if(!noteEmpty(composer.input))return {handled:true,action:null};
   const mode=modeOf(composer.note,composer.ask);
   if(mode!=="note"){
    if(!switched){switched=true;composer.note.click();}
    await wait(60);continue;
   }
   const action=saveControl(composer);
   if(action)return {handled:true,action};
   // Some icon-only Save note buttons expose their name only after hover.
   const candidates=composer.controls.filter(el=>el!==composer.note&&el!==composer.ask&&el.querySelector("svg")&&actionName(el).every(s=>!negativeLabel(s)||isSaveNote(s)));
   for(const el of candidates){
    if(!sameSelection())break;
    const before=tooltipLabels(doc,el);hover(el,true);
    let match=false;
    for(let i=0;i<8&&sameSelection();i++){
     await wait(55);
     const tips=[...tooltipLabels(doc,el)].filter(([tip,t])=>before.get(tip)!==t).map(([,t])=>t);
     if([...actionName(el),...tips].some(isSaveNote)){match=true;break;}
    }
    hover(el,false);
    if(match&&sameSelection()&&visible(doc,el)&&noteEmpty(composer.input)&&modeOf(composer.note,composer.ask)==="note")return {handled:true,action:el};
   }
   await wait(50);
  }
  return {handled:seen,action:null};
 }
 // Read existing highlights from the site's DOM. No shadow annotations,
 // saved rectangles or private API calls.
 // Existing marks may have no annotation ID and be pointer-transparent.
 const HIGHLIGHT_SELECTOR='[data-highlight-id],[data-highlight],[data-annotation-type="highlight" i],[data-type="highlight" i],[data-testid*="highlight" i],.highlightAnnotation,.highlightEditor,[class*="highlight" i],[data-note-id],[data-annotation-id],mark';
 const COLOR_SELECTOR='[style],[fill],svg rect,svg path';
 function coloredValue(raw){
  const c=String(raw||"").trim().toLowerCase();
  const m=c.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/);
  return !!(m&&Number(m[4]??1)>0&&Math.max(...m.slice(1,4).map(Number))-Math.min(...m.slice(1,4).map(Number))>25);
 }
 function rectOverlap(a,b){
  const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
  return w>Math.min(2,(a.right-a.left)*.35,(b.right-b.left)*.35)&&h>Math.min(2,(a.bottom-a.top)*.35,(b.bottom-b.top)*.35);
 }
 const NATIVE_LAYER=".axHighlightLayer.axPageHighlights";
 // Sample the central band of selectable text rather than the thin edges
 // where consecutive native highlight paths can legitimately intersect.
 function coreOverlap(a,b){
  const w=Math.min(a.right,b.right)-Math.max(a.left,b.left);
  const mid=(a.top+a.bottom)/2;
  return w>Math.min(2,(a.right-a.left)*.35,(b.right-b.left)*.35)&&mid>b.top&&mid<b.bottom;
 }
 function fillOverlaps(el,line,win){
  if(typeof el.isPointInFill!=="function"||typeof el.getScreenCTM!=="function")return false;
  try{
   const matrix=el.getScreenCTM();if(!matrix)return false;
   const inverse=matrix.inverse(),r=el.getBoundingClientRect();
   const y=(line.top+line.bottom)/2;
   if(y<=r.top||y>=r.bottom)return false;
   const inset=Math.min(2,(line.right-line.left)*.2);
   const left=Math.max(line.left+inset,r.left),right=Math.min(line.right-inset,r.right);
   if(right-left<=0)return false;
   const count=Math.max(1,Math.min(160,Math.ceil((right-left)/4)));
   for(let i=0;i<count;i++){
    const x=left+(right-left)*(i+.5)/count;
    if(el.isPointInFill(new win.DOMPoint(x,y).matrixTransform(inverse)))return true;
   }
  }catch{}
  return false;
 }
 function markRects(doc,layer,lines){
  const page=layer.closest(PAGE);if(!page)return [];
  const pageRect=page.getBoundingClientRect(),out=[],win=doc.defaultView;
  // The actual alphaXiv annotation layer is authoritative when present.
  // Its multi-line paths are often L-shaped, so their bounding boxes are
  // not a reliable representation of which text has been highlighted.
  const nativeLayers=[...page.querySelectorAll(NATIVE_LAYER)].filter(el=>el.namespaceURI==="http://www.w3.org/2000/svg"&&["svg","g"].includes(el.localName));
  if(nativeLayers.length){
   for(const root of nativeLayers){
    const rs=win.getComputedStyle(root);
    if(rs.display==="none"||rs.visibility==="hidden"||Number(rs.opacity||1)===0)continue;
    for(const el of root.children){
     if(el.localName!=="path")continue;
     const style=win.getComputedStyle(el);
     if(style.display==="none"||style.visibility==="hidden"||Number(style.opacity||1)===0||Number(style.fillOpacity||1)===0||!coloredValue(style.fill))continue;
     if(lines.some(l=>fillOverlaps(el,l,win)))out.push(el.getBoundingClientRect());
    }
   }
   return out;
  }
  // Conservative fallback for other reader versions: inspect only visible,
  // line-sized marks and never treat a whole highlight container as a mark.
  const maxHeight=Math.max(24,...lines.map(l=>l.bottom-l.top));
  const candidates=new Set([...page.querySelectorAll(HIGHLIGHT_SELECTOR),...page.querySelectorAll(COLOR_SELECTOR)]);
  for(const el of candidates){
   if(el===layer||!el.isConnected||el.closest(".linkAnnotation,[role=link],[data-annotation-type='link'],[data-type='link'],[role=toolbar],[role=dialog],#iperpaper-browser-preview"))continue;
   if(el.matches("svg,g,text,tspan,canvas,img,input,textarea,.axHighlightLayer,.axPageHighlights"))continue;
   const label=[el.getAttribute("class"),el.getAttribute("data-testid"),el.getAttribute("data-type"),el.getAttribute("data-annotation-type"),el.getAttribute("aria-label")].filter(Boolean).join(" ");
   if(/\b(?:link|bookmark|citation|toolbar|menu)\b/i.test(label)&&!/highlight/i.test(label))continue;
   const own=el.hasAttribute("data-highlight-id")||el.hasAttribute("data-highlight")||el.localName==="mark"||/highlight/i.test(label);
   const style=win.getComputedStyle(el);
   if(style.display==="none"||style.visibility==="hidden"||Number(style.opacity||1)===0)continue;
   const colored=coloredValue(style.backgroundColor)||(el.namespaceURI==="http://www.w3.org/2000/svg"&&coloredValue(style.fill)&&Number(style.fillOpacity||1)>0);
   if(!own&&!colored)continue;
   if(!own&&el.closest(".textLayer")&&!el.matches("span,mark"))continue;
   if(el.namespaceURI==="http://www.w3.org/2000/svg"&&typeof el.isPointInFill==="function"){
    if(lines.some(l=>fillOverlaps(el,l,win)))out.push(el.getBoundingClientRect());
    continue;
   }
   if(el.children?.length&&!colored)continue;
   for(const r of el.getClientRects()){
    const w=r.right-r.left,h=r.bottom-r.top;
    if(w<2||h<2||w>pageRect.width+2||h>maxHeight*2.2)continue;
    if(lines.some(l=>coreOverlap(l,r)))out.push(r);
   }
  }
  return out;
 }
 function nativeHighlightAt(doc,layer,x,y){
  return markRects(doc,layer,[{left:x-2,right:x+2,top:y-2,bottom:y+2}]).length>0;
 }
 function rangeOverlapsHighlight(doc,layer,range){
  const lines=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
  return lines.length>0&&markRects(doc,layer,lines).length>0;
 }
 // The live Firefox test confirmed that this SVG is above the PDF text:
 // opaque pastel yellow is safe only with multiply on the WHOLE layer.
 // Keep other colors/paint configurations native, rather than altering them.
 const PAINT_LAYER=NATIVE_LAYER;
 const PAINT_MARKER="data-iperpaper-uniform-paint",PATH_MARKER="data-iperpaper-gold-path";
 function pathPaint(style){
  // Ignore paths that do not paint anything (e.g. transient/hidden marks).
  if(style.display==="none"||style.visibility==="hidden"||Number(style.opacity)===0||Number(style.fillOpacity)===0||style.fill==="none")return {hidden:true};
  if(style.mixBlendMode!=="normal"||style.stroke&&style.stroke!=="none"&&Number(style.strokeOpacity)!==0)return null;
  const m=String(style.fill).match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/);
  if(!m)return null;
  const rgb=m.slice(1,4).map(Number),alpha=Number(m[4]??1)*Number(style.fillOpacity)*Number(style.opacity);
  if(rgb.some(x=>x<0||x>255)||!Number.isFinite(alpha)||alpha<=0||alpha>1||!coloredValue(style.fill))return null;
  return {key:rgb.join("-")+"-"+alpha,rgb,alpha};
 }
 function uniformPaint(styles,layerStyle){
  if(!styles.length||Number(layerStyle.opacity)!==1||!["normal","multiply"].includes(layerStyle.mixBlendMode))return null;
  let paint=null;
  for(const style of styles){
   const current=pathPaint(style);
   if(!current)return null;
   if(current.hidden)continue;
   if(paint&&paint.key!==current.key)return null;
   paint=current;
  }
  return paint;
 }
 function useGoldPaint(styles,layerStyle){
  return uniformPaint(styles,layerStyle)?.key==="255-215-0-0.25";
 }
 // Mark only known gold paths, not arbitrary SVG children or other colors.
 // On a mixed layer the other paths retain their original fills and alpha;
 // the shared layer uses multiply, as in the verified Firefox experiment.
 function goldPathIndices(styles,layerStyle){
  if(Number(layerStyle.opacity)!==1||!["normal","multiply"].includes(layerStyle.mixBlendMode))return [];
  const paints=styles.map(pathPaint);
  if(paints.some(p=>!p))return [];
  return paints.flatMap((p,i)=>p.key==="255-215-0-0.25"?[i]:[]);
 }
 function installUniformHighlights(doc,enabled){
  const win=doc.defaultView;
  let frame=0;
  function refresh(){
   frame=0;
   // The packaged content stylesheet only matches marked layers. Remove
   // our marker before reading native computed values on every refresh.
   for(const root of doc.querySelectorAll(PAINT_LAYER+",["+PAINT_MARKER+"]")){
    root.removeAttribute(PAINT_MARKER);
    for(const path of root.querySelectorAll("["+PATH_MARKER+"]"))path.removeAttribute(PATH_MARKER);
    if(!enabled()||!root.matches(PAINT_LAYER)||root.namespaceURI!=="http://www.w3.org/2000/svg"||!["svg","g"].includes(root.localName))continue;
    const children=[...root.children].filter(el=>!["title","desc","defs"].includes(el.localName));
    if(!children.length||children.some(el=>el.localName!=="path"))continue;
    const indices=goldPathIndices(children.map(el=>win.getComputedStyle(el)),win.getComputedStyle(root));
    if(indices.length){
     root.setAttribute(PAINT_MARKER,"gold");
     for(const i of indices)children[i].setAttribute(PATH_MARKER,"gold");
    }
   }
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(refresh);}
  function relevant(node){
   return node?.nodeType===1&&(node.matches(PAINT_LAYER+",["+PAINT_MARKER+"]")||node.closest(PAINT_LAYER)||node.querySelector(PAINT_LAYER));
  }
  const observer=new win.MutationObserver(records=>{
   if(records.some(r=>r.type==="attributes"?relevant(r.target):
    !!r.target.closest?.(PAINT_LAYER)||[...r.addedNodes,...r.removedNodes].some(relevant)))schedule();
  });
  // Exclude our own marker from the filter to avoid self-triggered loops.
  observer.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["class","style","fill","fill-opacity","opacity","stroke","stroke-opacity","filter","mask","d","visibility","display"]});
  win.addEventListener("resize",schedule);win.addEventListener("popstate",schedule);
  schedule();return schedule;
 }
 function rangesOverlap(a,b){
  if(!a.startContainer.isConnected||!a.endContainer.isConnected)return false;
  try{
   const aStart=a.cloneRange(),aEnd=a.cloneRange(),bStart=b.cloneRange(),bEnd=b.cloneRange();
   aStart.collapse(true);aEnd.collapse(false);bStart.collapse(true);bEnd.collapse(false);
   return aStart.compareBoundaryPoints(0,bEnd)<0&&aEnd.compareBoundaryPoints(0,bStart)>0;
  }catch{return false;}
 }
 // A reservation protects only the in-flight save, not a saved annotation.
 // Release as soon as the native mark appears or a native deletion is
 // observed. A short timeout also releases a failed save.
 function watchPendingSave(win,page,covered,release){
  let done=false,observer=null,timer=null,poll=null;
  function finish(){
   if(done)return;done=true;
   observer?.disconnect();if(timer!==null)win.clearTimeout(timer);if(poll!==null)win.clearInterval(poll);
   release();
  }
  function check(removed=false){
   if(done)return;
   try{if(covered()||removed||!page.isConnected)finish();}catch{finish();}
  }
  function nativeRemoved(record){
   if(record.type!=="childList")return false;
   return [...record.removedNodes].some(n=>n.nodeType===1&&(
    n.matches?.(NATIVE_LAYER)||n.querySelector?.(NATIVE_LAYER)||
    n.localName==="path"&&record.target.closest?.(NATIVE_LAYER)));
  }
  observer=new win.MutationObserver(records=>check(records.some(nativeRemoved)));
  observer.observe(page,{subtree:true,childList:true,attributes:true,attributeFilter:["d","fill","style","class","display","visibility"]});
  timer=win.setTimeout(finish,2000);
  poll=win.setInterval(()=>check(),80);
  return {check,finish};
 }
 function reportRemoval(code){
  console.debug("IperPaperBrowser highlight:",code);
  document.documentElement.setAttribute("data-iperpaper-highlight-status",code);
 }
 function install(doc,enabled){
  const win=doc.defaultView;let pending=0,snapshot=null;
  const recentlySaved=new WeakMap();
  function recentOverlap(layer,range){
   const recent=recentlySaved.get(layer)||[];
   for(const r of [...recent]){
    if(r.route!==win.location.href)r.guard.finish();
    else r.guard.check();
   }
   return (recentlySaved.get(layer)||[]).some(r=>rangesOverlap(r.range,range));
  }
  function cancel(){pending++;snapshot=null;}
  win.addEventListener("pointerdown",e=>{
   if(!e.isTrusted)return;
   cancel();
   if(e.button!==2||e.shiftKey||!enabled())return;
   const layer=layerAt(doc,e.clientX,e.clientY);
   if(layer)snapshot={layer,range:selectedAt(doc,layer,e.clientX,e.clientY),x:e.clientX,y:e.clientY};
  },{capture:true,passive:true});
  win.addEventListener("keydown",cancel,{capture:true});
  win.addEventListener("contextmenu",e=>{
   if(e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||!enabled()||e.button!==2)return;
   if(e.target.closest?.("input,textarea,[contenteditable=true],#iperpaper-browser-preview"))return;
   const layer=layerAt(doc,e.clientX,e.clientY);
   if(!layer)return;
   // Determine the text range before checking for duplicate coverage.
   // A click on a thin overlap strip alone must not block adjacent text.
   if(e.target.closest?.(".annotationEditorLayer button,.annotationLayer a,.linkAnnotation"))return;
   const old=snapshot;snapshot=null;
   const saved=old?.layer===layer&&Math.hypot(old.x-e.clientX,old.y-e.clientY)<8?old.range:null;
   const range=saved||rangeAt(doc,layer,e.clientX,e.clientY);
   if(!range)return;
   // Check the whole selected sentence, including partially marked lines.
   if(rangeOverlapsHighlight(doc,layer,range)){
    if(nativeHighlightAt(doc,layer,e.clientX,e.clientY)){reportRemoval("existing-highlight-use-native-controls");return;}
    e.preventDefault();e.stopImmediatePropagation();reportRemoval("overlap-skip-save");return;
   }
   if(recentOverlap(layer,range)){
    e.preventDefault();e.stopImmediatePropagation();reportRemoval("recent-save-skip");return;
   }
   const selection=doc.getSelection();if(!selection)return;
   e.preventDefault();e.stopImmediatePropagation();
   selection.removeAllRanges();selection.addRange(range);
   const token=++pending,route=win.location.href;
   const sameSelection=()=>token===pending&&enabled()&&win.location.href===route&&layer.isConnected&&selection.rangeCount===1&&!selection.isCollapsed&&
    selection.getRangeAt(0).startContainer===range.startContainer&&selection.getRangeAt(0).startOffset===range.startOffset&&
    selection.getRangeAt(0).endContainer===range.endContainer&&selection.getRangeAt(0).endOffset===range.endOffset;
   win.setTimeout(async()=>{
    if(!sameSelection())return;
    const target=range.endContainer.parentElement||layer,box=range.getBoundingClientRect();
    target.dispatchEvent(new win.MouseEvent("mouseup",{bubbles:true,cancelable:true,button:0,buttons:0,clientX:Math.round(box.right),clientY:Math.round(box.bottom)}));
    try{
     const note=await waitForNoteSave(doc,range,sameSelection);
     if(!sameSelection()||!note.action)return;
     const composer=findNoteComposer(doc,range);
     if(!composer||!composer.root.contains(note.action)||!noteEmpty(composer.input)||modeOf(composer.note,composer.ask)!=="note")return;
     const recent=recentlySaved.get(layer)||[];
     const reservation={range:range.cloneRange(),route,guard:null};
     const page=layer.closest(PAGE);
     if(page){
      reservation.guard=watchPendingSave(win,page,()=>rangeOverlapsHighlight(doc,layer,reservation.range),()=>{
       recentlySaved.set(layer,(recentlySaved.get(layer)||[]).filter(r=>r!==reservation));
      });
      recent.push(reservation);recentlySaved.set(layer,recent);
     }
     pending++;note.action.click();
    }catch(error){console.debug("IperPaperBrowser: native note save unavailable",error);}
   },0);
  },{capture:true});
 }
 return {sentence,visualLines,lineRun,coreOverlap,fillOverlaps,uniformPaint,useGoldPaint,goldPathIndices,watchPendingSave,installUniformHighlights,rangeAt,selectedAt,isSaveNote,noteEmpty,modeOf,findNoteComposer,saveControl,nativeHighlightAt,rangeOverlapsHighlight,rectOverlap,rangesOverlap,coloredValue,install};
})();
if(typeof module!=="undefined")module.exports=IperPaperHighlight;
