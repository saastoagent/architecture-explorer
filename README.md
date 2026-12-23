# Architecture Explorer

Explore a local folder or public GitHub repository as an interactive map. Zoom from folders to methods, read the source and follow calls and imports across files.

**[Open Explorer](https://saastoagent.github.io/architecture-explorer/)** · **[Try a demo](https://saastoagent.github.io/architecture-explorer/?demo=requests)**

No installation, account or API key required. Analysis runs in your browser. Local files stay in your tab. Explorer never runs your code or calls an AI model.

![Requests 2.32.5 grouped by folder, with links between files](docs/requests-map.png)

*The screenshot shows [Requests 2.32.5](https://github.com/psf/requests/tree/v2.32.5). The [live demo](https://saastoagent.github.io/architecture-explorer/?demo=requests) reads the latest commit on the default branch, so counts and layout can change.*

## Get started

[Open Explorer](https://saastoagent.github.io/architecture-explorer/) and choose a source. If you’re in the demo, click **Home** first.

- **Local folder** — Click **Browse**, select a project or package, confirm folder access and click **Open project**. Explorer skips hidden paths and common dependency and build folders. **It does not apply `.gitignore`.**
- **GitHub URL** — Paste a public repository URL such as `https://github.com/pallets/flask` and click **Open project**. Use the repository root without a branch or subfolder. Explorer reads supported files from one commit on the default branch.

**Try it with Flask.** Search for `Flask.full_dispatch_request` and press **Enter**. Click **View links**, then choose `Flask.dispatch_request` under **Outgoing**. Click **GitHub** to see the source at the indexed commit.

Each map is a snapshot. Use **Home** to return to the picker. You can return to the map, reopen the project to refresh it, or choose **New session** to discard it.

## Explore the map

**Overview** groups files by folder. A line combines relationships between two visible nodes in both directions. Zoom in to separate them. A dashed line means all the relationships it represents are inferred.

**Connections** lists **Incoming** and **Outgoing** links for the selected file or symbol. Cards marked **Inferred** show possible relationships that the analyzer could not confirm.

| Action | Control |
| --- | --- |
| Pan and zoom | Drag to pan or use the arrow keys with the map focused. Scroll or click **+** and **−** to zoom. |
| Choose detail | Leave detail on **Auto** to follow zoom, or choose a level such as **Files** or **Methods**. |
| Expand or collapse | Click a group label or the **+** beside a node. |
| Inspect a symbol | Search and press **Enter**, then click **View links**. Use **Back** to retrace your steps. |
| Return to the map | Choose **Overview** from the menu showing **Connections**. |
| Reset the view | **Fit all** resets pan, zoom, detail and expanded groups. It keeps your slider settings. |

### Make a busy map easier to read

Both sliders start on **Auto**. Drag a slider or use its arrow keys to adjust it. Click its **Auto** button to reset it. The footer shows the actual counts. Search and **View links** always use the full index.

- **Nodes** sets a target. Auto shows more as the map gets larger or you zoom in. Folders expand as a unit, so the count can be lower. Top-level groups and manual expansions can exceed the target.
- **Links** limits the number of lines. Connections that combine more relationships appear first. Slide to **0** to hide lines, or choose **Focus** to see only links to the node you hover over or select.
- Slide either control all the way right for **All** at the current detail level. Showing every line on a large project can slow the browser.

<details>
<summary>How Auto calculates the limits</summary>

At normal zoom, the node target is 25 per 500,000 pixels of map area, rounded to the nearest 25 with a minimum of 25. The target doubles at each zoom threshold (about 1.4×, 2×, 2.8×, 4× and 5.7×).

Auto shows up to 100 links for projects with 250 indexed files or fewer and 50 for larger projects.

</details>

## Language support and limitations

The browser reads UTF-8 source in Python, JavaScript, JSX, TypeScript, TSX, Go, Rust, Java and C#. Supported declarations vary by language. Files with syntax errors remain readable.

The analyzer follows local calls, explicit Python and JavaScript/TypeScript imports and some re-exports. It can miss cross-file links in other languages, indirect calls and dynamic dispatch. Inferred links can be wrong. Links do not establish execution order.

GitHub mode uses anonymous requests. The limits are 5,000 supported files and 64 MiB of source. A truncated tree, rate limit or failed download stops the scan. For a large or private repository, open a local folder.

## Run locally (optional)

The [hosted app](https://saastoagent.github.io/architecture-explorer/) can open local folders directly. To serve your own copy, use Git, Node.js 22 or newer and npm. The example uses Python 3 as a static file server.

<details>
<summary>Copy this prompt to get started with a coding agent</summary>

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

</details>

```sh
git clone https://github.com/saastoagent/architecture-explorer.git
cd architecture-explorer
npm ci --ignore-scripts
npm run build
python -m http.server 9189 --bind 127.0.0.1 --directory dist
```

Open [http://127.0.0.1:9189/](http://127.0.0.1:9189/). Keep the terminal open and press **Ctrl+C** to stop the server. Only `dist/` is needed at runtime. It contains the viewer, analysis worker, language grammars and license notices.

<details>
<summary>Reproduce the screenshot with Requests 2.32.5</summary>

From the Explorer checkout, clone [Requests 2.32.5](https://github.com/psf/requests/tree/v2.32.5) into a sibling folder. You don't need to install Requests.

```sh
git clone --depth 1 --branch v2.32.5 https://github.com/psf/requests.git ../requests-2.32.5
```

1. Open the `requests-2.32.5` folder. Choose **Files** and slide both controls to **All** to see **36 files, 755 symbols and 90 file-to-file links**.
2. Search for `Session.request` and press **Enter** to read [sessions.py, lines 500–591](https://github.com/psf/requests/blob/v2.32.5/src/requests/sessions.py#L500-L591).
3. Click **View links**. Find `Session.get` and `Session.post` under **Incoming**.
4. Under **Outgoing**, choose [`Session.prepare_request`](https://github.com/psf/requests/blob/v2.32.5/src/requests/sessions.py#L457-L498). Click **Back**, then follow `Session.send`. Choose **Full file** for context.

</details>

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

## Development

After `npm ci --ignore-scripts`, run `npm test` to rebuild and check viewer caching, map density, symbol ranges, calls, imports and configuration.

The [browser analyzer](archview/web/browser/analysis.js) uses [Web Tree-sitter 0.27.3](https://github.com/tree-sitter/tree-sitter/tree/master/lib/binding_web) and [Microsoft's grammar bundle 0.3.1](https://github.com/microsoft/vscode-tree-sitter-wasm) (both MIT). The [source reader](archview/web/browser/sources.js) uses [smol-toml 1.9.1](https://github.com/squirrelchat/smol-toml) (BSD-3-Clause).

[Static build](build-browser.mjs) · [Hierarchy](archview/web/hierarchy.js) · [Viewer](archview/web/explorer.js) · [Dependencies](package.json)

## License

Architecture Explorer is available under the [MIT License](LICENSE). Third-party dependencies retain their own licenses.
