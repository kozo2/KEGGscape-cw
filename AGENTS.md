# AGENTS.md

Context for coding agents working in this app. Everything below is true of any
Cytoscape Web app; add what is particular to this one.

## What this is

A Cytoscape Web app, loaded into the host at runtime through Module Federation.
It is not a standalone page: `index.html` exists only because a Vite build needs
an HTML entry, and the host never loads it.

## Recipes

Before you write code that calls a `cyweb/*` API, look for a recipe in the
Cytoscape Web App Cookbook:

https://cytoscape.org/cytoscape-web-app-examples/llms.txt

It lists each recipe under the words people use for the task, and links its
source. Each recipe compiles against the published API types and passed a case
in a running Cytoscape Web. Read "Using a recipe", linked at the top, first.
The API reference and the developer guides are linked at the end.
`llms-full.txt`, next to it, holds the full text of every recipe.

The header of `llms.txt` names the `@cytoscape-web/api-types` version the recipes
were checked against. If this project's `package.json` pins a different one,
check each call against the installed types.

## See it running

The dev server keeps running and prints an install link. The user opens the link
and confirms. If Cytoscape Web answers on `http://localhost:5500` (started with
`npm run dev` in a checkout of https://github.com/cytoscape/cytoscape-web), the
app installs into that one:

```bash
npm run dev
```

If not, use the shared development host. The user then needs no Cytoscape Web of
their own:

```bash
npx cross-env CYWEB_DEV_HOST=https://dev1.ndexbio.org/cytoscape npm run dev
```

There, the browser asks whether dev1.ndexbio.org may "access other apps and
services on this device". That is this dev server: tell the user to click
**Allow**. After **Block**, the install fails with "Failed to fetch" until they
reset the permission, from the icon at the left of the address bar.

After a change, reload the host's page: there is no hot reload inside the host.
https://web.cytoscape.org does not install an app from localhost.

- **The server usually stops with your session.** When the user comes back and
  the app does not load, start the server again and ask them to reload the page.
  The app is still installed.
- **"Port … is already in use"** usually means that another app's server is
  running. Give this app another `cyweb.port` in `package.json`. If it was
  installed before, the user first uninstalls it under **Apps → Manage Apps...**:
  the host keeps the address of an installed app.
- **The warning that `@emotion/styled` "is not installed locally" is harmless.**
  The host provides the package. Leave the dependencies as they are.

## Hand it over

The user may be a researcher who does not write code. Run the commands yourself,
and say in plain words what changed and how to try it:

1. Open the install link and click **Install**. If the app is installed already,
   reload the page instead.
2. Open a network. **Data → Open Sample Networks** has a few.
3. Go to the feature. A panel is on the right side, which is closed at first and
   after each reload: the small arrow at the top right of the network opens it.
   An `apps-menu` entry is under **Apps**.

Then say what you checked, and what you did not. The checks below do not open the
app in Cytoscape Web. If you did not try it there, say so, and give the user one
thing to try, with the result they should see.

## Trust boundary — say this out loud before you publish

This app runs in the HOST's browser context: same origin, DOM, storage and
network identity. There is no sandbox, no capability restriction and no
signature verification. An app can read the user's credentials.

That cuts both ways. Install only apps you trust — and understand that asking
someone to install YOURS asks the same of them.

## Rules that are not obvious

- **Every `cyweb/*` API returns `ApiResult<T>`.** Check `result.success` before
  reading `result.data`; the API never throws across the boundary.
- **Identity lives in `package.json`**, in the `cyweb` block, and reaches the code
  through `virtual:cyweb-app-meta`. Never `import packageJson from
  '../package.json'` — that bundles the whole file into the browser.
- **Do not edit `vite.config.ts` beyond the options `defineCyWebApp` takes.** The
  federation wiring it sets up fails in ways that are hard to read, and the
  config owns those fields; touching one fails the build with the path named.
- **Import MUI from the root barrel** — `import { Box } from '@mui/material'`,
  never `'@mui/material/Box'`. The subpath form bundles a second copy of MUI
  instead of using the host's, and the build gate will stop you.
- **Panels and menu items are declared** in `resources`, not registered by hand.
  A panel is a component — use `lazy(() => import(...))` so it loads on demand.
  An `apps-menu` entry is plain data: `label` plus `onClick(apis)`, no
  component. The host renders the row itself and rejects a `component` there
  with APP9; put any UI behind it in `apis.dialog.open(...)`. The other slots
  are `layout-algorithm`, `search-bar` and `modal-launcher`.
- **Load a component that uses a `cyweb/*` hook with `lazy`,** in a dialog as in
  a panel. Those modules exist only in a running host, so with a plain import
  `npm test` fails: "Cannot find package 'cyweb/...'". A dialog can also do
  without the hook: pass it the `apis` that `onClick` received.
- **`unmount()` cleans up only what you added manually** — event listeners,
  timers. Resources and context menu items are the host's to clean up.

## Checks

```bash
npm run typecheck
npm test
npm run build && npx cyweb-app verify
```

## Package it for the App Store

`npm run build:zip` checks the build, and writes `<id>-<version>.zip` next to
`package.json`. It names each publication field that `package.json` lacks, such
as `author`, `license` and `repository`. Ask the user for them; do not make them
up.

Submitting is the user's step, because it takes their account. At
https://apps.cytoscape.org/submit/select_platform they choose **Cytoscape Web -
Bundle**, sign in with a Google account and upload the zip.

## This app

A port of https://github.com/idekerlab/KEGGscape. README.md maps each file to
its Java original and lists the intended differences. Keep the `KEGG_*` column
names: users' tables and tutorials depend on them. The app cannot fetch from
rest.kegg.jp, which sends no CORS header; do not add a proxy.
