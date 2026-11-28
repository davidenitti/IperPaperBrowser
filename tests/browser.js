"use strict";
const html='<article><figure class="ltx_figure" id="F4"><figcaption><span class="ltx_tag_figure">Figure 4:</span> Example</figcaption><img src="example.png" onerror="alert(1)"><script>alert(1)</script></figure>'+
'<figure class="ltx_table" id="T1"><figcaption>Table 1: Scores</figcaption><table><tr><td>42</td></tr></table></figure>'+
'<table class="ltx_equation" id="E1"><tr><td><math><mi>x</mi><mo>=</mo><mn>2</mn></math></td><td class="ltx_tag_equation">(1)</td></tr></table>'+
'<li class="ltx_bibitem" id="B22"><span class="ltx_tag_bibitem">[22]</span> Example citation</li>'+
'<a href="#F4">Figure 4</a><a href="#T1">Table 1</a><a href="#E1">1</a><a href="#B22">22</a></article>';
const base="https://arxiv.org/html/2304.08069v3/",idx=IperPaperPaper.parse(html,base);
for(const [key,id] of [["figure:4","F4"],["table:1","T1"],["equation:1","E1"]]){
 const node=idx.resolve(key);if(node?.id!==id)throw Error("Incorrect target: "+key);
 const f=IperPaperPaper.preview(node,base);
 if(f.querySelector("script,[onerror]"))throw Error("Unsafe node copied");
 if(key==="equation:1"&&!f.querySelector("math"))throw Error("MathML missing");
 if(key==="table:1"&&!f.querySelector("td"))throw Error("Table cell missing");
 if(key==="figure:4"&&!f.querySelector("img"))throw Error("Image missing");
 for(const img of f.querySelectorAll("img"))img.remove();
 document.getElementById("preview").append(f);
}
if(idx.resolve("citation:22")!==null)throw Error("Citation must be left to alphaXiv");
if(idx.resolve("equation:99")!==null)throw Error("Unexpected match");
document.getElementById("result").textContent="Four reference and safety checks passed.";

const svgHtml='<figure class="ltx_figure"><figcaption>Figure 2: plots</figcaption><svg viewBox="0 0 100 50" onload="alert(1)"><defs><linearGradient id="g"><stop offset="0" stop-color="red"/></linearGradient></defs><rect width="100" height="50" fill="url(#g)"/><script>alert(1)</script><foreignObject><iframe src="https://example.com"></iframe></foreignObject><use href="https://example.com/a.svg#x"/></svg></figure>';
const svgIndex=IperPaperPaper.parse(svgHtml,base),svgFragment=IperPaperPaper.preview(svgIndex.resolve("figure:2"),base);
if(!svgFragment.querySelector("svg rect"))throw Error("Inline SVG artwork missing");
if(svgFragment.querySelector("script,foreignObject,iframe,[onload],use[href]"))throw Error("Unsafe SVG copied");
if(!svgFragment.querySelector("rect").getAttribute("fill").startsWith("url(#ip-svg-"))throw Error("SVG local ID not rewritten");
document.getElementById("preview").append(svgFragment);
document.getElementById("result").textContent="Five reference and safety checks passed.";

const nested='<figure class="ltx_figure" id="F2"><figure class="ltx_figure"><figcaption>(a) Repeated subfigure label</figcaption></figure><figcaption><span class="ltx_tag_figure">Figure 2:</span> The main caption.</figcaption></figure>';
const nestedIndex=IperPaperPaper.parse(nested,base);
if(IperPaperPaper.mainCaption(nestedIndex.resolve("figure:2"),"figure:2")!=="Figure 2: The main caption.")throw Error("Incorrect main caption");
document.getElementById("result").textContent="Six reference and safety checks passed.";

(async()=>{
 const stage=document.createDocumentFragment(),image=document.createElement("img");
 image.src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='10'%3E%3Crect width='20' height='10' fill='red'/%3E%3C/svg%3E";
 stage.append(image);
 const ready=await IperPaperPaper.prepareArtwork(stage,2000);
 if(!ready.complete||!image.naturalWidth||!stage.querySelector("img"))throw Error("Artwork was not decoded");
 const broken=document.createDocumentFragment(),bad=document.createElement("img");
 bad.src="data:image/png;base64,invalid";broken.append(bad);
 const failed=await IperPaperPaper.prepareArtwork(broken,2000);
 if(failed.complete||broken.querySelector("img"))throw Error("Broken image remains in staged preview");
 document.getElementById("result").textContent+=" Artwork readiness checks passed.";
})().catch(e=>{document.getElementById("result").textContent="FAIL: "+e.message;throw e;});

