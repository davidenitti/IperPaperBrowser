# IperPaperBrowser

Enhancing the paper reading experience in the browser. Inspired by [IperPaper](https://github.com/davidenitti/IperPaper), this independent WebExtension targets **alphaXiv's PDF reader**. Hover linked figures, tables and equations to see previews without leaving the paper. Citations are intentionally left to alphaXiv's existing hover cards; the extension does not create citation tooltips.

## Status — 0.1.24 experimental

One shared Manifest V3 codebase for Firefox and Chrome, without npm, a build step, AI, or a backend. Equation previews prefer locally bundled KaTeX 0.19.1 with its TeX fonts; if TeX metadata is missing, unsupported, or the fonts fail to load, the original MathML rendering is retained. The extension uses the PDF's existing hyperlink rectangles and selectable text to identify references, then retrieves structured arXiv HTML to render previews. Original PDF link clicks are preserved. The toolbar popup enables/disables previews; Escape dismisses them. Preview HTML is cached in memory. Tooltips omit the project name, arXiv HTML source link and revision-status footer for a cleaner reading experience. Titles contain only the reference type and number. Successful previews display content and captions without crop-source or page-number metadata. Preview artwork is decoded before the tooltip is revealed, avoiding intermediate loading cards and image-driven layout shifts. The first hover may take longer on a slow connection; failed image loads time out after eight seconds and can fall back to a rendered PDF crop.

**Initial user testing confirmed hover, caption retrieval and PDF artwork fallback in alphaXiv (DINOv3).** The compact layout and citation exclusion still need live validation. The adapter assumes accessible PDF.js annotation and text layers. Missing HTML, ambiguous references, unusual link destinations and changes to alphaXiv may prevent previews. Individual symbol explanations and PDF-only region detection are future work.

## Firefox distribution build

The [Build Firefox Extension](https://github.com/davidenitti/IperPaperBrowser/actions/workflows/build-firefox.yml) GitHub Actions workflow runs on pushes to main and can also be started manually. It uses Node.js 24 and Mozilla web-ext 10 to validate and package the extension. A temporary staging directory contains only runtime files and the license; the staged manifest removes Chrome-only background service worker and minimum Chrome version keys, without changing the shared source manifest.

After a successful run, download the **IperPaperBrowser-Firefox** artifact and extract its outer ZIP. Upload the extension ZIP inside it to the [Mozilla Add-on Developer Hub](https://addons.mozilla.org/developers/) for signing. The artifact is unsigned and retained for 30 days; the workflow neither submits to Mozilla nor publishes an add-on. Increase the manifest version before submitting an updated version to Mozilla.

## Installation

Download the repository using **Code → Download ZIP**, then extract it, or clone it:

```sh
git clone https://github.com/davidenitti/IperPaperBrowser.git
cd IperPaperBrowser
```

If the repository is private, sign in with an authorized GitHub account. No dependencies or compilation are required.

### Firefox (desktop, 121+)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select `manifest.json` in the extracted or cloned repository.
4. Open or reload an alphaXiv PDF page.
5. The temporary add-on is removed when Firefox restarts. Repeat these steps to reload it. Persistent installation in ordinary Firefox requires Mozilla signing; no signed release is provided yet.

### Chrome (121+)

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the repository folder containing `manifest.json`.
4. Open or reload an alphaXiv PDF page.
5. After pulling updates, click **Reload** on the extension card and refresh the paper.

Both browsers load the same files. The manifest declares a Chrome service worker and a Firefox background script using the same JavaScript. No store listing is available yet.

## Native right-click highlighting

alphaXiv's selection composer uses **Note → Save note** for a plain colored highlight. The adapter now detects that composer, selects Note if needed, and invokes its native Save note button with an empty note. It preserves the site's selected color and never submits typed note text or Ask AI. If the composer or save control is ambiguous, manual saving remains available. The screenshot-derived composer layout is covered by a browser fixture; live account saving still needs verification.

Right-click a sentence in the selectable PDF text layer to select its text and invoke alphaXiv's own **Highlight** control automatically when an unambiguous nearby native control can be identified. The adapter recognizes accessible labels, highlighter SVG identifiers and geometry, and can briefly probe newly displayed icon buttons for their own Highlight tooltip. It does not choose an unlabeled button by position alone. Right-click inside an existing selection to highlight only that selection. Isolated numbered display equations may also be selected as a row; complex equations can be selected manually.

The site owns the annotation and its color, persistence, synchronization and deletion. IperPaperBrowser never stores highlight contents or draws separate highlight overlays, and does not call private annotation APIs. Sign into alphaXiv if required. If the native control cannot be detected, the text remains selected; use alphaXiv's own Highlight action manually. The shortcut is independently configurable in the extension popup. Shift+right-click keeps the ordinary context menu. Right-click an existing detectable native highlight to invoke its native Remove/Delete highlight control. Delete note is used only when there is explicit evidence that the note has no text. If the annotation or removal action cannot be identified, use alphaXiv's native controls; the extension does not guess or use custom storage. Confirmation dialogs remain native. Live removal behavior is not yet verified. Removal now checks the rendered native annotation for up to three seconds after invoking deletion and distinguishes detection failure, unverified native delete control, and a highlight still visible after deletion. It never removes or hides the site's highlight DOM to fake success. The latest status is printed to the browser console and exposed as `data-iperpaper-highlight-status` on the document element (no annotation contents or IDs).

If right-click still opens only the selection toolbar, open the extension popup and choose **Identify highlight icon**. Right-click a new sentence, then manually click the actual native Highlight icon once (do not click another toolbar action). The extension learns the icon's SVG geometry from that trusted click and uses it for subsequent right-clicks. Only static icon geometry and settings are stored, not annotations or selected text. Use **Reset** if alphaXiv changes its icon. If the learned control is ambiguous or missing, the native toolbar remains available. The adapter dispatches a normal pointer/mouse/click event sequence and stops if the selection is consumed.

The native toolbar integration is experimental: alphaXiv's live authenticated UI and server persistence have not been verified. Selection is currently restricted to a single rendered page; complex equations, columns and unusual text ordering may require manual selection.

## Try it on alphaXiv

External citation regression: [HiT](https://www.alphaxiv.org/pdf/2611.22962), page 3, citation [4], references `https://www.cartesia.ai/blog/from-tokens-to-bytes-part-1`. Explicit URLs in native reference cards and bibliographies can open directly in a new tab, including non-arXiv resources. A dedicated resolver matches the clicked number against the visible `[n]` bibliography entry in alphaXiv's generic Reference card, including placeholder-SVG cards without paper metadata. The current paper (including other versions) is rejected as a citation destination. No URL is hardcoded in the resolver. Live browser verification is pending.

Citation-click regression: [HiT](https://www.alphaxiv.org/pdf/2611.22962), page 6, citation [20], should open a new tab with [Dynamic Chunking](https://www.alphaxiv.org/pdf/2507.07955). The extension captures the active native citation card before pointerdown can dismiss it and handles clicks at window capture. If no direct arXiv destination is exposed, it may query the public arXiv API by the visible citation title on click and requires an exact, unique title match. If resolution fails, the extension does not activate a native paper button that might replace the current tab. Resolved destinations always open in a new foreground tab, preserving the original paper and its reading position. The extra export.arxiv.org host permission is used only for this lookup. No citation-specific mapping is hardcoded; live browser verification remains pending.

Figure 10 regression: [HiT (2611.22962)](https://www.alphaxiv.org/pdf/2611.22962). Images may now use same-paper versioned paths, lazy-loading attributes or picture sources. If direct raster image loading fails, the extension can retry through its background context. Missing artwork still falls back to a crop of an already-rendered PDF page where available.

Clicking a PDF citation with an unambiguous linked bibliography destination opens that paper in a new tab (alphaXiv PDF for arXiv papers, otherwise an explicit external reference URL). Native citation hover cards remain unchanged. Ambiguous/unresolved citations and modified clicks retain native behavior. HTML may be prefetched for this purpose; live verification of citation navigation is pending.

Table layout regression: [HiT (2611.22962)](https://www.alphaxiv.org/pdf/2611.22962), page 11, Table 5. The preview should retain four columns and four data rows, rather than flattening the table into a line. Class-based LaTeXML table structures are normalized into actual HTML tables, and display roles and viewport width are explicitly constrained. Very wide tables can scroll horizontally within the tooltip. Live verification of this paper is pending.

Table regression: [DINOv3](https://www.alphaxiv.org/pdf/2508.10104), Table 6 (video classification). Table previews preserve supported LaTeXML alignment, cell spans, border rules, font emphasis and inline colors instead of using a generic grid. Table defaults are explicitly applied during DOM reconstruction: semantic HTML header cells do not automatically become bold, and borders are drawn only when specified by supported source formatting. Explicit author emphasis is retained. The original source stylesheets are not injected. Table typography and layout remain a reconstruction, not an exact PDF crop; conversion may omit original styling.

Equation regression: [2611.14383](https://www.alphaxiv.org/pdf/2611.14383), page 4, Equation 2 and Equation 3. Numbered rows within an equation group are indexed individually. Small native numeric labels matching an active IperPaper preview are suppressed when identifiable; citation cards remain untouched. This regression still needs live verification.

Regression case: hover both Figure 2 and Figure 3 in [DINOv3](https://www.alphaxiv.org/pdf/2508.10104), Figure 2. Some LaTeXML conversions expose captions without ordinary image links. The extension preserves allowlisted inline SVG and tries an approximate crop from a rendered PDF page containing the matching figure caption. If the destination page has not been rendered, click the original link first, then return and retry. Successful PDF crop previews omit technical source, crop and page labels; unavailable artwork is still reported. PDF crop boundaries remain approximate. PDF figure previews now trim blank margins, display the artwork at a viewport-aware size, and omit repeated subfigure labels from the HTML. The complete main caption is always displayed without truncation or expand/collapse controls. Long captions may require scrolling within the viewport-constrained tooltip.

Open [RT-DETR (2304.08069)](https://www.alphaxiv.org/pdf/2304.08069). Wait for the PDF to render, then hover an existing linked Figure 4, Equation (1), or Table 1. The extension attempts to match the visible link label to the corresponding target in arXiv's structured HTML. Click the original link as usual to navigate. Move onto the preview to scroll larger tables, and press Escape to dismiss.

Also hover the author/year citation (Vo et al., 2024) in DINOv3: only alphaXiv's native card should appear. This is a manual smoke-test procedure, not a claim that the live viewer has been validated.

If nothing appears, check the toolbar toggle, verify the extension is enabled on alphaXiv, and inspect the viewer in DevTools:

```js
console.table({
  pages: document.querySelectorAll(".page, [data-page-number]").length,
  textSpans: document.querySelectorAll(".textLayer span").length,
  links: document.querySelectorAll(".annotationLayer a, .linkAnnotation a, [data-annotation-id] a").length
});
```

If a permission prompt appears, allow access to arxiv.org and alphaXiv. If no text or link layers are detected, open a GitHub issue with browser version, paper URL, and diagnostic counts. Do not include login tokens or private browsing data.

## How it works

- Detect existing internal PDF hyperlinks using standard PDF.js DOM conventions.
- Infer the reference from visible link labels, named destination types, link title/accessibility metadata, and overlapping selectable text coordinates. Use annotation rectangle hit testing if the reader overlays the link. Conflicting labels and citations are ignored.
- Identify the PDF revision from a versioned reader URL or matching PDF resource URLs when available. If unknown, use current arXiv HTML. Reference numbering may differ between paper revisions; previews are not guaranteed to match an unconfirmed revision.
- Request only that paper's HTML via the background script. Index LaTeXML reference anchors, captions and labels.
- Reconstruct allowed text, table and MathML elements in an isolated tooltip; render supported equation TeX metadata with KaTeX rather than injecting remote HTML, styles or JavaScript. Figure images load from the same paper's arXiv asset path.
- Preserve the original PDF rendering and native link navigation. No PDF recompilation or destination-region detection required.

## Privacy and permissions

The extension reads the current alphaXiv PDF page's links and selectable text. On demand it sends the paper's public arXiv ID to arxiv.org to retrieve HTML; figure images may also load from arXiv. HTML requests omit credentials and referrers. No analytics, AI API keys, alphaXiv account access, or project-operated server. Only the enabled setting is persisted. Ordinary web server logs may record arXiv requests. The manifest requests storage and the arXiv host permission; content scripts are scoped to alphaXiv.

## Development

```
manifest.json        Shared Firefox / Chrome configuration
src/core.js          Pure reference and version parsing helpers
src/background.js    Validated arXiv HTML fetch and memory cache
src/paper.js         LaTeXML indexing and safe DOM reconstruction
src/katex-preview.js  TeX metadata extraction, bounded rendering and font loading
src/katex-style.js    Generated local KaTeX stylesheet and font inventory
vendor/katex/        Pinned KaTeX 0.19.1 distribution and license
src/pdf-preview.js   Approximate figure crops from rendered PDF canvases
src/content.js       alphaXiv PDF hover adapter and tooltip
popup.*              Enable / disable UI
tests/               Unit tests and synthetic browser fixture
```

Run unit tests (Node.js 18+; no npm install):

```sh
node --test tests/core.test.cjs
```

Open `tests/browser.html` in a browser to exercise reference indexing and safe rendering with a synthetic LaTeXML fixture. Then use the live smoke test above in both browsers. Papers without corresponding HTML may have an approximate figure crop if the relevant PDF page is already rendered. No undocumented alphaXiv API is required.

## Roadmap

- Validate the adapter on real Firefox and Chrome sessions.
- Handle more reference formats, exact revision discovery and PDF-only papers.
- Extend PDF region previews to unrendered pages and improve exact artwork boundaries.
- Add contextual mathematical symbol explanations and persistent annotations using the IperPaper model.
- Package and sign browser-store releases.

## License

MIT; see [LICENSE](LICENSE). KaTeX 0.19.1 is bundled under its MIT license; see [vendor/katex/LICENSE](vendor/katex/LICENSE). JS/CSS distribution bytes were verified against the upstream published SHA-384 integrity values; WOFF2 fonts are from the upstream v0.19.1 tag. Paper contents and figure images retain their respective authors' licenses. Not affiliated with alphaXiv or arXiv.
