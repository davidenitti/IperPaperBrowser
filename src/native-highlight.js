"use strict";
// Native highlight integration. No annotation storage, overlays, API writes or auth access.
const IperPaperHighlight=(()=>{
 const PAGE=".page,[data-page-number]", LAYER=".textLayer";
 const abbreviations=/(?:\bet\s+al|\b(?:e\.g|i\.e|cf|vs|etc|figs?|eqs?|secs?|refs?|tab|dr|mr|mrs|prof|no|vol|pp|approx|resp|al|st))\.$/i;
 function sentence(text,offset){
  if(!text.trim()||offset<0||offset>=text.length)return null;
  const cuts=[0];
  const punctuation=/[.!?]+(?:["'’”)\]]+)?(?=\s|$)/g;
  for(const match of text.matchAll(punctuation)){
   const end=match.index+match[0].length;
   if(match[0][0]==="."&&(abbreviations.test(text.slice(Math.max(0,match.index-24),match.index+1))||/\b[A-Z]\.$/.test(text.slice(Math.max(0,match.index-2),match.index+1))))continue;
   cuts.push(end);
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
  // Keep the PDF DOM reading order, but stop at large vertical gaps, column
  // changes and separate same-line blocks. Never span two PDF pages.
  function gap(a,b){
   const h=Math.max(a.height,b.height,8),dy=b.top-a.top;
   if(Math.abs(dy)<=h*.72)return b.left<a.left-h*2||b.left-a.right>h*4;
   if(dy< -h*.72||dy>h*2.15)return true;
   if(b.left>a.right+h*2||b.right<a.left-h*2)return true;
   return false;
  }
  let first=hit,last=hit;
  while(first>0&&hit-first<400&&!gap(items[first-1].r,items[first].r))first--;
  while(last+1<items.length&&last-hit<400&&!gap(items[last].r,items[last+1].r))last++;
  let text="",offset=-1;const positions=[];
  for(let i=first;i<=last;i++){
   const item=items[i],prev=items[i-1];
   if(i>first){
    const h=Math.max(item.r.height,prev.r.height,8);
    if(Math.abs(item.r.top-prev.r.top)>h*.6||item.r.left-prev.r.right>h*.14){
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
  const row=items.filter(item=>Math.abs((item.r.top+item.r.bottom)/2-(items[hit].r.top+items[hit].r.bottom)/2)<Math.max(item.r.height,items[hit].r.height)*.7);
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
 function isHighlightName(label){
  const t=String(label||"").trim().replace(/\s*\((?:[⌘⌥⇧⌃]|ctrl|cmd|alt|shift|[a-z0-9+ -]){1,20}\)\s*$/i,"").replace(/[-_]+/g," ").trim();
  return /^(?:(?:add|create|save|apply|make)\s+(?:a\s+)?highlight|highlight(?:\s+(?:selected text|text|selection|in yellow|yellow|button|action))?|yellow highlight|highlight selected text|highlight text button|highlighter|highlight text selection|selection highlight|selection highlight button|highlight selection button)$/i.test(t);
 }
 function negativeLabel(label){
  return /(?:\b(?:remove|delete|unhighlight|undo|settings|color picker|colour picker|ask ai|ask|comment|copy|note|translate|explain|share|sign in)\b)/i.test(label.replace(/[-_]+/g," "));
 }
 function iconIsHighlighter(el){
  const icons=[...el.querySelectorAll("svg,[data-icon],[data-lucide],i")];
  for(const icon of icons){
   const names=["class","data-icon","data-lucide","aria-label","data-testid"].map(a=>icon.getAttribute(a)||"").join(" ");
   if(/(?:^|[\s:_-])highlighter(?:$|[\s:_-])/i.test(names))return true;
   // Lucide Highlighter's characteristic tip and barrel, independent of CSS classes.
   const paths=[...icon.querySelectorAll("path[d]")].map(p=>p.getAttribute("d").replace(/[\s,l]/gi,"").toLowerCase());
   if(paths.some(p=>p==="m911-66v3h9 3-3".replace(/\s/g,"")||p==="m911-66v3h93-3")&&paths.some(p=>p.startsWith("m2212-4.64.6")))return true;
   // Some icon systems reference an SVG symbol instead of inline paths.
   for(const use of icon.querySelectorAll("use")){
    if(/(?:^|[-_:#])highlighter$/i.test(use.getAttribute("href")||use.getAttribute("xlink:href")||""))return true;
   }
  }
  return false;
 }
 function visible(doc,el){
  if(!el||!el.isConnected||el.disabled||el.getAttribute("aria-disabled")==="true")return false;
  const r=el.getBoundingClientRect(),style=doc.defaultView.getComputedStyle(el);
  return !!(r.width&&r.height&&style.display!=="none"&&style.visibility!=="hidden"&&style.opacity!=="0");
 }
 function nearControls(doc,range){
  const rect=range.getBoundingClientRect(),parts=[...range.getClientRects()];
  const anchors=parts.length?[parts[0],parts.at(-1),rect]:[rect];
  const candidates=[];
  for(const el of doc.querySelectorAll("button,[role=button],[role=menuitem],[role=menuitemradio],[tabindex='0']")){
   if(el.closest(".textLayer,.annotationLayer,#iperpaper-browser-preview")||!visible(doc,el))continue;
   if(!el.matches("button,[role=button],[role=menuitem],[role=menuitemradio]")&&!el.querySelector("svg"))continue;
   const r=el.getBoundingClientRect();
   if(r.width>240||r.height>100||!anchors.some(a=>r.right>=a.left-160&&r.left<=a.right+160&&r.bottom>=a.top-160&&r.top<=a.bottom+160))continue;
   const labels=actionName(el);
   if(labels.some(negativeLabel))continue;
   // An action can be a nested SVG trigger; prefer the actual clickable ancestor.
   if(candidates.some(x=>x.el.contains(el)))continue;
   const rank=labels.some(isHighlightName)?3:iconIsHighlighter(el)?2:0;
   candidates.push({el,rank,labels});
  }
  return candidates;
 }
 function nativeAction(doc,range){
  const matches=nearControls(doc,range).filter(x=>x.rank>0);
  if(!matches.length)return null;
  const rank=Math.max(...matches.map(x=>x.rank));
  const top=matches.filter(x=>x.rank===rank);
  return top.length===1?top[0].el:null;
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
 async function waitForAction(doc,range,sameSelection,previous,signature=null,previousIcons=new Set()){
  const win=doc.defaultView,wait=ms=>new Promise(resolve=>win.setTimeout(resolve,ms));
  const deadline=win.performance.now()+2600,probed=new Set();
  while(sameSelection()&&win.performance.now()<deadline){
   const action=signature?learnedAction(doc,range,signature,previousIcons):nativeAction(doc,range);if(action)return action;
   // Probe only newly shown, small icon controls near the selected text.
   // Never guess a button based on its order or color.
   if(signature){await wait(60);continue;}
   const candidate=nearControls(doc,range).find(x=>!x.rank&&!previous.has(x.el)&&!probed.has(x.el)&&x.el.querySelector("svg")&&x.labels.every(t=>t.length<=30));
   if(!candidate){await wait(60);continue;}
   const el=candidate.el;probed.add(el);
   const before=tooltipLabels(doc,el);
   hover(el,true);
   let match=false;
   for(let i=0;i<9&&sameSelection()&&win.performance.now()<deadline;i++){
    await wait(60);
    const labels=actionName(el),tips=[...tooltipLabels(doc,el)].filter(([tip,t])=>before.get(tip)!==t).map(([,t])=>t);
    if([...labels,...tips].some(negativeLabel))break;
    if(labels.some(isHighlightName)||tips.some(isHighlightName)){match=true;break;}
   }
   hover(el,false);
   if(match&&sameSelection()&&visible(doc,el))return el;
  }
  return null;
 }
 // A learned icon stores only static SVG geometry, not selected paper text.
 function fingerprint(svg){
  if(!svg||svg.localName!=="svg")return null;
  const shapes=[...svg.querySelectorAll("path,rect,line,polyline,polygon,circle,ellipse,use")];
  if(!shapes.length||shapes.length>40)return null;
  const attrs=["d","x","y","x1","y1","x2","y2","cx","cy","r","rx","ry","width","height","points","transform","href","xlink:href"];
  const geometry=shapes.map(shape=>[shape.localName,...attrs.map(a=>(shape.getAttribute(a)||"").replace(/\s+/g," ").trim())]);
  const signature=JSON.stringify([svg.getAttribute("viewBox")||"",geometry]);
  return signature.length<=12000?signature:null;
 }
 function iconAt(el){
  if(!el)return null;
  const direct=el.closest("svg");
  if(direct)return direct;
  let p=el;
  for(let i=0;p&&i<3;i++,p=p.parentElement){
   const icons=p.querySelectorAll("svg");
   if(icons.length===1)return icons[0];
   if(icons.length>1)break;
  }
  return null;
 }
 function iconControl(svg){
  const semantic=svg.closest("button,[role=button],[role=menuitem],[role=menuitemradio],[tabindex='0']");
  if(semantic&&semantic.querySelectorAll("svg").length===1)return semantic;
  // Custom React div controls can be clicked via the icon's bubbling event.
  return svg;
 }
 function nearSelection(doc,el,range){
  if(!visible(doc,el)||el.closest(".textLayer,#iperpaper-browser-preview"))return false;
  const r=el.getBoundingClientRect();
  if(r.width>240||r.height>100)return false;
  const parts=[...range.getClientRects()],bounds=range.getBoundingClientRect();
  return [...parts,bounds].some(a=>r.right>=a.left-160&&r.left<=a.right+160&&r.bottom>=a.top-160&&r.top<=a.bottom+160);
 }
 function learnedAction(doc,range,signature,previous=new Set()){
  if(!signature)return null;
  const matches=new Set();
  for(const svg of doc.querySelectorAll("svg")){
   if(previous.has(svg)||!nearSelection(doc,svg,range)||fingerprint(svg)!==signature)continue;
   const control=iconControl(svg);
   if(actionName(control).some(negativeLabel))continue;
   matches.add(control);
  }
  return matches.size===1?[...matches][0]:null;
 }
 function activateNative(el,sameSelection){
  if(!el?.isConnected||!sameSelection())return false;
  const win=el.ownerDocument.defaultView,r=el.getBoundingClientRect();
  const options={bubbles:true,cancelable:true,composed:true,button:0,clientX:r.left+r.width/2,clientY:r.top+r.height/2,pointerType:"mouse",pointerId:1,isPrimary:true};
  // Respect native handlers that implement the action on pointerdown/mousedown.
  // Stop immediately if any handler consumes the selection or removes the control.
  for(const type of ["pointerdown","mousedown","pointerup","mouseup","click"]){
   if(!el.isConnected||!sameSelection())return true;
   const Ctor=type.startsWith("pointer")?win.PointerEvent:win.MouseEvent;
   if(Ctor)el.dispatchEvent(new Ctor(type,{...options,buttons:type.endsWith("down")?1:0,detail:1}));
  }
  return true;
 }
 // alphaXiv saves a colored selection as an empty note. Its composer is
 // distinct from a generic Highlight button; never submit typed note/AI text.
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
 const HIGHLIGHT_SELECTOR='[data-highlight-id],[data-highlight],[data-annotation-type="highlight" i],[data-type="highlight" i],[data-testid*="highlight" i],.highlightAnnotation,.highlightEditor,.highlight-layer .highlight,.highlightLayer .highlight,[class*="highlight" i][data-annotation-id],[class*="highlight" i][data-note-id],[data-note-id],[data-annotation-id]';
 function coloredMark(el){
  const style=el.ownerDocument.defaultView.getComputedStyle(el);
  const c=[style.backgroundColor,style.fill].filter(Boolean);
  return c.some(raw=>{
   const m=raw.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/);
   return m&&Number(m[4]??1)>0&&Math.max(...m.slice(1,4).map(Number))-Math.min(...m.slice(1,4).map(Number))>25;
  });
 }
 function eligibleMark(el){
  if(el.closest(".linkAnnotation,.textLayer,[data-annotation-type='link'],[data-type='link']")&&!el.hasAttribute("data-highlight-id"))return false;
  const labels=[el.getAttribute("class"),el.getAttribute("data-testid"),el.getAttribute("data-type"),el.getAttribute("data-annotation-type"),el.getAttribute("aria-label")].filter(Boolean).join(" ");
  if(/\b(?:link|bookmark|citation|toolbar|button|menu)\b/i.test(labels)&&!/\bhighlight\b/i.test(labels))return false;
  if(el.hasAttribute("data-highlight-id")||el.hasAttribute("data-highlight")||/highlight/i.test(labels))return true;
  return !!annotationIdentity(el)&&(coloredMark(el)||[...el.querySelectorAll("div,span,rect,path")].slice(0,30).some(coloredMark));
 }
 function reportRemoval(code){
  // Non-persistent and contains no paper text or annotation identifiers.
  console.info("IperPaperBrowser highlight toggle:",code);
  document.documentElement.setAttribute("data-iperpaper-highlight-status",code);
 }

 function annotationIdentity(el){
  for(const name of ["data-highlight-id","data-annotation-id","data-note-id"]){
   const value=el.getAttribute(name);
   if(value)return name+":"+value;
  }
  return null;
 }
 function nativeHighlightAt(doc,layer,x,y){
  const page=layer.closest(PAGE);if(!page)return null;
  const hits=new Set();
  for(const el of doc.elementsFromPoint(x,y)){
   if(el.closest("#iperpaper-browser-preview"))return null;
   const candidate=el.closest(HIGHLIGHT_SELECTOR);
   if(candidate&&page.contains(candidate)&&eligibleMark(candidate))hits.add(candidate);
  }
  // Some PDF annotation layers are not pointer-interactive.
  for(const el of page.querySelectorAll(HIGHLIGHT_SELECTOR)){
   if(!eligibleMark(el))continue;
   if(!visible(doc,el))continue;
   if([...el.getClientRects()].some(r=>r.width>0&&r.height>0&&contains(r,x,y,1)))hits.add(el);
  }
  let candidates=[...hits].filter(el=>![...hits].some(other=>other!==el&&el.contains(other)));
  if(candidates.length>1){
   const ids=new Set(candidates.map(annotationIdentity));
   if(ids.size===1&&![...ids].includes(null))candidates=candidates.slice(0,1);
  }
  return candidates.length===1?candidates[0]:null;
 }
 function isRemoveHighlight(label){
  return /^(?:(?:delete|remove)\s+(?:this\s+)?highlight|unhighlight)(?:\s*\([^)]*\))?$/i.test(String(label||"").replace(/[-_]+/g," ").trim());
 }
 function isDeleteNote(label){
  return /^(?:delete|remove)\s+(?:this\s+)?note(?:\s*\([^)]*\))?$/i.test(String(label||"").replace(/[-_]+/g," ").trim());
 }
 function emptyHighlightEvidence(target,root){
  // A note with user-authored text is never automatically deleted.
  const inputs=[...root.querySelectorAll("textarea,[contenteditable=true],[role=textbox]")];
  if(inputs.some(el=>!noteEmpty(el)))return false;
  const body=root.querySelector("[data-note-content],[data-note-text],[data-testid='note-content'],[data-testid='note-text']");
  if(body&&!noteEmpty(body))return false;
  const owner=target.closest("[data-note-content],[data-note-text],[data-has-note]")||target;
  if(owner.getAttribute("data-has-note")==="true")return false;
  for(const attr of ["data-note-content","data-note-text"]){
   if(owner.hasAttribute(attr))return !owner.getAttribute(attr).trim();
  }
  return owner.getAttribute("data-has-note")==="false"||!!body||inputs.length>0;
 }
 function deletionControls(doc,target,roots){
  const controls=new Map();
  for(const root of roots){
   for(const el of root.querySelectorAll(NOTE_CONTROLS)){
    if(!visible(doc,el))continue;
    const labels=actionName(el);
    if(labels.some(isRemoveHighlight)||labels.some(isDeleteNote)&&emptyHighlightEvidence(target,root))controls.set(el,root);
   }
  }
  return controls.size===1?[...controls.keys()][0]:null;
 }
 const PANEL_SELECTOR='[role=dialog],[role=menu],[role=toolbar],[role=tooltip],[data-radix-popper-content-wrapper],[data-state=open]';
 function localPanel(doc,root,bounds){
  if(!root||root===doc.body||root===doc.documentElement||!visible(doc,root))return false;
  const r=root.getBoundingClientRect();
  return r.width<=750&&r.height<=450&&r.right>=bounds.left-180&&r.left<=bounds.right+180&&r.bottom>=bounds.top-180&&r.top<=bounds.bottom+180;
 }
 function annotationPanels(doc,target,before,bounds){
  const roots=new Set(target.isConnected?[target]:[]);
  for(let el=target;el&&el!==doc.body;el=el.parentElement){
   for(const key of ["aria-controls","aria-describedby"])for(const id of (el.getAttribute(key)||"").split(/\s+/)){
    const root=id&&doc.getElementById(id);if(root&&visible(doc,root))roots.add(root);
   }
   if(el!==target&&el.matches(PAGE))break;
  }
  for(const root of doc.querySelectorAll(PANEL_SELECTOR)){
   if(before.has(root)||root.contains(target)||!localPanel(doc,root,bounds))continue;
   roots.add(root);
  }
  // alphaXiv can render its note editor in a plain portal without ARIA roles.
  // Search for explicitly named removal controls or a trash icon within a newly
  // visible, local editor. Do not select unrelated already-visible controls.
  for(const button of doc.querySelectorAll(NOTE_CONTROLS)){
   if(before.has(button)||!localPanel(doc,button,bounds))continue;
   const labels=actionName(button);
   const trash=!!button.querySelector('svg.lucide-trash,svg.lucide-trash-2,svg[data-lucide="trash"],svg[data-lucide="trash-2"]');
   if(!labels.some(isRemoveHighlight)&&!labels.some(isDeleteNote)&&!trash)continue;
   let p=button.parentElement;
   for(let i=0;p&&i<6;i++,p=p.parentElement){
    if(p.contains(target)||!localPanel(doc,p,bounds))break;
    if(p.querySelector("textarea,[contenteditable=true],[role=textbox],[data-note-content],[data-note-text]")||p.matches(PANEL_SELECTOR)||labels.some(isRemoveHighlight)){
     roots.add(p);break;
    }
   }
  }
  return [...roots];
 }
 function markStillVisible(doc,target,page,identity,x,y){
  if(!page?.isConnected)return null;
  // Do not mistake a replaced React element for a successfully deleted note.
  if(identity){
   const same=[...page.querySelectorAll(HIGHLIGHT_SELECTOR)].filter(el=>annotationIdentity(el)===identity&&eligibleMark(el)&&visible(doc,el));
   return same.length>0;
  }
  if(target.isConnected&&visible(doc,target)&&eligibleMark(target))return true;
  const layer=page.querySelector(LAYER);
  if(!layer)return null;
  return !!nativeHighlightAt(doc,layer,x,y);
 }
 async function verifyRemoval(doc,target,active,point){
  const win=doc.defaultView,wait=ms=>new Promise(resolve=>win.setTimeout(resolve,ms));
  const page=target.closest(PAGE),identity=annotationIdentity(target),r=target.getBoundingClientRect();
  const x=point?.x??(r.left+r.right)/2,y=point?.y??(r.top+r.bottom)/2;
  const deadline=win.performance.now()+3000;let missing=0;
  while(active()&&win.performance.now()<deadline){
   await wait(100);
   if(!active())return "interrupted";
   const still=markStillVisible(doc,target,page,identity,x,y);
   if(still===null)return "page-rerendered-unverified";
   if(!still){if(++missing>=3)return "removed-from-view";}
   else missing=0;
  }
  return active()?"delete-requested-highlight-still-visible":"interrupted";
 }
 async function removeNativeHighlight(doc,target,active,point){
  const win=doc.defaultView,wait=ms=>new Promise(resolve=>win.setTimeout(resolve,ms));
  const bounds=target.getBoundingClientRect();
  const before=new Set([...doc.querySelectorAll(PANEL_SELECTOR+","+NOTE_CONTROLS)].filter(el=>visible(doc,el)));
  const panels=()=>annotationPanels(doc,target,before,bounds);
  async function commit(action){
   if(!active()||!action?.isConnected)return false;
   // Snapshot identity/geometry before dispatch: the handler can remove the node
   // synchronously, so start verification while the target is still attached.
   const verifying=verifyRemoval(doc,target,active,point);
   reportRemoval("delete-action-invoked");
   action.click();
   const status=await verifying;
   reportRemoval(status);
   return status==="removed-from-view";
  }
  let action=deletionControls(doc,target,panels());
  if(action&&active())return commit(action);
  const opener=target.closest("button,[role=button]")||target;
  if(!active()||!opener.isConnected)return false;
  hover(opener,true);
  for(let i=0;i<5&&active();i++){
   await wait(60);action=deletionControls(doc,target,panels());
   if(action)return commit(action);
  }
  if(!active())return false;
  if(typeof opener.click==="function")opener.click();
  else opener.dispatchEvent(new win.MouseEvent("click",{bubbles:true,cancelable:true,button:0,clientX:point?.x,clientY:point?.y}));
  const deadline=win.performance.now()+2100,probed=new Set();
  while(active()&&win.performance.now()<deadline){
   const roots=panels();
   action=deletionControls(doc,target,roots);
   if(action)return commit(action);
   // Icon-only delete buttons may expose a tooltip only on hover. Only probe
   // controls in a newly opened annotation panel, and require an explicit label.
   for(const root of roots){
    for(const el of root.querySelectorAll(NOTE_CONTROLS)){
     if(!active()||probed.has(el)||before.has(el)||!visible(doc,el)||!el.querySelector("svg"))continue;
     probed.add(el);
     const tipsBefore=tooltipLabels(doc,el);hover(el,true);
     for(let i=0;i<8&&active()&&win.performance.now()<deadline;i++){
      await wait(60);
      const labels=[...actionName(el),...[...tooltipLabels(doc,el)].filter(([tip,t])=>tipsBefore.get(tip)!==t).map(([,t])=>t)];
      if(labels.some(isRemoveHighlight)||labels.some(isDeleteNote)&&emptyHighlightEvidence(target,root)){
       hover(el,false);
       if(visible(doc,el))return commit(el);
       break;
      }
     }
     hover(el,false);
    }
   }
   await wait(60);
  }
  if(active())reportRemoval("native-delete-control-not-verified");
  return false;
 }
 function install(doc,enabled,settings={}){
  const win=doc.defaultView;let pending=0,snapshot=null,learning=null,learnPressed=null;
  function cancel(){pending++;snapshot=null;learning=null;learnPressed=null;}
  win.addEventListener("pointerdown",e=>{
   if(!e.isTrusted)return;
   if(e.button===0&&learning&&settings.isLearning?.()&&win.location.href===learning.route&&win.performance.now()-learning.time<30000){
    const svg=iconAt(e.target),control=svg&&iconControl(svg);
    const signature=svg&&fingerprint(svg);
    if(signature&&nearSelection(doc,svg,learning.range)&&!learning.previousIcons.has(svg)&&!actionName(control).some(negativeLabel)){
     learnPressed={svg,control,signature};return;
    }
   }
   cancel();
   if(e.button!==2||e.shiftKey||!enabled())return;
   const layer=layerAt(doc,e.clientX,e.clientY);
   if(layer)snapshot={layer,range:selectedAt(doc,layer,e.clientX,e.clientY),x:e.clientX,y:e.clientY};
  },{capture:true,passive:true});
  win.addEventListener("click",e=>{
   if(!e.isTrusted||e.button!==0||!learnPressed||!learning||!settings.isLearning?.())return;
   const learned=learnPressed;
   if(e.composedPath().includes(learned.svg)||e.composedPath().includes(learned.control)){
    settings.learn?.(learned.signature);cancel();
    // Allow this real click to reach alphaXiv and create its native annotation.
   }
  },{capture:true});
  win.addEventListener("keydown",cancel,{capture:true});
  win.addEventListener("contextmenu",e=>{
   if(e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||!enabled()||e.button!==2)return;
   if(e.target.closest?.("input,textarea,[contenteditable=true],#iperpaper-browser-preview"))return;
   const layer=layerAt(doc,e.clientX,e.clientY);
   if(!layer)return;
   // Toggle native highlights before creating a new selection.
   const existing=nativeHighlightAt(doc,layer,e.clientX,e.clientY);
   if(existing){
    e.preventDefault();e.stopImmediatePropagation();
    const token=++pending,route=win.location.href;
    snapshot=null;learning=null;learnPressed=null;
    const active=()=>token===pending&&enabled()&&win.location.href===route;
    reportRemoval("existing-highlight-detected");
    removeNativeHighlight(doc,existing,active,{x:e.clientX,y:e.clientY}).catch(()=>reportRemoval("native-removal-error"));
    return;
   }
   reportRemoval("no-existing-highlight-detected");
   // Do not steal context menus from other interactive native annotations.
   if(e.target.closest?.(".annotationEditorLayer button,.annotationLayer a,.linkAnnotation"))return;
   const old=snapshot;snapshot=null;
   const saved=old?.layer===layer&&Math.hypot(old.x-e.clientX,old.y-e.clientY)<8?old.range:null;
   const range=saved||selectedAt(doc,layer,e.clientX,e.clientY)||rangeAt(doc,layer,e.clientX,e.clientY);
   if(!range)return;
   const selection=doc.getSelection();if(!selection)return;
   e.preventDefault();e.stopImmediatePropagation();
   const previous=new Set(nearControls(doc,range).map(x=>x.el));
   const previousIcons=new Set([...doc.querySelectorAll('svg')].filter(el=>visible(doc,el)));
   const learningMode=!!settings.isLearning?.();
   selection.removeAllRanges();selection.addRange(range);
   const token=++pending,route=win.location.href;
   if(learningMode)learning={route,range:range.cloneRange(),previousIcons,time:win.performance.now()};
   const sameSelection=()=>token===pending&&enabled()&&win.location.href===route&&layer.isConnected&&selection.rangeCount===1&&!selection.isCollapsed&&
    selection.getRangeAt(0).startContainer===range.startContainer&&selection.getRangeAt(0).startOffset===range.startOffset&&
    selection.getRangeAt(0).endContainer===range.endContainer&&selection.getRangeAt(0).endOffset===range.endOffset;
   // Selectionchange is dispatched by the browser. Some readers also update
   // their selection toolbar on left mouseup; notify that existing listener.
   win.setTimeout(()=>{
    if(!sameSelection())return;
    const target=range.endContainer.parentElement||layer;
    const box=range.getBoundingClientRect();
    target.dispatchEvent(new win.MouseEvent("mouseup",{bubbles:true,cancelable:true,button:0,buttons:0,clientX:Math.round(box.right),clientY:Math.round(box.bottom)}));
    (async()=>{
     // Prefer the actual native note composer, even if an old icon calibration exists.
     const note=await waitForNoteSave(doc,range,sameSelection);
     if(!sameSelection())return;
     if(note.action){
      const composer=findNoteComposer(doc,range);
      if(!composer||!composer.root.contains(note.action)||!noteEmpty(composer.input)||modeOf(composer.note,composer.ask)!=="note")return;
      // The native button's click handler saves the empty colored note.
      // Avoid synthetic mouseup on the PDF, which could reopen the composer.
      pending++;note.action.click();return;
     }
     if(note.handled||learningMode)return;
     const signature=settings.signature?.()||null;
     const action=await waitForAction(doc,range,sameSelection,previous,signature,previousIcons);
     if(!sameSelection())return;
     if(action){activateNative(action,sameSelection);pending++;return;}
     console.debug("IperPaperBrowser: native save control not identified; use the selection toolbar.");
    })().catch(()=>{});

   },0);
  },{capture:true});
 }
 return {sentence,rangeAt,selectedAt,isHighlightName,negativeLabel,iconIsHighlighter,nativeAction,fingerprint,learnedAction,activateNative,isSaveNote,noteEmpty,modeOf,findNoteComposer,saveControl,nativeHighlightAt,isRemoveHighlight,isDeleteNote,emptyHighlightEvidence,markStillVisible,removeNativeHighlight,install};
})();
if(typeof module!=="undefined")module.exports=IperPaperHighlight;
