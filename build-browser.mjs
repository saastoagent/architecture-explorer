import {copyFile, mkdir, readdir, readFile, writeFile} from "node:fs/promises"
import {createHash} from "node:crypto"

const web = "archview/web/"
const out = "dist/"
await mkdir(out+"toml", {recursive:true})
await copyFile("LICENSE",out+"LICENSE.txt")
async function copy(dir, names, prefix="") {
  for (const name of names) await copyFile(dir+name, out+prefix+name)
}
await copy(web, ["style.css","start.css","start.js","hierarchy.js"])
await copy(web+"browser/", ["worker.js","analysis.js","sources.js"])

// Build from the leaf up so a changed module also invalidates its importers.
async function linkViewer(source, destination, dependency) {
  const bytes = await readFile(out+dependency)
  const version = createHash("sha256").update(bytes).digest("hex").slice(0,16)
  const text = await readFile(web+source,"utf8")
  const reference = '"./'+dependency+'"'
  if (!text.includes(reference)) throw Error(source+" no longer references "+dependency)
  await writeFile(out+destination,text.replace(reference,'"./'+dependency+'?v='+version+'"'))
}
await linkViewer("explorer.js","explorer.js","hierarchy.js")
await linkViewer("index.html","viewer.html","explorer.js")
await linkViewer("browser/home.js","home.js","viewer.html")
await linkViewer("start.html","index.html","home.js")
const modules = "node_modules/"
await copy(modules+"web-tree-sitter/", ["web-tree-sitter.js","web-tree-sitter.wasm"])
for (const lang of ["python","javascript","typescript","tsx","go","java","c-sharp","rust"]) {
  await copy(modules+"@vscode/tree-sitter-wasm/wasm/", ["tree-sitter-"+lang+".wasm"])
}
const toml=modules+"smol-toml/dist/"
await copy(toml,(await readdir(toml)).filter(name=>name.endsWith(".js")),"toml/")
for (const pkg of ["web-tree-sitter","@vscode/tree-sitter-wasm","smol-toml"]) {
  await copyFile(modules+pkg+"/LICENSE",out+pkg.split("/").pop()+"-LICENSE.txt")
}
