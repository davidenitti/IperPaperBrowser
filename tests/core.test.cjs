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
    "citation:22"
  ],
  [
    "22",
    "#page=3",
    "[21, 22]",
    "citation:22"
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
    "citation:12"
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
for(const [t,h,c,e] of cases)test(JSON.stringify([t,h,c]),()=>assert.equal(C.ref(t,h,c),e));
test("alphaXiv route",()=>assert.equal(C.paperId("https://www.alphaxiv.org/pdf/2304.08069"),"2304.08069"));
test("reject unrelated domain",()=>assert.equal(C.paperId("https://example.com/pdf/2304.08069"),null));
test("version detection",()=>assert.equal(C.assetVersion("2304.08069",["https://pdfs.assets.alphaxiv.org/2304.08069v3.pdf"]),"2304.08069v3"));
test("ambiguous versions",()=>assert.equal(C.assetVersion("2304.08069",["https://pdfs.assets.alphaxiv.org/2304.08069v3.pdf","https://pdfs.assets.alphaxiv.org/2304.08069v2.pdf"]),"2304.08069"));
test("safe figure",()=>assert.equal(C.safeAsset("x1.png","https://arxiv.org/html/2304.08069v3/"),"https://arxiv.org/html/2304.08069v3/x1.png"));
test("reject outside asset",()=>assert.equal(C.safeAsset("https://example.com/x.png","https://arxiv.org/html/2304.08069v3/"),null));
