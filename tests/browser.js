"use strict";
const html='<article><figure class="ltx_figure" id="F4"><figcaption><span class="ltx_tag_figure">Figure 4:</span> Example</figcaption><img src="example.png" onerror="alert(1)"><script>alert(1)</script></figure>'+
'<figure class="ltx_table" id="T1"><figcaption>Table 1: Scores</figcaption><table><tr><td>42</td></tr></table></figure>'+
'<table class="ltx_equation" id="E1"><tr><td><math><mi>x</mi><mo>=</mo><mn>2</mn></math></td><td class="ltx_tag_equation">(1)</td></tr></table>'+
'<li class="ltx_bibitem" id="B22"><span class="ltx_tag_bibitem">[22]</span> Example citation</li>'+
'<a href="#F4">Figure 4</a><a href="#T1">Table 1</a><a href="#E1">1</a><a href="#B22">22</a></article>';
const base="https://arxiv.org/html/2304.08069v3/",idx=IperPaperPaper.parse(html,base);
for(const [key,id] of [["figure:4","F4"],["table:1","T1"],["equation:1","E1"],["citation:22","B22"]]){
 const node=idx.resolve(key);if(node?.id!==id)throw Error("Incorrect target: "+key);
 const f=IperPaperPaper.preview(node,base);
 if(f.querySelector("script,[onerror]"))throw Error("Unsafe node copied");
 if(key==="equation:1"&&!f.querySelector("math"))throw Error("MathML missing");
 if(key==="table:1"&&!f.querySelector("td"))throw Error("Table cell missing");
 if(key==="figure:4"&&!f.querySelector("img"))throw Error("Image missing");
 for(const img of f.querySelectorAll("img"))img.remove();
 document.getElementById("preview").append(f);
}
if(idx.resolve("equation:99")!==null)throw Error("Unexpected match");
document.getElementById("result").textContent="Four reference and safety checks passed.";
