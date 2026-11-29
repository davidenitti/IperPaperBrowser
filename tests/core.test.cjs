const test=require("node:test");
const assert=require("node:assert/strict");
const C=require("../src/core.js");
const cases=[
  [
    "Figure 4",
    "#figure.4",
    "",
    "figure:4"
  ],
  [
    "Tab. 2",
    "",
    "",
    "table:2"
  ],
  [
    "(3)",
    "#equation.4.3",
    "",
    "equation:3"
  ],
  [
    "22",
    "#cite.somekey",
    "",
    null
  ],
  [
    "22",
    "#page=3",
    "[21, 22]",
    null
  ],
  [
    "4",
    "#page=3",
    "shown in Figure 4",
    "figure:4"
  ],
  [
    "4",
    "#page=3",
    "",
    null
  ],
  [
    "2, 3",
    "#cite.foo",
    "",
    null
  ],
  [
    "Figure 2",
    "#table.2",
    "",
    null
  ],
  [
    "[12]",
    "",
    "",
    null
  ],
  [
    "",
    "#figure.4",
    "",
    "figure:4"
  ],
  [
    "",
    "#cite.foo",
    "",
    null
  ]
];
cases.push(
 ["2024","#cite.Vo2024","(Vo et al., 2024)",null],
 ["Vo et al.","#cite.Vo2024","",null],
 ["2024","#page=49","Vo et al., 2024",null],
 ["[20]","#page=49","",null],
 ["20","#bib.20","Figure 20",null],
 ["Figure 2","#cite.example","",null],
 ["(2)","#equation.2","", "equation:2"],
 ["2","#figure.2","", "figure:2"]
);
for(const [t,h,c,e] of cases)test(JSON.stringify([t,h,c]),()=>assert.equal(C.ref(t,h,c),e));
test("alphaXiv route",()=>assert.equal(C.paperId("https://www.alphaxiv.org/pdf/2304.08069"),"2304.08069"));
test("reject unrelated domain",()=>assert.equal(C.paperId("https://example.com/pdf/2304.08069"),null));
test("version detection",()=>assert.equal(C.assetVersion("2304.08069",["https://pdfs.assets.alphaxiv.org/2304.08069v3.pdf"]),"2304.08069v3"));
test("ambiguous versions",()=>assert.equal(C.assetVersion("2304.08069",["https://pdfs.assets.alphaxiv.org/2304.08069v3.pdf","https://pdfs.assets.alphaxiv.org/2304.08069v2.pdf"]),"2304.08069"));
test("safe figure",()=>assert.equal(C.safeAsset("x1.png","https://arxiv.org/html/2304.08069v3/"),"https://arxiv.org/html/2304.08069v3/x1.png"));
test("reject outside asset",()=>assert.equal(C.safeAsset("https://example.com/x.png","https://arxiv.org/html/2304.08069v3/"),null));

const metadataCases=[
  [
    "missing glyphs",
    "#page=4",
    "",
    [
      "Fig. 3"
    ],
    false,
    "figure:3"
  ],
  [
    "3",
    "#page=4",
    "",
    [
      "Fig. 3"
    ],
    false,
    "figure:3"
  ],
  [
    "Fi​g. 3",
    "#page=4",
    "",
    [],
    false,
    "figure:3"
  ],
  [
    "",
    "#figure.3",
    "",
    [],
    false,
    "figure:3"
  ],
  [
    "",
    "",
    "",
    [
      "Fig. 3"
    ],
    true,
    "figure:3"
  ],
  [
    "",
    "",
    "",
    [
      "Fig. 3"
    ],
    false,
    null
  ],
  [
    "2024",
    "#cite.Vo2024",
    "",
    [
      "Fig. 3"
    ],
    false,
    null
  ],
  [
    "2024",
    "#page=49",
    "",
    [
      "Vo et al., 2024"
    ],
    false,
    null
  ],
  [
    "[20]",
    "#page=4",
    "",
    [
      "Fig. 3"
    ],
    false,
    null
  ],
  [
    "3",
    "#table.3",
    "",
    [
      "Fig. 3"
    ],
    false,
    null
  ],
  [
    "Figure 2",
    "#page=4",
    "",
    [
      "Fig. 3"
    ],
    false,
    null
  ],
  [
    "3",
    "#page=4",
    "",
    [
      "Fig. 3",
      "Table 3"
    ],
    false,
    null
  ],
  [
    "(2)",
    "#equation.2",
    "",
    [],
    false,
    "equation:2"
  ]
];
for(const [text,href,context,labels,allow,expected] of metadataCases)test('link metadata '+JSON.stringify([text,href,labels]),()=>assert.equal(C.resolveLink(text,href,context,labels,allow),expected));

