import {copyFile, mkdir, readdir} from "node:fs/promises"

const web = "archview/web/"
const out = "dist/"
await mkdir(out+"toml", {recursive:true})
async function copy(dir, names, prefix="") {
  for (const name of names) await copyFile(dir+name, out+prefix+name)
}
await copy(web, ["style.css","start.css","start.js","hierarchy.js","explorer.js"])
await copy(web+"browser/", ["home.js","worker.js","analysis.js","sources.js"])
await copyFile(web+"start.html",out+"index.html")
await copyFile(web+"index.html",out+"viewer.html")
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
