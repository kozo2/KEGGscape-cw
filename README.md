# KEGGscape for Cytoscape Web

Import [KEGG](https://www.kegg.jp/) pathways into
[Cytoscape Web](https://web.cytoscape.org), laid out and colored as KEGG draws
them. This is the Cytoscape Web version of the Cytoscape Desktop app
[KEGGscape](https://github.com/idekerlab/KEGGscape).

If you use KEGGscape in your research, please cite
[KEGGscape: a Cytoscape app for pathway data integration](http://www.ncbi.nlm.nih.gov/pmc/articles/PMC4141640/)
(Nishida K, Ono K, Kanaya S, Takahashi K. F1000Res. 2014;3:144).

## Use

1. Choose **Apps → Import KEGG Pathway (KGML)...**
2. Drop one or more KGML files on the dialog, or choose them. No file yet?
   Type a pathway ID such as `eco00020`, click **Open KGML**, and save the page
   that opens as an `.xml` file.

Right-click a node for:

- **KEGG: View details in web browser**: its page at KEGG.
- **KEGG: Import this linked pathway...**: the import dialog, filled in for the
  pathway that a rounded map node stands for.

## Differences from the desktop app

- **KEGG files are not downloaded for you.** KEGG's server does not let web
  pages read its files (it sends no CORS header), so saving the file is a step
  of your own.
- **Groups are boxes, not Cytoscape groups**, which Cytoscape Web lacks. The
  column `KEGG_GROUP_MEMBERS` lists a group's members.
- Position and size columns (`KEGG_NODE_X`, `KEGG_NODE_WIDTH`, ...) are numbers
  instead of text. The other columns keep their names and values.
- The map 01120 (microbial metabolism in diverse environments) is drawn as a
  global map, like 01100 and 01110.
- Linked pathways show their whole name, not only the part before a comma.
- Indirect effects are always dashed. Line style and arrow come from the new
  columns `KEGG_EDGE_LINE_STYLE` and `KEGG_EDGE_ARROW`.
- There is no REST endpoint for automation.

## Develop

Needs Node.js 24 or newer.

```bash
npm install
npm run typecheck && npm test && npm run build && npm run verify
npx cross-env CYWEB_DEV_HOST=https://dev1.ndexbio.org/cytoscape npm run dev
```

The last command prints a link that installs the app into a shared development
Cytoscape Web. When the browser asks, allow access to this device. After a
change, reload the page.

| File | What it does |
|---|---|
| `src/kgml/parseKgml.ts` | KGML text to objects |
| `src/kgml/mapPathway.ts` | Objects to nodes, edges and columns (`KGMLMapper.java`) |
| `src/kgml/keggStyle.ts` | The two visual styles (`KGMLVisualStyleBuilder.java`) |
| `src/kgml/buildCx2.ts` | Everything to a CX2 network |
| `src/ImportDialog.tsx`, `src/contextMenus.ts` | The user interface |

`src/data/compoundNames.json` and the test files come from KEGGscape.
