# Architecture Explorer

**[Open Explorer](https://saastoagent.github.io/architecture-explorer/)** · **[Try a demo](https://saastoagent.github.io/architecture-explorer/?demo=requests)** with [Requests](https://github.com/psf/requests)

No installation required. The demo opens the latest code from Requests’ default branch. Click **Home** to explore your own project.

Explore a local folder or public GitHub repository as an interactive 2D map. Zoom from folders to methods, read the source behind a symbol and follow its incoming and outgoing links. **Analysis runs in your browser.** Local source stays in your tab. Explorer never starts the project or calls an AI model.

## Copy this prompt to get started

Paste this into a coding agent with terminal access, or [run the commands yourself](#run-locally).

```text
Set up the browser version of Architecture Explorer. Clone
https://github.com/saastoagent/architecture-explorer.git into a separate
folder outside my project. Leave my project untouched.

In the Explorer checkout, use Node.js 22 or newer to run
npm ci --ignore-scripts and npm run build. Serve only dist/ on
127.0.0.1 using a free port, preferably 9189. Follow the README's
static server example. Leave the server running.

Open the URL and check that the project picker shows Local folder
and GitHub URL. Give me the URL, tell me how to choose my folder
or a public GitHub repository, and explain how to stop the server.
If a step fails or you can't verify the page, tell me what happened.
```

![Requests 2.32.5 in the browser overview with 36 files and 90 links between files](docs/requests-map.png)

## Run locally

Build with Git, Node.js 22 or newer and npm. The app is entirely static. Serve the built files with any HTTP server that supports JavaScript modules and WebAssembly. The last command below uses the static file server bundled with Python 3.

```sh
git clone https://github.com/saastoagent/architecture-explorer.git
cd architecture-explorer
npm ci --ignore-scripts
npm run build
python -m http.server 9189 --bind 127.0.0.1 --directory dist
```

Open [http://127.0.0.1:9189/](http://127.0.0.1:9189/). Keep the terminal open and press **Ctrl+C** to stop the server. Only `dist/` is needed at runtime. It contains the viewer, analysis worker, language grammars and license notices.

## Open a project

### Public GitHub repository

1. Choose **GitHub URL** and paste `https://github.com/pallets/flask`. Use the repository root URL without a branch or subfolder.
2. Click **Open project**. Explorer reads the default branch and fetches supported files directly from GitHub at one commit.
3. Search for `Flask.full_dispatch_request` and press **Enter**. Choose **View links** and follow `Flask.dispatch_request`. Use **GitHub** to see the source at the indexed commit.

GitHub mode uses anonymous requests. The limits are 5,000 supported files and 64 MiB of source. A truncated tree, rate limit or failed download stops the scan. For a large or private repository, open a local folder.

### Local folder

1. Choose **Local folder → Browse** and select the project root or one package.
2. Confirm the browser's folder access prompt, then click **Open project**. The browser reads the selected files locally.
3. Click a file on the map or search for a class, function or method.

Explorer skips hidden paths and common dependency and build folders. **It does not apply `.gitignore`.** Select only folders you want the page to read.

Both options create a snapshot. Use **Home** to return to the picker, then choose the folder or URL again to refresh. You can also return to the current map or choose **New session** to discard it. Reloading clears the map.

## Read the map

**Overview** groups the project into folders and files. Each line combines all relationships between two visible nodes in either direction. Zooming in can split one line into several. **Connections** shows the callers, imports and other references for a selection. Dashed lines indicate inferred relationships.

| Action | Control |
| --- | --- |
| Pan | Drag the map or use the arrow keys while the map has focus. |
| Zoom | Scroll or use **+** and **−**. Choose a fixed detail level to stop automatic switching. |
| Expand or collapse | Click a group label or the **+** or **−** beside a node. |
| Reset the view | **Fit all** restores the camera and automatic expansion. |
| Inspect a symbol | Search and press **Enter**, then select **View links**. Use **Back** to retrace your steps. |
| Return to the map | In the **Explore** menu, choose **Overview**. |

### Explore a large project

Both sliders start on **Auto**. The numbers above them show the current target and limit. The footer shows how many nodes and links the map actually draws. Drag either slider or use the arrow keys to set a value. Click its **Auto** button to reset it. Search and **View links** still use the full index.

- **Nodes** on Auto targets 25 nodes per 500,000 pixels of map area at normal zoom, rounded to the nearest 25 with a minimum of 25. The target doubles at each zoom threshold (about 1.4×, 2×, 2.8×, 4× and 5.7×). Folders expand as a unit, so fewer nodes may fit. Top-level groups and manually expanded branches can exceed the target.
- **Links** shows the strongest connections first, ranked by the number of relationships each line represents. Auto allows up to **100** lines for projects with 250 files or fewer and **50** for larger projects.
- Slide **Links** to **0** to hide lines. Toggle **Focus** to see only connections to the node you hover over or select.
- Slide either control all the way right for **All** at the current detail level. Rendering every line on a large project can slow the browser.

### Reproduce the screenshot with Requests

From the Explorer checkout, clone [Requests 2.32.5](https://github.com/psf/requests/tree/v2.32.5) into a sibling folder. You don't need to install Requests.

```sh
git clone --depth 1 --branch v2.32.5 https://github.com/psf/requests.git ../requests-2.32.5
```

1. Open the `requests-2.32.5` folder. Choose **Files** and slide both controls to **All** to see **36 files, 755 symbols and 90 file-to-file links**.
2. Search for `Session.request` and press **Enter** to read [sessions.py, lines 500–591](https://github.com/psf/requests/blob/v2.32.5/src/requests/sessions.py#L500-L591).
3. Click **View links**. Find `Session.get` and `Session.post` under **Incoming**.
4. Under **Outgoing**, choose [`Session.prepare_request`](https://github.com/psf/requests/blob/v2.32.5/src/requests/sessions.py#L457-L498). Click **Back**, then follow `Session.send`. Choose **Full file** for context.

## Customize the groups

Each top-level directory forms a group. Files directly under the project root appear in **Root files**. To change the grouping or exclude paths, put an `archview.toml` file at the project root and reopen the project.

```toml
exclude = ["docs", "setup.py"]

[layers]
"HTTP client" = "src/requests"
"Test suite" = "tests"
"Test server" = "tests/testserver"
```

Paths are exact and relative to the inspected root. The longest matching directory wins, so the test server gets its own group. Exclusions remove files from the index. Layer names affect presentation only.

## Language support and limitations

The browser reads UTF-8 source in Python, JavaScript, JSX, TypeScript, TSX, Go, Rust, Java and C#. Supported declarations vary by language. Files with syntax errors remain readable.

The analyzer follows local calls, explicit Python and JavaScript/TypeScript imports and some re-exports. It can miss cross-file links in other languages, indirect calls and dynamic dispatch. Inferred links can be wrong. Links do not establish execution order.

## Development

Run `npm test` to rebuild and check map density, symbol ranges, calls, imports and configuration.

The [browser analyzer](archview/web/browser/analysis.js) uses [Web Tree-sitter 0.27.3](https://github.com/tree-sitter/tree-sitter/tree/master/lib/binding_web) and [Microsoft's grammar bundle 0.3.1](https://github.com/microsoft/vscode-tree-sitter-wasm) (both MIT). The [source reader](archview/web/browser/sources.js) uses [smol-toml 1.9.1](https://github.com/squirrelchat/smol-toml) (BSD-3-Clause).

[Static build](build-browser.mjs) · [Hierarchy](archview/web/hierarchy.js) · [Viewer](archview/web/explorer.js) · [Dependencies](package.json)