const grouped='<table class="ltx_equationgroup" id="G"><tbody><tr id="E2"><td><math><mi>x</mi></math></td><td class="ltx_eqn_eqno"><span class="ltx_tag_equation">(2)</span></td></tr><tr id="E3"><td><math><mi>y</mi></math></td><td class="ltx_eqn_eqno"><span class="ltx_tag_equation">(3)</span></td></tr></tbody></table><a href="#G">2</a><a href="#G">3</a>';
const groupIndex=IperPaperPaper.parse(grouped,base);
for(const [number,symbol] of [[2,"x"],[3,"y"]]){
 const target=groupIndex.resolve("equation:"+number);
 if(target?.id!=="E"+number)throw Error("Grouped equation target "+number);
 const preview=IperPaperPaper.preview(target,base,"equation");
 if(preview.querySelector("math")?.textContent!==symbol||preview.textContent.includes("("+number+")")||preview.querySelectorAll("math").length!==1)throw Error("Grouped equation preview "+number);
}

const texHtml='<div class="ltx_equation" id="K"><span class="ltx_tag_equation">(10)</span><math alttext="\\frac{1}{Z(x)}"><mfrac><mn>1</mn><mi>Z</mi></mfrac></math></div>';
const texTarget=IperPaperPaper.parse(texHtml,base).resolve("equation:10");
const texPreview=IperPaperPaper.preview(texTarget,base,"equation",true);
if(!texPreview.querySelector(".katex-html"))throw Error("KaTeX not used for TeX metadata");
const unknownTex='<div class="ltx_equation"><span class="ltx_tag_equation">(11)</span><math alttext="\\iperpaperUnknownMacro{x}"><mi>x</mi></math></div>';
const fallbackTarget=IperPaperPaper.parse(unknownTex,base).resolve("equation:11");
const nativeFallback=IperPaperPaper.preview(fallbackTarget,base,"equation",true);
if(!nativeFallback.querySelector("math")||nativeFallback.querySelector(".katex-html"))throw Error("Unsupported TeX must retain MathML");
document.getElementById("result").textContent+=" KaTeX and MathML fallback checks passed.";

const tableHtml='<figure class="ltx_table"><figcaption>Table 6: Test caption</figcaption><table><tr><th colspan="2" class="ltx_align_center ltx_border_tb"><span class="ltx_font_bold">Dataset</span></th></tr><tr><td class="ltx_align_left ltx_border_b"><span class="ltx_font_italic">Method</span></td><td class="ltx_align_right" style="background-color:#e0e0e0;color:#004400;position:fixed;background-image:url(https://example.com/tracker)"><span class="ltx_font_bold">98.1</span></td></tr></table></figure>';
const styled=IperPaperPaper.preview(IperPaperPaper.parse(tableHtml,base).resolve("table:6"),base,"table");
const th=styled.querySelector("th"),cells=styled.querySelectorAll("td");
if(th.colSpan!==2||th.style.textAlign!=="center"||th.style.borderTopStyle!=="solid"||th.style.borderBottomStyle!=="solid")throw Error("Table structure or rules lost");
if(cells[0].style.textAlign!=="left"||cells[0].querySelector("span").style.fontStyle!=="italic")throw Error("Table alignment or italic lost");
if(cells[1].style.textAlign!=="right"||!cells[1].style.backgroundColor||!cells[1].style.color||cells[1].querySelector("span").style.fontWeight!=="bold")throw Error("Table emphasis or color lost");
if(cells[1].style.position||cells[1].style.backgroundImage)throw Error("Unsafe style copied");
document.getElementById("result").textContent+=" Table formatting checks passed.";

const neutralHtml='<figure class="ltx_table"><figcaption>Table 7: Formatting regression</figcaption><table><tr><th>Model name</th><th class="ltx_font_bold ltx_border_b">Explicit heading</th><td><span class="ltx_font_bold">99.0</span></td></tr><tr class="ltx_font_italic"><th>Row label</th><td>12</td></tr></table></figure>';
const neutral=IperPaperPaper.preview(IperPaperPaper.parse(neutralHtml,base).resolve("table:7"),base,"table");
const neutralTh=neutral.querySelectorAll("th");
if(neutralTh[0].style.fontWeight!=="inherit"||neutralTh[0].style.borderTopStyle!=="none"&&neutralTh[0].style.borderTopWidth!=="0px")throw Error("Unstyled header must not receive artificial bold or grid lines");
if(neutralTh[1].style.fontWeight!=="bold"||neutralTh[1].style.borderBottomStyle!=="solid")throw Error("Explicit header formatting lost");
if(neutralTh[2].style.fontStyle!=="inherit"||neutralTh[2].parentElement.style.fontStyle!=="italic")throw Error("Inherited row style lost");
if(neutral.querySelector("td span").style.fontWeight!=="bold")throw Error("Explicit best-value emphasis lost");
document.getElementById("result").textContent+=" Neutral table header checks passed.";