const numericMetadataCases=[["","#equation.3","",["3"],false,"equation:3"],["?","#page=4","Equation 3",["3"],false,"equation:3"],["","#page=4","Equation 3",["3"],false,"equation:3"],["","#page=49","Vo et al., 2024",["2024"],false,null],["3","#section.3","Equation 3",["3"],false,null],["2","#equation.2","",["2"],false,"equation:2"],["3","#cite.X","Equation 3",["3"],false,null]];
for(const [t,h,c,l,a,e] of numericMetadataCases)test('numeric metadata '+JSON.stringify([t,h,c,l]),()=>assert.equal(C.resolveLink(t,h,c,l,a),e));

test("same-paper versioned asset",()=>assert.equal(C.safeAsset("/html/2611.22962v1/figures/x.png","https://arxiv.org/html/2611.22962/"),"https://arxiv.org/html/2611.22962v1/figures/x.png"));
test("reject conflicting asset revision",()=>assert.equal(C.safeAsset("/html/2611.22962v2/x.png","https://arxiv.org/html/2611.22962v1/"),null));
test("arXiv citation PDF route",()=>assert.equal(C.paperLink("https://arxiv.org/abs/2508.10104"),"https://www.alphaxiv.org/pdf/2508.10104"));
test("citation key from bracket context",()=>assert.deepEqual(C.citationKeys("25","#page=20","image pairs [25]"),["num:25"]));
test("figure never intercepted as citation",()=>assert.deepEqual(C.citationKeys("10","#figure.10","Fig. 10"),[]));

test("arXiv DOI links directly to PDF",()=>assert.equal(C.paperLink("https://doi.org/10.48550/arXiv.2507.07955"),"https://www.alphaxiv.org/pdf/2507.07955"));
test("exact native card title lookup",()=>assert.equal(C.chooseTitleMatch("Dynamic Chunking for End-to-End Hierarchical Sequence Modeling",[{title:"Dynamic Chunking for End-to-End Hierarchical Sequence Modeling",id:"https://arxiv.org/abs/2507.07955v2"}]),"https://www.alphaxiv.org/pdf/2507.07955"));
test("title lookup rejects near match",()=>assert.equal(C.chooseTitleMatch("Dynamic Chunking for End-to-End Hierarchical Sequence Modeling",[{title:"Dynamic Chunking for Diffusion Language Models",id:"https://arxiv.org/abs/2605.15676"}]),null));
test("title lookup rejects ambiguous exact matches",()=>assert.equal(C.chooseTitleMatch("A sufficiently long title",[{title:"A sufficiently long title",id:"https://arxiv.org/abs/2507.07955"},{title:"A sufficiently long title",id:"https://arxiv.org/abs/2605.15676"}]),null));

test("printed external citation URL tolerates a break after scheme",()=>assert.deepEqual(C.citationUrls("[4] Cartesia Research. https://\nwww.cartesia.ai/blog/from-tokens-to-bytes-part-1."),["https://www.cartesia.ai/blog/from-tokens-to-bytes-part-1"]));
test("external blog is a valid citation",()=>assert.equal(C.citationDestination("https://www.cartesia.ai/blog/from-tokens-to-bytes-part-1","https://www.alphaxiv.org/pdf/2611.22962"),"https://www.cartesia.ai/blog/from-tokens-to-bytes-part-1"));
test("current paper references cannot reopen the reader",()=>{
 for(const raw of ["https://www.alphaxiv.org/pdf/2611.22962#page=13","https://arxiv.org/abs/2611.22962v2","https://arxiv.org/html/2611.22962/#bib.4"])assert.equal(C.citationDestination(raw,"https://www.alphaxiv.org/pdf/2611.22962"),null);
});
test("reject non-web destinations",()=>assert.equal(C.citationDestination("javascript:alert(1)"),null));

test("HiT figure 4 uses the printed arXiv revision for relative artwork",()=>{
 const source=C.htmlAssetBase("https://arxiv.org/html/2611.22962/",[],"arXiv:2611.22962v1 [cs.CV] 17 Nov 2026");
 assert.equal(source,"https://arxiv.org/html/2611.22962v1/");
 assert.equal(C.safeAsset("hit-visual-groups.png",source),"https://arxiv.org/html/2611.22962v1/hit-visual-groups.png");
});
test("HTML metadata can identify the revision but never another paper",()=>{
 assert.equal(C.htmlAssetBase("https://arxiv.org/html/2611.22962/",["https://arxiv.org/abs/2611.22962v2","https://arxiv.org/abs/2508.10104v1"]),"https://arxiv.org/html/2611.22962v2/");
 assert.equal(C.htmlAssetBase("https://arxiv.org/html/2611.22962/",["2611.22962v1","2611.22962v2"]),"https://arxiv.org/html/2611.22962/");
 assert.equal(C.htmlAssetBase("https://arxiv.org/html/2611.22962v2/",["2611.22962v1"]),"https://arxiv.org/html/2611.22962v2/");
});

