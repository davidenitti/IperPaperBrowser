# Changelog

## 0.2.17 beta

- Extend compact mode to abstract and overview paper routes. Use the same 132 × 26px native Abstract/Paper switch in both views and align it to the shared workspace center and top. Compact the abstract top header when its three-part layout is recognized; leave the abstract content and other pages unchanged.

## 0.2.16 beta

- Compact the observed desktop PDF toolbar from 44px to 30px, with smaller icons, controls and Abstract/Paper switch. Hide the verified decorative gradient immediately below the toolbar using its exact class selector. Preserve PDF artwork and native controls; the existing compact-reader toggle restores the original layout.

## 0.2.15 beta

- Add an optional compact desktop PDF reader layout (enabled by default): narrow the collapsed navigation rail without changing icon sizes, remove outer viewer margins and borders, and enlarge the PDF scrollbars. Keep PDF content geometry and the native toolbar unchanged. Restore native layout via the popup toggle.

## 0.2.14 beta

- Resolve unnumbered author–year native citation cards, including links that cover the author names while the year is in adjacent PDF text. Verify the bibliography author prefix and publication year before using the native Scholar URL or reconstructing its query. Keep ambiguous references unresolved.

## 0.2.13 beta

- Generalize highlight normalization to supported solid RGB colors. Compute an opaque pastel against white using 80% of the original effective alpha (25% becomes 20%), and apply layer-level multiply blending. Preserve native color and annotation data; different colors follow native drawing order. Unsupported layers are left unchanged.

## 0.2.12 beta

- Normalize verified gold paths individually within native highlight layers, including mixed-color layers and equivalent split-alpha paint. Preserve other path fills, ignore hidden marks, and retain multiply blending on the shared layer.
- Release the in-flight highlight reservation when native geometry appears or a native deletion is observed; reduce the fallback timeout to two seconds. Deleted highlights can be recreated without a stale 15-second reservation.

## 0.2.11 beta

- Replace the previous group-opacity correction with the live-tested opaque light yellow (`#FFF5BF`) and layer-level multiply blending for uniform native gold highlights. Package the CSS as a content stylesheet, recognize the actual SVG layer by its native classes, and leave mixed or other highlight colors unchanged. No annotation geometry, persistence or permissions change.

## 0.2.10 beta

- Composite uniform-color native alphaXiv SVG highlight layers at group opacity to avoid dark overlap bands without changing annotations. Leave mixed or unsupported paint layers untouched.
- Detect actual filled SVG geometry at the center of selected text, rather than blocking on multi-line bounding boxes or thin overlap strips. Preserve the recent-save guard and native annotation controls.
- Isolate numbered section headings, common section titles and larger standalone titles from adjacent prose. Enable the native highlight controls on alphaXiv-exclusive PDF readers as well.

## 0.2.9 beta

- Improve right-click sentence selection across fragmented PDF text lines, italic text and citations. Use complete visual line bounds for wrap detection and avoid merging adjacent sentences when PDF spans omit whitespace. Preserve pre-existing manual selections, native saving and duplicate-highlight checks.

## 0.2.8 beta

- Fix citation navigation from alphaXiv-exclusive publications by separating validated reader identity from arXiv network identity. Open identifiable native destinations in a new tab; reject arXiv requests for custom reader IDs and keep unresolved native actions intact. Block same-paper destinations for custom IDs as well.

## 0.2.7 beta

- Accept alphaXiv-hosted papers with custom publication identifiers, including the OpenAI ETH preprint. Resolve root-relative native card links and explicit URL attributes on native buttons, and preserve the validated native URL rather than rewriting it to a different paper route. Keep the current reading tab unchanged.
- Improve citation card detection inside reader page containers and prefer captured native destinations over fallback lookups.

## 0.2.6 beta

- Prioritize identifiable native citation-card destinations, including Google Scholar. Support compact author/year labels such as Coo88; for a verified native search button without an href, reconstruct the search query from its matched bibliography text. Preserve the current reading tab.
- Document user-initiated Scholar navigation in the privacy policy.

## 0.2.5 beta

- Recognize facts and remarks, including their numbered HTML statements. Recover the PDF Lemma 1.1 / HTML Fact 1.1 label mismatch in arXiv:2611.11832 when the number uniquely identifies an explicitly linked Fact. Display the actual statement label; refuse ambiguous matches.

## 0.2.4 beta

- Fall back to the currently rendered PDF for mathematical statements when matching arXiv HTML or the structured target is unavailable. Require a unique heading and a recognizable end boundary, including across adjacent rendered pages; do not silently substitute older HTML revisions.

## 0.2.3 beta

- Support linked theorems, lemmas, propositions, corollaries and definitions, including section-style numbering such as Theorem 4.2 in arXiv:2605.26647. Preserve statement text, lists and mathematical notation without including the proof or adjacent section.

## 0.2.2 beta

- Resolve figure assets against the exact same-paper revision identified by HTML metadata or the printed arXiv header (including HiT Figure 4).
- Bound each direct artwork decode attempt so a stalled image can fall back to the background loader sooner. Accept linked image sources when safe.

## 0.2.1 beta

- Restored default-enabled reference previews and HTML prefetching; existing explicit opt-outs remain respected.
- Block duplicate highlight creation across the entire selected range, including detected pointer-transparent colored overlays and rapid repeated saves.
- Updated privacy and reviewer documentation; retained Firefox data declarations.

## 0.2.0 beta

- Opt-in on-demand arXiv requests and accurate Firefox data declarations.
- Firefox minimum version raised to 142 for built-in consent.
- Citation failure notice and native navigation retry.
- Simplified native note creation; removed unsafe automatic deletion and obsolete icon calibration.
- All Node unit tests in the Firefox build workflow.
- Updated README and privacy policy.
- Added browser toolbar and store icons.