const classTable='<figure class="ltx_table"><div class="ltx_tabular"><div class="ltx_thead"><div class="ltx_tr"><span class="ltx_th">Model</span><span class="ltx_th">Block layout</span><span class="ltx_th">GFLOPs</span><span class="ltx_th">FID</span></div></div><div class="ltx_tbody">'+[["HiT-B/16","2/2/10/2/2","18.3","8.48"],["HiT-B/16","2/3/8/3/2","19.3","7.60"],["HiT-B/16","3/2/8/2/3","21.3","6.81"],["HiT-B/16","3/3/6/3/3","22.2","6.61"]].map((row,i)=>'<div class="ltx_tr'+(i===3?' ltx_font_bold':'')+'">'+row.map(v=>'<span class="ltx_td">'+v+'</span>').join('')+'</div>').join('')+'</div></div><figcaption>Table 5: Block allocation.</figcaption></figure>';
const classPreview=IperPaperPaper.preview(IperPaperPaper.parse(classTable,base).resolve("table:5"),base,"table");
const semantic=classPreview.querySelector("table");
if(!semantic||semantic.rows.length!==5||[...semantic.rows].some(row=>row.cells.length!==4))throw Error("Table 5 structure flattened");
document.getElementById("preview").append(classPreview);
if(getComputedStyle(semantic.rows[1]).display!=="table-row"||getComputedStyle(semantic.rows[1].cells[0]).display!=="table-cell")throw Error("Table display roles broken");
if(semantic.rows[2].getBoundingClientRect().top<=semantic.rows[1].getBoundingClientRect().top)throw Error("Table rows overlap");
document.getElementById("result").textContent+=" Table layout checks passed.";

const citeFixture='<div class="ltx_bibitem" id="bib.example"><span class="ltx_tag_bibitem">[25]</span><a href="https://arxiv.org/abs/2508.10104">arXiv</a></div><a href="#bib.example">25</a>';
const citeParsed=IperPaperPaper.parse(citeFixture,base);
if(citeParsed.citation(["num:25"])!=="https://www.alphaxiv.org/pdf/2508.10104")throw Error("Citation destination");
const lazyFixture='<figure class="ltx_figure"><img data-src="/html/2304.08069v3/x1.png"><figcaption>Figure 10: lazy artwork</figcaption></figure>';
const lazyParsed=IperPaperPaper.parse(lazyFixture,"https://arxiv.org/html/2304.08069/");
const lazyPreview=IperPaperPaper.preview(lazyParsed.resolve("figure:10"),"https://arxiv.org/html/2304.08069/","figure");
if(!lazyPreview.querySelector("img")?.src.endsWith("/2304.08069v3/x1.png"))throw Error("Versioned lazy asset");
document.getElementById("result").textContent+=" Citation and image source checks passed.";

const externalCitation='<div class="ltx_bibitem" id="bib.cartesia"><span class="ltx_tag_bibitem">[4]</span> Cartesia Research. https://<wbr>www.cartesia.ai/blog/from-tokens-to-bytes-part-1.</div><a href="#bib.cartesia">4</a>';
const externalParsed=IperPaperPaper.parse(externalCitation,"https://arxiv.org/html/2611.22962/");
if(externalParsed.citation(["num:4"])!=="https://www.cartesia.ai/blog/from-tokens-to-bytes-part-1")throw Error("External bibliography URL not resolved");

// Generic non-paper reference card: no role, no paper thumbnail, no anchor.
const externalTest=document.createElement("div");
externalTest.style.cssText="position:fixed;left:20px;top:20px;width:300px;height:120px;background:white";
externalTest.innerHTML='<div>Reference</div><svg width="20" height="20"></svg><div>[4] Cartesia Research. From tokens to bytes: Scaling hierarchical networks. Cartesia Blog, 2026. https://<wbr>www.cartesia.ai/blog/from-tokens-to-bytes-part-1.</div><button>Jump to page 13</button><button>Open link</button>';
const testLink=document.createElement("span");testLink.textContent="4";testLink.style.cssText="position:fixed;left:25px;top:5px";
document.body.append(externalTest,testLink);
const currentReader="https://www.alphaxiv.org/pdf/2611.22962";
const expectedExternal="https://www.cartesia.ai/blog/from-tokens-to-bytes-part-1";
if(IperPaperExternalCitation.find(document,testLink,"4",currentReader)!==expectedExternal)throw Error("Generic Reference card not resolved");
if(IperPaperExternalCitation.find(document,testLink,"20",currentReader)!==null)throw Error("Wrong citation number matched");
externalTest.remove();testLink.remove();

