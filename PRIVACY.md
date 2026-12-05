# Privacy policy

IperPaperBrowser is an independent extension for alphaXiv. It has no project-operated server, analytics, tracking or advertising.

## Data used and transmitted

Reference previews and citation links are enabled by default, subject to Firefox's required installation consent, and can be disabled in the extension popup. With this setting enabled, opening an alphaXiv PDF with an arXiv ID requests the public arXiv identifier of the current paper from https://arxiv.org/html/ to prefetch the HTML. Figures can request same-paper assets from arxiv.org. Clicking a citation may send its visible title to https://export.arxiv.org/api/query for an exact match, or request the current paper's HTML to resolve its bibliography. No arXiv requests are made for alphaXiv-exclusive publications without an arXiv ID. Requests use no credentials or referrer. arXiv receives ordinary connection information such as IP addresses and may retain logs under its own policies. External citation navigation opens the destination website in a new browser tab, subject to that site's privacy practices. When the native reference card provides a Google Scholar search, clicking the citation may open that search containing the publicly displayed bibliography entry; Google receives the search query and ordinary connection information under its own privacy policy.

The extension reads PDF text and link geometry locally. Right-click highlighting uses the alphaXiv page's own selection and note controls. AlphaXiv handles account authentication and annotation persistence; the extension does not send highlight text to arXiv, invoke a private annotation API, or store highlights independently.

## Storage and controls

The reference-feature, native-highlight and compact-reader layout settings are stored locally. The compact layout only changes local page styling and does not transmit data. Paper HTML, figure data and title lookup results are temporarily cached in memory. An in-memory reference to an in-flight highlight range prevents rapid repeat saves for up to two seconds, and is released when the native mark appears or deletion is observed; it is not persisted or sent to arXiv. Disable the reference-feature setting in the popup to stop new extension-initiated arXiv requests; requests already in progress may finish. Disable highlighting independently in the popup. Uninstalling removes the extension and local settings, not notes already saved by alphaXiv.

## Permissions

Storage is used for settings. Content scripts run on alphaXiv. Host access to arxiv.org and export.arxiv.org is used for previews and citation lookup. Firefox declares browsing activity and website content transmission because the public paper ID and cited title can leave the browser. Firefox 142+ supports the built-in consent prompt; the popup additionally controls actual reference-feature use.

Questions or issues: https://github.com/davidenitti/IperPaperBrowser/issues
