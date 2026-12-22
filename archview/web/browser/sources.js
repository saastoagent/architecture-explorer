import {parse} from "./toml/index.js"

const languages = {
  py:"python", js:"javascript", jsx:"javascript", mjs:"javascript",
  ts:"typescript", mts:"typescript", cts:"typescript", tsx:"tsx",
  go:"go", java:"java", cs:"c-sharp", rs:"rust"
}
const ignored = new Set(["node_modules","vendor","__pycache__","venv","env","dist",
  "build","coverage","target","out","bin","obj","site-packages","bower_components"])
export function language(file) {
  const extension = /\.([^.\/]+)$/.exec(file)?.[1]
  return Object.hasOwn(languages,extension) ? languages[extension] : null
}

function relative(path) {
  if (typeof path !== "string" || /^[/\\]|:/.test(path)) throw Error("Expected a project-relative path")
  const parts = path.split(/[/\\]/).filter(p=>p && p!==".")
  if (!parts.length || parts.includes("..")) throw Error("Invalid project path: "+path)
  return parts.join("/")
}
export function configuration(text) {
  const settings = parse(text)
  const {exclude=[],layers={}} = settings
  if (Object.keys(settings).some(k=>!["exclude","layers"].includes(k)) ||
      !Array.isArray(exclude) || Object.prototype.toString.call(layers)!=="[object Object]") {
    throw Error("Expected [layers] and optional exclude list in archview.toml")
  }
  const excluded = new Set(exclude.map(relative)), labels = new Map()
  for (const [label,path] of Object.entries(layers)) {
    const prefix = relative(path)
    if (!label.trim() || labels.has(prefix)) throw Error("Each layer needs a distinct folder and nonempty label")
    labels.set(prefix,label)
  }
  return {
    includes(path) {
      const parts = path.split("/")
      return language(path) && !/\.min\.m?js$/.test(path) &&
        !parts.some((p,i)=>p.startsWith(".") || ignored.has(p) || excluded.has(parts.slice(0,i+1).join("/")))
    },
    group(path) {
      const dirs = path.split("/").slice(0,-1)
      while (dirs.length) {
        const base = dirs.join("/")
        if (labels.has(base)) return [labels.get(base),base]
        if (dirs.length===1) return [base,base]
        dirs.pop()
      }
      return ["Root files",""]
    }
  }
}

async function get(url) {
  const response = await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer"})
  if (!response.ok) throw Error("GitHub returned "+response.status+" for "+url)
  return response
}

async function repository(url) {
  const match = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)\/?$/i.exec(url)
  if (!match || match.slice(1).some(p=>/^\.+$/.test(p))) throw Error("Enter a public GitHub repository URL, without a branch or subfolder.")
  const repo = match[2].replace(/\.git$/i,"")
  if (!repo || /^\.+$/.test(repo)) throw Error("Invalid GitHub repository name.")
  const github = match[1]+"/"+repo
  const tree = await (await get("https://api.github.com/repos/"+github+"/git/trees/HEAD?recursive=1")).json()
  if (tree.truncated) throw Error("GitHub returned a partial file tree. Choose a local subfolder.")
  const entries = tree.tree.filter(item=>item.type==="blob" && item.mode!=="120000").map(({path,size})=>{
    if (relative(path)!==path) throw Error("Invalid repository path")
    const raw = "https://raw.githubusercontent.com/"+github+"/"+tree.sha+"/"+path.split("/").map(encodeURIComponent).join("/")
    return {path,size,read:async()=> (await get(raw)).arrayBuffer()}
  })
  return {name:github,github,commit:tree.sha,entries}
}

export async function readSources(input,progress) {
  const {name,github,commit,entries} = input.files ? {
    name:input.files[0].webkitRelativePath.split("/")[0],
    entries:Array.from(input.files,file=>({
      path:file.webkitRelativePath.split("/").slice(1).join("/"),
      size:file.size,read:()=>file.arrayBuffer()
    }))
  } : await repository(input.url)
  const decoder = new TextDecoder("utf-8",{fatal:true})
  const config = entries.find(e=>e.path==="archview.toml")
  if (github && config?.size>64*1024*1024) throw Error("Configuration exceeds 64 MiB")
  const rules = configuration(config ? decoder.decode(await config.read()) : "")
  const sources = entries.filter(e=>rules.includes(e.path)).sort((a,b)=>a.path<b.path ? -1 : a.path>b.path ? 1 : 0)
  if (!sources.length) throw Error("No supported source files found. Choose another project.")
  if (github && (sources.length>5000 || sources.reduce((n,e)=>n+e.size,0)>64*1024*1024)) {
    throw Error("Repository exceeds 5,000 files or 64 MiB of source. Choose a local subfolder.")
  }
  let next = 0, done = 0
  const files = {}, groups = {}
  for (const {path} of sources) {
    files[path] = undefined
    groups[path] = rules.group(path)
  }
  async function read() {
    while (next<sources.length) {
      const {path,read} = sources[next++]
      try {
        files[path] = decoder.decode(await read()).replace(/\r\n?/g,"\n")
      } catch (e) { throw Error(path+": "+e.message) }
      progress("Reading "+(++done)+" / "+sources.length)
    }
  }
  await Promise.all(Array.from({length:Math.min(8,sources.length)},read))
  return {name,github,commit,files,groups,revision:commit ? commit.slice(0,12) : "local"}
}