const hitFigure='<div>arXiv:2611.22962v1 [cs.CV] 17 Nov 2026</div><figure class="ltx_figure"><a href="hit-visual-groups.png"><img src="hit-visual-groups.png"></a><figcaption>Figure 4: Learned visual organization of HiT.</figcaption></figure>';
const hitIndex=IperPaperPaper.parse(hitFigure,"https://arxiv.org/html/2611.22962/");
const hitPreview=IperPaperPaper.preview(hitIndex.resolve("figure:4"),hitIndex.url,"figure");
if(hitPreview.querySelector("img")?.src!=="https://arxiv.org/html/2611.22962v1/hit-visual-groups.png")throw Error("HiT figure 4 revision resolution regression");

const thmSource='<section class="ltx_section"><h3>4.2 Expressive Separation</h3><div class="ltx_theorem ltx_theorem_theorem" id="Thm2"><h6 class="ltx_title ltx_title_theorem">Theorem 4.2 (Strict expressive hierarchy).</h6><div class="ltx_para"><p>Consider <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>d</mi><mo>≥</mo><mn>2</mn></math>.</p><ul><li>First claim.</li><li>Second claim.</li></ul></div></div><div class="ltx_theorem ltx_theorem_lemma"><h6 class="ltx_title_theorem">Lemma 4.2.</h6><p>Different statement.</p></div><div class="ltx_proof"><h6>Proof of Theorem 4.2</h6><p>Proof only.</p></div><a href="#Thm2">4.2</a></section>';
const thmIndex=IperPaperPaper.parse(thmSource,"https://arxiv.org/html/2605.26647v1/");
const thmTarget=thmIndex.resolve("theorem:4.2");
if(!thmTarget||thmTarget.id!=="Thm2"||!thmIndex.resolve("lemma:4.2"))throw Error("Theorem resolution failed");
const thmPreview=IperPaperPaper.preview(thmTarget,thmIndex.url,"theorem");
if(!thmPreview.querySelector("math")||thmPreview.querySelectorAll("li").length!==2||thmPreview.textContent.includes("Proof only."))throw Error("Theorem preview lost content or included proof");

const factSource='<section><div class="ltx_theorem ltx_theorem_fact" id="fact-one"><h6 class="ltx_title ltx_title_theorem">Fact 1.1 (Prior result).</h6><div class="ltx_para"><p>Example statement with <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>n</mi></math> variables.</p></div></div><p>Based on <a href="#fact-one">Fact 1.1</a>.</p><div class="ltx_theorem ltx_theorem_lemma"><h6 class="ltx_title_theorem">Lemma 2.1.</h6><p>Other statement.</p></div></section>';
const factIndex=IperPaperPaper.parse(factSource,"https://arxiv.org/html/2611.11832v1/");
const factTarget=factIndex.resolve("lemma:1.1");
if(!factTarget||factTarget.id!=="fact-one"||factIndex.statementLabel(factTarget)!=="fact:1.1"||factIndex.resolve("fact:1.1")!==factTarget)throw Error("Fact alias resolution failed");
const factPreview=IperPaperPaper.preview(factTarget,factIndex.url,"lemma");
if(!factPreview.querySelector("math")||!factPreview.textContent.includes("Example statement"))throw Error("Fact preview failed");
const factConflict=IperPaperPaper.parse(factSource+'<div class="ltx_theorem ltx_theorem_theorem"><h6 class="ltx_title_theorem">Theorem 1.1.</h6><p>Competing statement.</p></div>',"https://arxiv.org/html/2611.11832v1/");
if(factConflict.resolve("lemma:1.1"))throw Error("Ambiguous Fact alias accepted");
const factDuplicate=IperPaperPaper.parse(factSource+'<div class="ltx_theorem ltx_theorem_fact"><h6 class="ltx_title_theorem">Fact 1.1.</h6><p>Duplicate statement.</p></div>',"https://arxiv.org/html/2611.11832v1/");
if(factDuplicate.resolve("lemma:1.1"))throw Error("Duplicate Fact alias accepted");