test("numbered theorem references are recognized from PDF context",()=>{
 assert.equal(C.resolveLink("4.2","#page=7","The proof of Theorem 4.2 is deferred"),"theorem:4.2");
 assert.equal(C.resolveLink("4.2","","The proof of Theorem 4.2 is deferred",["4.2"],true),"theorem:4.2");
 assert.equal(C.resolveLink("4.2","#thm.4.2",""),"theorem:4.2");
 assert.equal(C.resolveLink("4.2","#page=7","Section 4.2"),null);
 assert.equal(C.resolveLink("4.2","#section.4.2","Theorem 4.2"),null);
 assert.equal(C.resolveLink("4.2","#page=7","Theorem 4.2.1"),null);
 assert.equal(C.resolveLink("4.2","#page=7","Theorem 4.2."),"theorem:4.2");
 assert.equal(C.resolveLink("[4]","#cite.foo","Theorem 4"),null);
});
test("other mathematical statements keep distinct types",()=>{
 assert.equal(C.typed("Lemma 4.2 (Auxiliary claim)."),"lemma:4.2");
 assert.equal(C.typed("Proposition 8.9."),"proposition:8.9");
 assert.equal(C.typed("Corollary 3.1"),"corollary:3.1");
 assert.equal(C.typed("Definition 2.3"),"definition:2.3");
 assert.equal(C.resolveLink("4.2","#lemma.4.2","Theorem 4.2",["Theorem 4.2"]),null);
 assert.deepEqual(C.citationKeys("4","#theorem.4","Theorem 4"),[]);
});

test("fact and remark references are recognized without interfering with citations",()=>{
 assert.equal(C.typed("Fact 1.1 ([16, 4])."),"fact:1.1");
 assert.equal(C.resolveLink("Fact 1.1","#page=1",""),"fact:1.1");
 assert.equal(C.resolveLink("1.1","","Fact 1.1",[],true),"fact:1.1");
 assert.equal(C.typed("Remark 1.4."),"remark:1.4");
 assert.deepEqual(C.citationKeys("1","#fact.1","Fact 1"),[]);
});
test("lemma/fact fallback requires a unique numbered statement and confirmed HTML link",()=>{
 const k="lemma:1.1",fact="fact:1.1";
 assert.equal(C.statementAlias(k,[fact,"lemma:2.1"],[fact]),fact);
 assert.equal(C.statementAlias(k,[fact,"theorem:1.1"],[fact]),null);
 assert.equal(C.statementAlias(k,[fact,k],[fact]),null);
 assert.equal(C.statementAlias(k,[fact],[]),null);
 assert.equal(C.statementAlias("theorem:1.1",[fact],[fact]),null);
 assert.equal(C.statementAlias("lemma:1",["fact:1"],["fact:1"]),null);
});

test("compact citation labels and exact Scholar query reconstruction",()=>{
 const ref="[Coo88] Stephen A Cook. Short propositional formulas represent nondeterministic computations. Information Processing Letters , 26(5):269–270, 1988. 1";
 assert.deepEqual(C.citationKeys("Coo88","#page=13","formula over O(t log t) variables and clauses [Coo88]."),["label:coo88"]);
 assert.deepEqual(C.citationKeys("[Coo88]","#page=13",""),["label:coo88"]);
 assert.deepEqual(C.citationKeys("Coo88","","unrelated text"),[]);
 assert.equal(C.referenceEntry(ref,["label:coo88"]),ref);
 assert.equal(C.referenceEntry("Reference "+ref+" Jump to page 13",["label:coo88"]),ref);
 assert.equal(C.referenceEntry(ref,["label:ip01"]),null);
 assert.equal(C.scholarSearch(ref),"https://scholar.google.com/scholar?q="+encodeURIComponent(ref));
 assert.equal(C.scholarSearch(null),null);
 assert.equal(C.scholarSearch("Coo88"),null);
});

