import test from "node:test"
import assert from "node:assert/strict"
import {readFile} from "node:fs/promises"
import {createHash} from "node:crypto"
import {analyze} from "../dist/analysis.js"
import {configuration} from "../dist/sources.js"
import {sourceTree,visibleTree,displayLinks,autoNodes,autoLinks} from "../dist/hierarchy.js"

test("each viewer dependency has a URL tied to the built file it loads", async()=>{
  const chain=["index.html","home.js","viewer.html","explorer.js","hierarchy.js"]
  for (const [i,parent] of chain.slice(0,-1).entries()) {
    const child=chain[i+1]
    const bytes=await readFile(new URL("../dist/"+child,import.meta.url))
    const revision=createHash("sha256").update(bytes).digest("hex").slice(0,16)
    const source=await readFile(new URL("../dist/"+parent,import.meta.url),"utf8")
    assert.ok(source.includes('"./'+child+'?v='+revision+'"'),parent+" must request the current "+child)
  }
})

test("automatic slider targets follow canvas area, zoom steps and project size",()=>{
  assert.equal(autoNodes(360,480,1),25)
  assert.equal(autoNodes(1200,750,1.35),50)
  assert.equal(autoNodes(1200,750,1.5),100)
  assert.equal(autoNodes(1200,750,2),200)
  assert.equal(autoLinks(250),100)
  assert.equal(autoLinks(251),50)
})

test("a node target folds whole branches and retains their link counts",()=>{
  const files={"app/a.py":"","app/b.py":"","app/c.py":"","lib/d.py":"","lib/e.py":""}
  const groups=Object.fromEntries(Object.keys(files).map(f=>[f,Array(2).fill(f.split("/")[0])]))
  const blocks=Object.fromEntries(Object.keys(files).map(f=>[f,[]]))
  const tree=sourceTree({files,groups,blocks})
  const edges=["a","b","c"].map(id=>["app/"+id+".py","","lib/d.py","","calls","INFERRED"])
  const folded=visibleTree(tree,3,new Map(),edges,2)
  assert.equal(folded.leaves.length,2)
  assert.equal(folded.endpoint("app/a.py","").item.name,"app")
  assert.equal([...folded.pairs.values()][0].total,3)
  assert.equal(visibleTree(tree,3,new Map([["group:app",true]]),edges,2).leaves.length,4)
  assert.equal(visibleTree(tree,3,new Map(),edges,Infinity).leaves.length,5)
})

test("link controls rank aggregated pairs, isolate neighbors and leave the graph intact",()=>{
  const pairs=[{source:1,target:2,total:1},{source:2,target:3,total:5},{source:1,target:4,total:2}]
  assert.deepEqual(displayLinks(pairs,1),[pairs[1]])
  assert.deepEqual(displayLinks(pairs,"focus",1),[pairs[0],pairs[2]])
  assert.deepEqual(displayLinks(pairs,"focus"),[])
  assert.deepEqual(displayLinks(pairs,0),[])
  assert.equal(displayLinks(pairs,Infinity).length,3)
  assert.equal(pairs[0].total,1)
})

test("qualified calls, imports, duplicate names and syntax errors",async ()=>{
  const data=await analyze({
    "src/client.py":"from .helper import send as transmit\nclass Client:\n    def get(self): return self.request()\n    def request(self): return transmit()\n",
    "src/helper.py":"def send(): pass\n",
    "other.py":"def send(): pass\n",
    "broken.py":"def broken("
  })
  assert.deepEqual(data.blocks["src/client.py"].map(b=>b.slice(0,3)),[["Client",2,4],["Client.get",3,3],["Client.request",4,4]])
  assert.ok(data.errors["broken.py"])
  assert.deepEqual(data.edges.filter(e=>e[4]==="calls").map(e=>e.slice(0,4)).sort(),[
    ["src/client.py","Client.get","src/client.py","Client.request"],
    ["src/client.py","Client.request","src/helper.py","send"]
  ])
})

test("longest layer wins and invalid config fails",()=>{
  const config=configuration('exclude=["tests"]\n[layers]\nCode="src"\nLib="src/lib"')
  assert.deepEqual(config.group("src/lib/a.ts"),["Lib","src/lib"])
  assert.ok(!config.includes("tests/sub/a.ts"))
  assert.throws(()=>configuration('exclude=["../bad"]'))
  assert.throws(()=>configuration('exclude="docs"'))
})

test("nested duplicate ranges and calls through package exports",async()=>{
  const data=await analyze({
    "src/lib/__init__.py":"from .api import run as go\n",
    "src/lib/api.py":"def run(): pass\n",
    "main.py":"import lib\nclass A:\n    def f(self): pass\nclass A:\n    def f(self): lib.go()\n"
  })
  assert.deepEqual(data.blocks["main.py"].at(-1).slice(0,3),["A.f (line 5)",5,5])
  assert.ok(data.edges.some(e=>e[1]==="A.f (line 5)" && e[2]==="src/lib/api.py" && e[3]==="run"))
})

test("a local call in each non-Python grammar and an aliased JS import",async()=>{
  const files={
    "module.js":"export function load(){}",
    "main.jsx":"import {load as run} from './module.js'; function read(){run()}",
    "app.ts":"function run(){} const read = () => run()",
    "app.tsx":"const run=()=> <b/>; function read(){return run()}",
    "app.go":"package main\nfunc run(){}\nfunc read(){run()}\n",
    "app.java":"class A {void run(){} void read(){run();}}",
    "app.cs":"class A {void run(){} void read(){this.run();}}",
    "app.rs":"fn run(){} fn read(){run();}"
  }
  const data=await analyze(files)
  assert.deepEqual(data.errors,{})
  for(const file of Object.keys(files).slice(1)){
    assert.ok(data.edges.some(e=>e[0]===file && e[1].endsWith("read") && e[4]==="calls" &&
      e[3].endsWith(file==="main.jsx"?"load":"run")),file)
  }
})
