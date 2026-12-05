# IperPaperBrowser

An independent browser extension for [alphaXiv](https://www.alphaxiv.org/)'s PDF reader, inspired by [IperPaper](https://github.com/davidenitti/IperPaper).

**Version 0.2.17 beta** · Firefox 142+ and Chrome 121+ (desktop). Mobile readers are not tested.

## Features

### Figure previews

Hover a linked figure reference to see its artwork and full caption without leaving the current page. If the HTML artwork is unavailable, the extension can fall back to an approximate crop of an already-rendered PDF page.

![Figure preview in alphaXiv showing the grouping diagram and caption for Figure 3 of HiT](docs/screenshots/figure-preview.png)

*Example: Figure 3 in [HiT](https://www.alphaxiv.org/pdf/2611.22962).*

### Equation previews

Hover a linked equation number to display the corresponding mathematical expression. Equations are rendered using locally bundled KaTeX when supported, with MathML as a fallback.

![Equation 1 displayed in an alphaXiv hover preview, showing an energy-based model and its partition function](docs/screenshots/equation-preview.png)

*Example: an energy-based model equation displayed without leaving the current paragraph.*

### Table previews

Hover linked table references to inspect their contents and captions reconstructed from arXiv HTML.

### Theorem and statement previews

Hover linked theorems, lemmas, propositions, corollaries, definitions, facts and remarks to preview their statements, including mathematical notation, when matching arXiv HTML is available. If it is unavailable, the extension can crop a uniquely identified statement directly from rendered PDF pages (including adjacent pages). Older HTML revisions are not substituted.

### Citation navigation

Click a citation to open the native tooltip's destination in a new tab when identifiable. Generic reference cards with a matched Google Scholar search action open that search. Direct paper and bibliography links remain supported; native alphaXiv citation hover cards remain unchanged. Identifiable native citation destinations also work when reading alphaXiv-exclusive publications without an arXiv ID. Unresolved actions retain native navigation on those publications.

### Native highlighting

Right-click a sentence or selection to create an alphaXiv highlight through its native Note → Save note interface. Numbered single-row equations may also work. Highlights are managed by alphaXiv; duplicate coverage is checked against actual native SVG paths. Supported native highlight colors use lighter opaque pastels and layer-level multiply blending to avoid darker overlaps while preserving text visibility.

### Compact reader layout

On desktop paper and abstract pages, reduce the collapsed navigation rail from approximately 76px to 46px without resizing icons, remove the reader frame's outer margins and rounded border, and enlarge the native scrollbars. The desktop toolbar is reduced from 44px to 30px with 16px icons and a tighter Abstract/Paper switch. The decorative 16px gradient below the toolbar is hidden. The native Abstract/Paper switch uses the same compact dimensions and workspace alignment in both views. Abstract text margins, PDF content margins and native toolbar actions are unchanged. Disable **Compact reader layout** in the extension popup to restore the original appearance.

## Installation

### Firefox

Open the [IperPaperBrowser listing on Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/iperpaper-browser/) and click **Add to Firefox**.

### Install from source

#### Chrome

Clone the repository or download and extract its source ZIP:

```sh
git clone https://github.com/davidenitti/IperPaperBrowser.git
cd IperPaperBrowser
```

Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the directory containing `manifest.json`.

No build is required for local installation. The unpacked extension normally remains installed across Chrome restarts. Keep the source directory in place; after updating the files, click **Reload** on the extension card and refresh alphaXiv.

#### Firefox (temporary development installation)

Using the same source directory, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `manifest.json`. This development installation is removed when Firefox restarts. For persistent installation, use the Mozilla Add-ons listing above.

### Browser-specific packages

Alternatively, download the corresponding [GitHub Actions build artifact](https://github.com/davidenitti/IperPaperBrowser/actions). Extract both the outer artifact ZIP and the inner extension ZIP for local development installation. The Chrome package removes Firefox-only manifest fields; the Firefox package removes Chrome-only fields. For store submission, upload the inner ZIP without extracting it.

## Usage

**Reference previews and citation links** are enabled by default, subject to Firefox's required installation consent. Opening an alphaXiv PDF with an arXiv ID prefetches its arXiv HTML and caches the result for fast previews. Disable reference features in the popup to stop new requests. Highlighting has a separate setting, enabled by default, and does not require arXiv requests. Existing explicit opt-outs are respected.

Hover linked equations, figures, tables or mathematical statements; Escape dismisses the preview. Ordinary links retain native navigation. Resolvable citations are opened in a new foreground tab. Citation lookup may request the paper's bibliography on demand. If a citation lookup or tab opening fails, a message appears; click the same citation again within 30 seconds to allow alphaXiv's original navigation.

Right-click selectable text to select the sentence (standalone section headings are isolated) and attempt to save an empty native note using alphaXiv's current highlight color. Right-click a selection to highlight just that text. If the save control is unavailable, use the native toolbar manually. Shift+right-click keeps the browser context menu.

**Removal:** use alphaXiv's own annotation controls. Experimental automatic deletion and icon calibration were removed because the native annotation identity could not be reliably verified. The extension checks the central text band against the actual filled native SVG path, rather than its bounding rectangle, to avoid blocking adjacent sentences. A conservative rectangle fallback is used for other rendered mark types. Supported solid RGB highlight paints are normalized to opaque pastels using 80% of their native effective alpha against white, with multiply blending on the SVG layer. Saved colors remain unchanged. Mixed colors follow native drawing order where they intersect; unsupported paints remain native. A short in-memory reservation blocks rapid repeat saves only until the native mark appears, a native deletion is observed, or two seconds elapse. Detection depends on the rendered DOM and is not guaranteed for every reader layout.

## Limitations

This is a beta, not a fully validated browser-store release. The reader integration depends on alphaXiv's PDF text/annotation layers and native note composer. Complex equations, multi-column text and sentences crossing pages may need manual selection. HTML availability, paper revisions and unusual reference formatting affect preview accuracy; PDF crops are approximate and require a rendered page. Artwork preparation has a 12-second deadline, in addition to HTML retrieval and possible math font loading. Native account saving and full Firefox/Chrome interaction tests still need verification.

## Privacy and permissions

See [PRIVACY.md](PRIVACY.md) for the full disclosure. No analytics, project-operated backend, custom highlight storage or direct access to alphaXiv account credentials. The extension stores only its reference-feature, highlight and compact-layout settings; paper HTML, images and lookup results are cached in memory. HTML is prefetched when a paper is opened if reference features are enabled; figure and title requests are made as needed. Public paper IDs and citation titles may be transmitted to arXiv. The site itself saves native annotations.

## Development

Plain JavaScript Manifest V3; no runtime build step or npm dependencies. KaTeX 0.19.1 and fonts are bundled locally.

- `src/core.js`: reference, URL and revision parsing.
- `src/background.js`: validated arXiv requests, caches and citation tabs.
- `src/paper.js`, `src/katex-preview.js`, `src/pdf-preview.js`: safe preview reconstruction and PDF fallback.
- `src/content.js`, `src/external-citation.js`: reader integration and citations.
- `src/native-highlight.js`, `src/highlight-entry.js`: sentence selection and native note saving.
- `src/compact-layout.js`, `src/compact-layout.css`: optional compact desktop paper layout.
- `tests/`: Node unit tests and synthetic browser fixtures.

Run all unit tests with Node.js 18+:

```sh
node --test tests/*.test.cjs
```

Open the HTML fixtures in tests/ for manual browser checks. Test live alphaXiv on both browsers before release.

GitHub Actions builds Firefox and Chrome packages independently on each push to main or on manual dispatch. Both workflows run the unit tests and stage runtime files without changing the source manifest. The Firefox workflow runs Mozilla web-ext lint/build; the Chrome workflow checks its Manifest V3 package and ZIP integrity. Download `IperPaperBrowser-Firefox` or `IperPaperBrowser-Chrome` from the [Actions page](https://github.com/davidenitti/IperPaperBrowser/actions). Extract the outer artifact ZIP and submit the inner extension ZIP to Mozilla Add-ons or the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole), respectively. Artifacts are retained for 30 days. Store submission is manual; increase the version for each new submission.

## Acknowledgements

The author gratefully acknowledges the assistance of OpenAI's GPT-6.2 in the development, implementation, debugging, testing, and documentation of IperPaperBrowser.

## License

MIT; see [LICENSE](LICENSE). Bundled KaTeX 0.19.1 is MIT licensed; see [vendor/katex/LICENSE](vendor/katex/LICENSE). JS/CSS distribution bytes were verified against upstream SHA-384 integrity values; fonts are from the upstream v0.19.1 tag. Paper content retains its authors' licenses. Not affiliated with alphaXiv or arXiv.