test("native alphaXiv exclusive publication URLs are supported without rewriting the actual href",()=>{
 const current="https://www.alphaxiv.org/pdf/2611.11832";
 const path="/abs/2610.exponential-time-hypothesis-refutation";
 const url="https://www.alphaxiv.org"+path;
 assert.equal(C.nativeCitationDestination(path,current),url);
 assert.equal(C.nativeCitationDestination(url,current),url);
 assert.equal(C.paperLink(url),"https://www.alphaxiv.org/pdf/2610.exponential-time-hypothesis-refutation");
 assert.equal(C.citationDestination(url,current),"https://www.alphaxiv.org/pdf/2610.exponential-time-hypothesis-refutation");
 assert.equal(C.nativeCitationDestination("https://arxiv.org/abs/2507.07955",current),"https://arxiv.org/abs/2507.07955");
 assert.equal(C.nativeCitationDestination("/abs/2611.11832v1",current),null);
 assert.equal(C.nativeCitationDestination("/settings",current),null);
 assert.equal(C.nativeCitationDestination("//evil.example/abs/2610.some-paper",current),null);
 assert.equal(C.nativeCitationDestination("javascript:alert(1)",current),null);
 assert.equal(C.paperLink("https://arxiv.org/abs/2610.exponential-time-hypothesis-refutation"),null);
 assert.equal(C.nativeCitationDestination("https://www.alphaxiv.org:8443"+path,current),null);
});

test("exclusive reader identity is valid without becoming an arXiv ID",()=>{
 const slug="2610.exponential-time-hypothesis-refutation";
 const reader="https://www.alphaxiv.org/pdf/"+slug;
 assert.equal(C.readerId(reader),slug);
 assert.equal(C.paperId(reader),null);
 assert.equal(C.readerId("https://www.alphaxiv.org/abs/"+slug),null);
 assert.equal(C.readerId("https://example.com/pdf/"+slug),null);
 assert.equal(C.readerId("https://www.alphaxiv.org:8443/pdf/"+slug),null);
 assert.equal(C.readerId("https://www.alphaxiv.org/pdf/2611.11832v1"),"2611.11832v1");
 assert.equal(C.nativeCitationDestination("/abs/"+slug,reader),null);
 assert.equal(C.citationDestination("https://www.alphaxiv.org/pdf/"+slug,reader),null);
 assert.equal(C.nativeCitationDestination("https://doi.org/10.1145/800157.805047",reader),"https://doi.org/10.1145/800157.805047");
});

test("unnumbered author-year native reference card matches split author links",()=>{
 const ref="Rasmussen, C. and Ghahramani, Z. Occam’s razor. Ad- vances in neural information processing systems , 13, 2000.";
 const keys=C.citationKeys("Rasmussen & Ghahramani","#page=17","tion is less known. Rasmussen & Ghahramani (2000) show");
 assert.deepEqual(keys,["ay:rasmussen&ghahramani:2000"]);
 assert.equal(C.referenceEntry(ref,keys),ref);
 assert.equal(C.referenceEntry("Reference "+ref+" Jump to page 17",keys),ref);
 assert.equal(C.scholarSearch(C.referenceEntry(ref,keys)),"https://scholar.google.com/scholar?q="+encodeURIComponent(ref));
 assert.equal(C.referenceEntry(ref,["ay:rasmussen&ghahramani:2001"]),null);
 assert.equal(C.referenceEntry(ref,["ay:rasmussen&bishop:2000"]),null);
 assert.equal(C.referenceEntry("Bishop, C. Rasmussen and Ghahramani. A title, 2000.",keys),null);
 assert.equal(C.referenceEntry(ref,[]),null);
});
test("author-year matching handles single author and et al. without confusing adjacent citations",()=>{
 assert.equal(C.authorYearKey("Bishop (2006)"),"ay:bishop:2006");
 assert.equal(C.adjacentAuthorYear("Zhang et al.","(Zhang et al., 2021; Nakkiran et al., 2020)"),"ay:zhang&*:2021");
 assert.equal(C.referenceEntry("Bishop, C. M. Pattern recognition and machine learning. Springer, 2006.",["ay:bishop:2006"]),"Bishop, C. M. Pattern recognition and machine learning. Springer, 2006.");
 assert.equal(C.referenceEntry("Zhang, C., Bengio, S., and Hardt, M. A study. 2021.",["ay:zhang&*:2021"]),"Zhang, C., Bengio, S., and Hardt, M. A study. 2021.");
 assert.equal(C.adjacentAuthorYear("Bishop","Bishop (2006) and Bishop (2007)"),null);
 assert.equal(C.adjacentAuthorYear("Bishop","Bishop discusses a result in 2006"),null);
});
