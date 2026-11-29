"use strict";
const IperPaperCore=(function createCore(){
 const norm=s=>String(s??"").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();
 const id=/^(?:\d{4}\.\d{4,5}|[a-z][a-z.-]*\/\d{7})(?:v[1-9]\d*)?$/i;
 const base=s=>s.replace(/v\d+$/i,""), versioned=s=>/v[1-9]\d*$/i.test(s);
 const kinds={figure:"figure",fig:"figure",table:"table",tab:"table",equation:"equation",eq:"equation",theorem:"theorem",thm:"theorem",lemma:"lemma",lem:"lemma",proposition:"proposition",prop:"proposition",corollary:"corollary",cor:"corollary",definition:"definition",def:"definition",fact:"fact",remark:"remark",rem:"remark"};
 const key=(k,n)=>k+":"+String(n).toLowerCase();
 const number="[A-Z]?\\d+(?:\\.\\d+)*(?:[a-z])?";
 function typed(s){
  const m=norm(s).match(new RegExp("^(Figure|Fig\\.?|Table|Tab\\.?|Equation|Eq\\.?|Theorem|Thm\\.?|Lemma|Lem\\.?|Proposition|Prop\\.?|Corollary|Cor\\.?|Definition|Def\\.?|Fact|Remark|Rem\\.?)\\s*\\(?("+number+")\\)?(?=$|[\\s:.,])","i"));
  return m?key(kinds[m[1].toLowerCase().replace(".","")],m[2]):null;
 }
 function label(s){
  const t=norm(s),k=typed(t);if(k)return k.split(":")[1];
  const m=t.match(new RegExp("^\\[?\\(?("+number+")\\)?\\]?[.:]?$","i"));return m?m[1].toLowerCase():null;
 }
 function ref(s,href="",context=""){
  const t=norm(s);let dest=href;
  try{dest=decodeURIComponent(href);}catch{}
  const h=dest.replace(/^.*#/,"").match(/^(figure|fig|table|tab|equation|eq|theorem|thm|lemma|lem|proposition|prop|corollary|cor|definition|def|fact|remark|rem|cite|citation|bib)[.:-](.+)$/i);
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
   const match=c.match(new RegExp("\\b(Figure|Fig\\.?|Table|Tab\\.?|Equation|Eq\\.?|Theorem|Thm\\.?|Lemma|Lem\\.?|Proposition|Prop\\.?|Corollary|Cor\\.?|Definition|Def\\.?|Fact|Remark|Rem\\.?)\\s*\\(?"+esc+"\\)?(?=$|[^\\w.]|\\.(?!\\d))","i"));
   const bracket=new RegExp("\\[[^\\]]*\\b"+esc+"\\b[^\\]]*\\]").test(c);
   if(match&&!bracket)return key(kinds[match[1].toLowerCase().replace(".","")],n);
  }
  // Only infer a type from named PDF destinations, not arbitrary page coordinates.
  if(!t&&h&&/^[A-Z]?\d+[a-z]?$/i.test(h[2]))return key(kind,h[2]);
  return null;
 }
 // Prefer explicitly typed labels from the PDF link itself. The viewer can
 // expose these in accessibility attributes or native tooltip metadata even
 // when the selectable text layer has clipped glyphs or unusual spacing.
 function resolveLink(text,href,context,labels=[],allowLabelOnly=false){
  let dest=String(href??"");
  try{dest=decodeURIComponent(dest);}catch{}
  const fragment=dest.replace(/^.*#/,"");
  if(/^(?:cite|citation|bib|section|subsection|chapter|appendix)[.:-]/i.test(fragment))return null;
  if(/^\s*\[\d+(?:\s*[,–-]\s*\d+)*\]\s*$/.test(norm(text)))return null;
  const fromMetadata=new Set();
  for(const raw of labels){
   const t=norm(raw);
   // Explicit type and label only: do not infer a citation's number or year.
   const k=typed(t);
   if(k&&!/[,–—]\s*\d/.test(t))fromMetadata.add(k);
  }
  if(fromMetadata.size>1)return null;
  const metadata=[...fromMetadata][0]||null;
  if(!href){
   if(!allowLabelOnly)return null;
   const candidates=new Set([ref(text,"",context),...labels.map(x=>ref(x,"",context))].filter(k=>k&&/^(theorem|lemma|proposition|corollary|definition|fact|remark):/.test(k)));
   if(candidates.size>1||metadata&&candidates.size===1&&!candidates.has(metadata))return null;
   return metadata||[...candidates][0]||null;
  }
  let primary=ref(text,href,context);
  if(!primary){
   const numbers=new Set(labels.map(x=>norm(x)).filter(x=>/^\(?[A-Z]?\d+(?:\.\d+)*[a-z]?\)?$/i.test(x)).map(label));
   if(numbers.size===1){
    const n=[...numbers][0],visible=label(text);
    if(!visible||visible===n)primary=ref(n,href,context);
   }
  }
  // A named destination with a conflicting type must not be overridden.
  const type=fragment.match(/^(figure|fig|table|tab|equation|eq|theorem|thm|lemma|lem|proposition|prop|corollary|cor|definition|def|fact|remark|rem)[.:-]/i);
  if(metadata&&type&&!metadata.startsWith(kinds[type[1].toLowerCase()]+":"))return null;
  if(primary&&metadata&&primary!==metadata)return null;
  return primary||metadata;
 }
 // A PDF's automatic reference label can disagree with the actual theorem
 // environment. Only accept the known Lemma/Fact mismatch when no other
 // statement shares the number and an actual HTML link confirms the Fact.
 function statementAlias(request,keys,confirmed){
  if(!/^lemma:[a-z]?\d+(?:\.\d+)+[a-z]?$/i.test(request))return null;
  const n=request.split(":")[1],matches=[...new Set(keys)].filter(k=>/^(theorem|lemma|proposition|corollary|definition|fact|remark):/.test(k)&&k.split(":")[1]===n);
  const candidate="fact:"+n;
  return matches.length===1&&matches[0]===candidate&&confirmed.includes(candidate)?candidate:null;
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
 // arXiv can serve the HTML at an unversioned URL while placing artwork
 // under the actual revision directory. Derive it from trusted same-paper
 // HTML metadata and the printed arXiv version header, not a guessed v1.
 function htmlAssetBase(source,metadata=[],header=""){
  try{
   const u=new URL(source);
   if(u.origin!=="https://arxiv.org"||!u.pathname.startsWith("/html/"))return source;
   const sourceId=u.pathname.slice(6).replace(/\/$/,"");
   if(!id.test(sourceId))return source;
   const revisions=new Set();
   function add(raw){
    let candidate=norm(raw).replace(/^arxiv:\s*/i,"");
    if(/^https?:\/\//i.test(candidate)){
     const v=new URL(candidate);
     if(v.origin!==u.origin)return;
     candidate=v.pathname.replace(/^\/(?:html|abs|pdf)\//,"").replace(/\.pdf$/i,"").replace(/\/$/,"");
    }
    if(id.test(candidate)&&versioned(candidate)&&base(candidate)===base(sourceId))revisions.add(candidate);
   }
   for(const v of metadata){try{add(v);}catch{}}
   for(const m of String(header).slice(0,12000).matchAll(/\barXiv\s*:\s*((?:\d{4}\.\d{4,5}|[a-z][a-z.-]*\/\d{7})v[1-9]\d*)\s*\[[a-z.-]+(?:\.[a-z-]+)?\]/gi))add(m[1]);
   if(versioned(sourceId))return "https://arxiv.org/html/"+sourceId+"/";
   return "https://arxiv.org/html/"+(revisions.size===1?[...revisions][0]:sourceId)+"/";
  }catch{return source;}
 }
 function safeAsset(raw,source){
  if(typeof raw!=="string"||!raw.trim())return null;
  try{
   const u=new URL(raw,source),b=new URL(source);
   if(u.origin!=="https://arxiv.org"||b.origin!==u.origin||u.username||u.password||!/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(u.pathname))return null;
   const sourceId=b.pathname.replace(/^\/html\//,"").replace(/\/$/,"");
   const parts=u.pathname.match(/^\/html\/((?:\d{4}\.\d{4,5}|[a-z][a-z.-]*\/\d{7})(?:v[1-9]\d*)?)\/(.+)$/i);
   if(!id.test(sourceId)||!parts||base(parts[1])!==base(sourceId))return null;
   if(versioned(sourceId)&&versioned(parts[1])&&parts[1]!==sourceId)return null;
   if(/%(?:2f|5c|2e)/i.test(parts[2]))return null;
   if(versioned(sourceId)&&!versioned(parts[1]))u.pathname="/html/"+sourceId+"/"+parts[2];
   u.hash="";return u.href;
  }catch{return null;}
 }
 function citationLabel(raw){return norm(raw).toLowerCase().replace(/[()[\],.]/g,"").replace(/\s+/g," ").trim();}
 // A compact citation label such as Coo88 is not a paper title.
 function compactCitation(raw){
  const m=norm(raw).match(/^\[?([A-Za-z][A-Za-z0-9]{0,15}\d{2}[a-z]?)\]?$/);
  return m?m[1].toLowerCase():null;
 }
 // A PDF author-year citation may link names separately from its year.
 const surnamePattern="[\\p{L}][\\p{L}\\p{M}’'-]{0,60}";
 const authorNamesPattern="("+surnamePattern+")(?:\\s*(?:&|and)\\s*("+surnamePattern+")|\\s+(et\\s+al\\.?))?";
 function authorYearKey(raw){
  const m=norm(raw).match(new RegExp("^\\(?"+authorNamesPattern+"\\s*,?\\s*\\(?(\\d{4}[a-z]?)\\)?\\)?$","iu"));
  if(!m||!/^(?:18|19|20)\d{2}[a-z]?$/i.test(m[4]))return null;
  return "ay:"+m[1].toLowerCase()+(m[2]?"&"+m[2].toLowerCase():m[3]?"&*":"")+":"+m[4].toLowerCase();
 }
 function adjacentAuthorYear(raw,context){
  const t=norm(raw),c=norm(context);
  const direct=authorYearKey(t);if(direct)return direct;
  if(!new RegExp("^"+authorNamesPattern+"$","iu").test(t))return null;
  const escaped=t.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,ch=>"\\"+ch).replace(/\s+/g,"\\s*");
  const matches=new Set([...c.matchAll(new RegExp("(?<![\\p{L}\\p{M}])"+escaped+"\\s*,?\\s*\\(?(?:18|19|20)\\d{2}[a-z]?\\)?(?![\\p{L}\\d])","giu"))].map(m=>authorYearKey(m[0])).filter(Boolean));
  return matches.size===1?[...matches][0]:null;
 }
 function matchesAuthorYear(body,keys){
  const authors=[];let rest=body;
  const author=new RegExp("^("+surnamePattern+"),\\s*(?:\\p{Lu}\\.\\s*)+","u");
  for(let i=0;i<30;i++){
   const m=rest.match(author);if(!m)break;
   authors.push(m[1].toLowerCase());rest=rest.slice(m[0].length);
   const sep=rest.match(/^(?:,\s*(?:(?:and|&)\s+)?|(?:and|&)\s+)/i);
   if(!sep)break;
   rest=rest.slice(sep[0].length);
  }
  if(!authors.length||rest.length<8)return false;
  const year=body.match(/\b((?:18|19|20)\d{2}[a-z]?)[.)]?\s*(?:\d+(?:\s*[,–-]\s*\d+)*\.?\s*)?$/i)?.[1]?.toLowerCase();
  if(!year)return false;
  return keys.some(k=>{
   const m=k.match(/^ay:([^:&]+)(?:&([^:]+))?:(\d{4}[a-z]?)$/);
   if(!m||m[3]!==year||m[1]!==authors[0])return false;
   return m[2]==="*"?authors.length>=2:m[2]?authors.length===2&&authors[1]===m[2]:authors.length===1;
  });
 }
 function referenceEntry(raw,keys){
  const t=norm(raw).replace(/^Reference\s*/i,"");
  const m=t.match(/^\[([^\[\]]{1,40})\]\s*(.+)$/);
  if(!m){
   const body=t.replace(/\s*Jump to page\s+\d+(?:\s+.*)?$/i,"").trim();
   return body.length>=18&&body.length<=1100&&matchesAuthorYear(body,keys)?body:null;
  }
  const marker=m[1],compact=compactCitation(marker);
  const candidates=[/^\d+$/.test(marker)?"num:"+marker:null,compact?"label:"+compact:null,"id:"+marker.toLowerCase()].filter(Boolean);
  if(!candidates.some(k=>keys.includes(k)))return null;
  const body=m[2].replace(/\s*Jump to page\s+\d+(?:\s+.*)?$/i,"").trim();
  return body.length>=15&&body.length<=1100?"["+marker+"] "+body:null;
 }
 function scholarSearch(reference){
  const q=norm(reference);
  return q.length>=18&&q.length<=1200&&/[A-Za-z]{3}/.test(q)?"https://scholar.google.com/scholar?q="+encodeURIComponent(q):null;
 }
 function citationKeys(text,href="",context="",labels=[]){
  let dest=String(href);try{dest=decodeURIComponent(dest);}catch{}
  const fragment=dest.replace(/^.*#/,""),keys=[];
  const named=fragment.match(/^(?:cite|citation|bib|bibitem)[.:-](.+)$/i);
  if(/^(?:figure|fig|table|tab|equation|eq|theorem|thm|lemma|lem|proposition|prop|corollary|cor|definition|def|fact|remark|rem|section|subsection|chapter|appendix)[.:-]/i.test(fragment))return [];
  if(named)keys.push("id:"+norm(named[1]).toLowerCase());
  for(const raw of [norm(text),...labels.map(norm)]){
   const bracket=raw.match(/^\[(\d+)\]$/),bare=raw.match(/^\d+$/);
   if(bracket)keys.push("num:"+bracket[1]);
   else if(bare){
    const bracketContext=new RegExp("\\[[^\\]]*\\b"+raw+"\\b[^\\]]*\\]").test(norm(context));
    if((named||bracketContext)&&!ref(raw,href,context))keys.push("num:"+raw);
   }
   const ay=adjacentAuthorYear(raw,context);if(ay)keys.push(ay);
   const compact=compactCitation(raw);
   if(compact&&(named||/^\[.+\]$/.test(raw)||new RegExp("\\[[^\\]]*\\b"+compact+"\\b[^\\]]*\\]","i").test(norm(context))))keys.push("label:"+compact);
   if(/^[A-Za-z].*\b(?:19|20)\d{2}[a-z]?\)?$/i.test(raw)&&!/^(?:figure|fig|table|tab|equation|eq|theorem|thm|lemma|lem|proposition|prop|corollary|cor|definition|def|fact|remark|rem|section|sec|appendix)\b/i.test(raw))keys.push("label:"+citationLabel(raw));
  }
  return [...new Set(keys)];
 }
 function titleKey(raw){return norm(raw).normalize("NFKC").toLowerCase().replace(/[\p{P}\p{S}]+/gu," ").replace(/\s+/g," ").trim();}
 function chooseTitleMatch(title,entries){
  const wanted=titleKey(title);if(!wanted||wanted.length<12)return null;
  const matches=new Map();
  for(const entry of entries){
   if(titleKey(entry.title)!==wanted)continue;
   const dest=paperLink(entry.id);
   const p=dest&&paperId(dest);if(p)matches.set(base(p),"https://www.alphaxiv.org/pdf/"+base(p));
  }
  return matches.size===1?[...matches.values()][0]:null;
 }
 // alphaXiv also hosts publications without numeric arXiv identifiers.
 // Accept custom slugs only on alphaXiv paper routes, not arbitrary site paths.
 function alphaPaperTarget(raw,source="https://www.alphaxiv.org/"){
  try{
   const u=new URL(raw,source);
   if(u.protocol!=="https:"||u.username||u.password||u.port||!["alphaxiv.org","www.alphaxiv.org"].includes(u.hostname))return null;
   const candidate=u.pathname.match(/^\/(?:abs|pdf|overview)\/(.+?)\/?$/)?.[1]?.replace(/\.pdf$/i,"");
   return candidate&&(id.test(candidate)||/^\d{4}\.[a-z][a-z0-9-]{1,160}$/i.test(candidate))?candidate:null;
  }catch{return null;}
 }
 // Reader identity is broader than arXiv identity. Keep paperId() strict
 // for arXiv network requests, but allow native citation clicks on exclusive
 // alphaXiv publications. Do not treat other alphaXiv pages as PDF readers.
 function readerId(raw){
  try{
   const u=new URL(raw);
   return u.pathname.startsWith("/pdf/")?alphaPaperTarget(u.href):null;
  }catch{return null;}
 }
 function paperLink(raw,source="https://www.alphaxiv.org/"){
  if(typeof raw!=="string"||!raw.trim())return null;
  try{
   const u=new URL(raw,source);if(u.protocol!=="https:"||u.username||u.password)return null;
   const alpha=alphaPaperTarget(u.href);
   if(alpha)return "https://www.alphaxiv.org/pdf/"+alpha;
   if(["arxiv.org","www.arxiv.org","export.arxiv.org"].includes(u.hostname)){
    const m=u.pathname.match(/^\/(?:abs|pdf|html|overview)\/(.+?)\/?$/);
    const candidate=m?.[1]?.replace(/\.pdf$/i,"");
    if(candidate&&id.test(candidate))return "https://www.alphaxiv.org/pdf/"+candidate;
   }
   if(u.hostname==="doi.org"){
    const arxiv=u.pathname.match(/^\/10\.48550\/arxiv\.(.+)$/i);
    if(arxiv&&id.test(arxiv[1]))return "https://www.alphaxiv.org/pdf/"+arxiv[1];
    if(/^\/10\.\d{4,9}\/\S+$/i.test(u.pathname))return u.href;
   }
   if(u.hostname==="pdfs.assets.alphaxiv.org"){
    const candidate=u.pathname.slice(1).replace(/\.pdf$/i,"");
    if(id.test(candidate))return "https://www.alphaxiv.org/pdf/"+candidate;
   }
   if(["openaccess.thecvf.com","proceedings.mlr.press","proceedings.neurips.cc","papers.nips.cc","aclanthology.org","openreview.net"].includes(u.hostname)&&u.pathname!=="/")return u.href;
   return null;
  }catch{return null;}
 }
 // Explicit bibliography URLs may refer to blogs, documentation or other websites.
 function citationDestination(raw,current=""){
  if(typeof raw!=="string"||!/^https?:\/\//i.test(raw.trim()))return null;
  try{
   const input=new URL(raw.trim());
   if(input.username||input.password||!["http:","https:"].includes(input.protocol))return null;
   const known=paperLink(input.href);
   const currentPaper=readerId(current);
   if(known){
    const target=alphaPaperTarget(known);
    if(target&&currentPaper&&base(target)===base(currentPaper))return null;
    return known;
   }
   // Reader navigation, internal arXiv paths and malformed paper IDs are not external references.
   if(/(^|\.)(alphaxiv\.org|arxiv\.org)$/i.test(input.hostname))return null;
   if(!input.hostname.includes(".")||/^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(input.hostname)||input.hostname.endsWith(".local"))return null;
   return input.href;
  }catch{return null;}
 }
 // For an actual outbound href from the native card, validate using the
 // same allowlist as other citations but retain the original absolute URL.
 // Relative links are allowed only as root-relative alphaXiv paper routes.
 function nativeCitationDestination(raw,current){
  if(typeof raw!=="string"||!raw.trim())return null;
  try{
   const t=raw.trim();
   if(!/^https?:\/\//i.test(t)&&!/^\/(?!\/)/.test(t))return null;
   const u=new URL(t,current);
   if(u.username||u.password||u.port)return null;
   if(t.startsWith("/")&&!alphaPaperTarget(u.href))return null;
   const checked=citationDestination(u.href,current);
   return checked?u.href:null;
  }catch{return null;}
 }
 function citationUrls(text){
  // PDF/HTML citation text can break the URL immediately after the scheme.
  const source=String(text??"").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g,"").replace(/(https?:\/\/)\s+/gi,"$1");
  return [...new Set((source.match(/https?:\/\/[^\s<>"\u201c\u201d]+/gi)||[]).map(raw=>{
   let value=raw.replace(/[.,;:!?]+$/,"");
   while(value.endsWith(")")&&(value.match(/\)/g)||[]).length>(value.match(/\(/g)||[]).length)value=value.slice(0,-1);
   return value.replace(/[\]}]+$/,"");
  }))];
 }
 return {norm,id,base,versioned,key,typed,label,ref,resolveLink,statementAlias,paperId,assetVersion,htmlAssetBase,safeAsset,citationKeys,citationLabel,compactCitation,authorYearKey,adjacentAuthorYear,referenceEntry,scholarSearch,alphaPaperTarget,readerId,nativeCitationDestination,paperLink,titleKey,chooseTitleMatch,citationDestination,citationUrls};
})();
if(typeof module!=="undefined")module.exports=IperPaperCore;
