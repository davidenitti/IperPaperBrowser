# Browser-store reviewer notes

## Source and build

The checked-in JavaScript is the extension source, with no transpilation or bundling step. The only third-party minified library is the local KaTeX 0.19.1 distribution, whose source is available at https://github.com/KaTeX/KaTeX/tree/v0.19.1 and whose MIT license is included in vendor/katex/LICENSE. The generated src/katex-style.js contains local KaTeX styles and the font inventory. The packaged icons are original project artwork.

The Firefox packaging workflow copies runtime files into a temporary directory, removes the Chrome-only service_worker and minimum_chrome_version keys from the copied manifest, then uses Mozilla web-ext to lint and build. No secrets or remote execution are needed. See .github/workflows/build-firefox.yml.

The Chrome packaging workflow stages the same runtime files, removes browser_specific_settings and background.scripts from the copied manifest, preserves the Manifest V3 service worker (which imports core.js), validates declared runtime resources, and creates a ZIP with manifest.json at its root. See .github/workflows/build-chrome.yml. No credentials or store publishing steps are required to build either package.

## Network and HTML handling

Reference features are enabled by default, subject to Firefox's required installation consent. The extension prefetches arXiv HTML on PDF open when the reader has a valid arXiv ID and fetches same-paper images when needed, or queries export.arxiv.org for a clicked citation's title. The background script validates sender, paper ID, and permitted destinations. It checks the reference setting before making requests. Users can disable the feature in the popup. Native citation destinations can also be opened from alphaXiv-exclusive readers without initiating arXiv lookups. Clicking a citation with a matched native Google Scholar search action opens the search in a new tab using the displayed bibliography text; no Google host permission or background Google request is needed.

The linter may report UNSAFE_VAR_ASSIGNMENT at src/paper.js where fetched HTML is assigned to a detached HTML template. Template contents are inert and never inserted into the live page. The preview code rebuilds only allowed HTML, MathML and SVG elements, with restricted attributes and same-paper image URLs. Scripts, stylesheets, handlers, forms and arbitrary remote markup are not inserted. KaTeX uses trust:false, bounded expansion and bounded input length.

## Testing

Run node --test tests/*.test.cjs. For manual checks, enable reference previews in the extension popup, open an alphaXiv PDF and hover a linked figure, equation or table. Click a resolvable citation. Right-click a sentence to use the native Note / Save note composer. Automatic deletion is disabled; remove annotations through alphaXiv itself. Existing detected highlights and recent overlapping save attempts suppress duplicate saves. Live site compatibility is experimental.
