import {sourceTree,levelForZoom,visibleTree,displayLinks,tileBranches,autoNodes,autoLinks} from "./hierarchy.js"
const find = id => document.getElementById(id)

function setupTheme() {
  const toggle = find("theme")
  const key = "architecture-explorer.theme"
  const system = matchMedia("(prefers-color-scheme: dark)")
  function render(dark) {
    document.documentElement.dataset.theme = dark ? "dark" : "light"
    toggle.setAttribute("aria-pressed", String(dark))
    toggle.textContent = dark ? "☀" : "☾"
    toggle.title = dark ? "Switch to light mode" : "Switch to dark mode"
  }
  let preference
  try { preference = localStorage.getItem(key) }
  catch (error) { console.warn("Theme storage unavailable", error) }
  render(preference ? preference === "dark" : system.matches)
  system.addEventListener("change", () => { if (!preference) render(system.matches) })
  toggle.addEventListener("click", () => {
    render(document.documentElement.dataset.theme !== "dark")
    preference = document.documentElement.dataset.theme
    try { localStorage.setItem(key, preference) }
    catch (error) { console.warn("Theme applies to this page only", error) }
  })
}
setupTheme()

const owner = file => catalog.groups[file][0]
const shortName = file => file
const colors = new Map()
const shades = new Map()
function decorate(element, group) {
  element.dataset.owner=group
  element.style.setProperty("--tone", "color-mix(in srgb, " + shades.get(group) + " var(--owner-weight, 100%), white)")
}
function palette() {
  const legend=find("legend")
  legend.replaceChildren(find("key"))
  colors.clear()
  shades.clear()
  const base=["#6547c6","#127562","#256cae","#af5d1d","#b14268","#607736"]
  for(const [group] of Object.values(catalog.groups)){
    if(colors.has(group))continue
    const index=colors.size
    colors.set(group, "layer"+index)
    shades.set(group, base[index] || "hsl("+Math.round(index*137.5%360)+" 55% 38%)")
    const tag=create("span",group)
    decorate(tag,group)
    legend.append(tag)
  }
}
const create = (tag,text,style) => {
  const element=document.createElement(tag)
  if(text!==undefined) element.textContent=text
  if(style) element.className=style
  return element
}
function button(text,handler,style){
  const element=create("button",text,style)
  element.onclick=handler
  return element
}
let catalog, current, expanded=false
const stack=[]
const overview="Overview"
const reading=()=>current?.mode===overview
const exact = (item,other) => item.file===other.file && item.symbol===other.symbol
let hierarchy,automaticLinks
const treeOpen=new Map()
function tree(){
  if(!hierarchy)return
  const key=find("search").value.toLowerCase().trim()
  const target=find("tree")
  const scrollTop=target.scrollTop
  target.replaceChildren()
  function add(item,container){
    const {id,file,symbol,name,layer,kind}=item
    const selected=Boolean(file)&&current.file===file&&current.symbol===symbol
    const entry=create("div",undefined,"branch")
    decorate(entry,layer)
    const line=create("div",undefined,"branch-line")
    entry.append(line)
    const children=create("div",undefined,"branch-children")
    const hasChildren=item.children.length>0
    const ancestor=current.file===file&&!!current.symbol&&(!symbol||current.symbol.startsWith(symbol+"."))
    const visible=key?true:treeOpen.get(id)??(!!key||kind==="owner"||kind==="folder"||ancestor)
    if(visible)for(const child of item.children)add(child,children)
    if(key&&!children.childElementCount&&!id.toLowerCase().includes(key))return
    function toggle(){
      treeOpen.set(id,!visible)
      tree()
    }
    if(hasChildren){
      const arrow=button(visible?"▾":"▸",toggle,"twist")
      arrow.setAttribute("aria-label",(visible?"Collapse ":"Expand ")+name)
      arrow.setAttribute("aria-expanded",String(Boolean(visible)))
      line.append(arrow)
    }else line.append(create("span","·","twist"))
    const label=button(name,()=>{
      if(!file){toggle();return}
      select({file,symbol,mode:reading()?overview:"Connections"})
      if(window.innerWidth<=920) document.activeElement.blur()
    },"entry"+(selected?" selected":""))
    label.title=id
    if(!file)label.append(create("small",item.count))
    else{
      label.dataset.source=id
      if(name.toLowerCase()===key||symbol.toLowerCase()===key)label.dataset.exact="yes"
    }
    line.append(label)
    if(visible)entry.append(children)
    container.append(entry)
  }
  for(const item of hierarchy.roots)add(item,target)
  if(key&&!target.childElementCount)target.append(create("p","No matching files or symbols."))
  target.scrollTop=key?0:scrollTop
}
function select(destination,remember=true){
  if(remember && current && (!exact(destination,current)||destination.mode!==current.mode))stack.push(current)
  current=destination
  document.body.classList.toggle("overview",reading())
  document.body.classList.toggle("reading",Boolean(current.file))
  expanded=false
  find("journey").value=current.mode
  find("back").disabled=!stack.length
  tree()
  draw()
  if(current.file){
    inspect()
    if(remember&&reading()&&window.innerWidth<=700)document.querySelector("article").scrollIntoView({block:"start"})
  }
}
function related(direction){
  const records=new Map()
  for(const [origin,from,target,to,relation,confidence] of catalog.edges){
    const [file,symbol,remote,block]=direction==="in"?[target,to,origin,from]:[origin,from,target,to]
    if(file!==current.file || (current.symbol && symbol!==current.symbol)) continue
    if(!current.symbol && remote===current.file)continue
    const destination={file:remote,symbol:block}
    const title=block||shortName(remote)
    const label=(confidence==="INFERRED"?"Inferred · ":"")+relation.replaceAll("_"," ")
    records.set(remote+"#"+block,{...destination,title,label})
  }
  return [...records.values()]
}
const map=find("map")
function node(item){
  const active=exact(item,current)
  const element=button("",()=>select({...item,mode:current.mode}),"node"+(active?" selected":""))
  element.disabled=Boolean(item.missing)
  if(!item.missing)decorate(element,owner(item.file))
  element.setAttribute("aria-pressed",String(active))
  element.append(create("small",item.missing?"Missing symbol":item.label||owner(item.file)),create("b",item.title))
  element.title=item.file+" "+item.symbol
  return element
}
function row(items){
  const element=create("div",undefined,"row")
  element.append(...items.map(node))
  map.append(element)
}
function draw(){
  const savedScroll=map.parentElement.scrollTop
  map.replaceChildren()
  if(reading()){
    graph.render()
    return
  }
  const guide=find("guide")
  if(current.mode==="Connections"){
    const incoming=related("in"),outgoing=related("out")
    for(const [label,list] of [["Incoming",incoming],["Outgoing",outgoing]]){
      if(label==="Outgoing")row([{...current,title:current.symbol||shortName(current.file),label:"Selected"}])
      const group=create("div",undefined,"links")
      group.append(create("strong",label+" · "+list.length))
      for(const item of list)group.append(node(item))
      map.append(group)
    }
    guide.textContent="Browser analysis. Dashed lines show inferred links. Dynamic calls may be missing."
  }
  map.parentElement.scrollTop=savedScroll
}
function inspect(){
  const {file,symbol}=current
  const info=catalog.blocks[file].find(item=>item[0]===symbol)
  decorate(find("path"),owner(file))
  find("path").textContent=file+(info?"   ·   "+info[1]+"–"+info[2]:"")
  find("name").textContent=symbol||file.split("/").pop()
  find("summary").textContent=catalog.errors[file] || info?.[3] || owner(file)+" · "+catalog.blocks[file].length+" symbols"
  const neighbors=find("neighbors")
  neighbors.replaceChildren()
  if(current.mode!=="Connections") neighbors.append(button("View links",()=>select({file,symbol,mode:"Connections"})))
  const picker=find("symbol")
  picker.replaceChildren(new Option("Entire module",""))
  for(const [name,start] of catalog.blocks[file])picker.add(new Option(name+" · "+start,name))
  picker.value=symbol
  if(catalog.github){
    find("editor").textContent="GitHub ↗"
    find("editor").href="https://github.com/"+catalog.github+"/blob/"+catalog.commit+"/"+file.split("/").map(encodeURIComponent).join("/")+(info?"#L"+info[1]:"")
    find("editor").target="_blank"
    find("editor").rel="noreferrer"
  }else find("editor").hidden=true
  source()
}
const tokens=/(#[^\n]*|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:async|await|import|from|return|class|if|else|elif|try|except|def|in|for|is|not|and|or|None|True|False|while|raise|with|as|finally|function|let|const|new|of|export|this)\b|\b[A-Za-z_]\w*(?=\())/g
function source(){
  const {file,symbol}=current
  const info=catalog.blocks[file].find(item=>item[0]===symbol)
  const block=find("source")
  block.replaceChildren()
  find("expand").hidden=!info
  find("expand").textContent=expanded?"Block":"Full file"
  for(const [index,line] of catalog.files[file].split("\n").entries()){
    const inside=info && index+1>=info[1] && index+1<=info[2]
    if(info&&!inside&&!expanded)continue
    const group=create("div",undefined,inside&&expanded?"line mark":"line")
    const code=create("code")
    for(const [part,text] of line.split(tokens).entries()){
      if(!text)continue
      if(part%2===0)code.append(text)
      else{
        const kind=/^(#|\/\/)/.test(text)?"note":/^["']/.test(text)?"literal":/^(?:[A-Z]|[a-z_]\w*(?=\())/.test(text)?"fn":"keyword"
        code.append(create("i",text,kind))
      }
    }
    group.append(create("span",index+1),code)
    block.append(group)
  }
  const match=block.querySelector(".mark")
  block.scrollTop=match?match.offsetTop-block.offsetTop-16:0
}
find("symbol").onchange=event=>select({file:current.file,symbol:event.target.value,mode:reading()?overview:"Connections"})
find("expand").onclick=()=>{expanded=!expanded;source()}
find("back").onclick=()=>select(stack.pop(),false)
find("search").oninput=()=>{tree();if(reading())graph.render()}
find("search").onkeydown=event=>{
  if(event.key==="Escape"){event.target.value="";tree();event.target.blur();if(reading())graph.render()}
  if(event.key==="Enter")(find("tree").querySelector("[data-exact]")||find("tree").querySelector("[data-source]"))?.click()
}
function openJourney(mode){
  if(!catalog)return
  if(mode===overview){
    select({file:"",symbol:"",mode})
    graph.fit()
    return
  }
  const file=current?.file||Object.keys(catalog.files)[0]
  if(!file){find("journey").value=overview;return}
  select({file,symbol:current?.symbol||"",mode})
  map.parentElement.scrollTop=0
}
find("journey").onchange=event=>openJourney(event.target.value)
window.openSnapshot = data => {
  catalog=data
  palette()
  hierarchy=sourceTree(data)
  find("project").textContent=data.name
  find("project").title=data.name
  document.title=data.name+" · Architecture Explorer"
  const issues=Object.keys(data.errors)
  find("warning").hidden=!issues.length
  find("warning").textContent=issues.length+" parse errors"
  find("warning").title=issues.join("\n")
  const total=Object.values(data.blocks).reduce((count,blocks)=>count+blocks.length,0)
  const files=Object.keys(data.files).length
  automaticLinks=autoLinks(files)
  find("version").textContent=files+" files · "+total+" symbols · "+data.revision
  openJourney(overview)
}
for(const name of [overview,"Connections"])find("journey").add(new Option(name,name))
const graph = (() => {
  const frame=find("space"), world=find("world"), hint=find("hint")
  const camera={zoom:1,horizontal:0,vertical:0}
  const svg=(kind,attrs={},parent=world)=>{
    const element=document.createElementNS(world.namespaceURI,kind)
    for(const [name,value] of Object.entries(attrs))element.setAttribute(name,value)
    parent.append(element)
    return element
  }
  const position=(element,left,top)=>element.setAttribute("transform","translate("+left+","+top+")")
  const overrides=new Map()
  let model,level=0,zoomAnchor
  let width=0,height=0,drag,renderId,hovered
  let nodeTarget,linkLayer,linkFocus,linkLimit,shownLinks=[]
  const focusLines=find("focusLines")
  function densitySlider(id,output,auto,change){
    const slider=find(id),readout=find(output),reset=find(auto)
    let manual
    slider.oninput=()=>{
      manual=slider.value===slider.max ? Infinity : slider.valueAsNumber
      change()
    }
    reset.onclick=()=>{manual=undefined;change()}
    return {
      get manual(){return manual},
      show(value){
        const focused=value==="focus"
        const automatic=manual===undefined && !focused
        const text=focused ? "—" : value===Infinity ? "All" : String(value)
        const description=focused ? "Focus" : (automatic?"Auto, ":"")+text
        if(description===slider.getAttribute("aria-valuetext"))return
        reset.setAttribute("aria-pressed",String(automatic))
        if(automatic){
          // Leave headroom for zoomed-in targets. The last stop means All.
          slider.max=Math.max(250,2*value)+1
          slider.value=value
        }
        readout.value=text
        slider.setAttribute("aria-valuetext",description)
      }
    }
  }
  const nodes=densitySlider("nodes","nodeCount","autoNodes",resetBranches)
  const lines=densitySlider("lines","lineCount","autoLines",()=>{
    focusLines.setAttribute("aria-pressed","false")
    render()
  })
  const focusing=()=>focusLines.getAttribute("aria-pressed")==="true"
  focusLines.onclick=()=>{
    focusLines.setAttribute("aria-pressed",String(!focusing()))
    render()
  }
  function toggle(item){
    const entry=model.visible.get(item.id)
    if(!entry)return
    overrides.set(item.id,!entry.open)
    if(!entry.open){
      for(let parent=item.parent;parent;parent=parent.parent)overrides.set(parent.id,true)
    }
    model=null
    hovered=null
    render()
  }
  function rebuild(){
    model=visibleTree(hierarchy,level,overrides,catalog.edges,nodeTarget)
    world.replaceChildren()
    const defs=svg("defs")
    for(const [layer,shade] of shades){
      const gradient=svg("radialGradient",{id:"ball"+colors.get(layer),cx:".31",cy:".24",r:".8"},defs)
      for(const [offset,color] of [[0,"#fff"],[.23,shade],[.68,shade],[1,"#203138"]]){
        svg("stop",{offset,"stop-color":color},gradient)
      }
      const mist=svg("radialGradient",{id:"mist"+colors.get(layer)},defs)
      svg("stop",{offset:0,"stop-color":shade,"stop-opacity":".16"},mist)
      svg("stop",{offset:1,"stop-color":shade,"stop-opacity":".035"},mist)
    }
    const halos=svg("g"),links=svg("g"),points=svg("g"),labels=svg("g")
    linkLayer=links
    for(const entry of model.visible.values()){
      const {item,open}=entry
      const branch=!item.file
      const attrs={"data-id":item.id,"data-owner":item.layer}
      if(item.file)attrs["data-file"]=item.file
      if(item.symbol)attrs["data-symbol"]=item.symbol
      if(open){
        entry.halo=svg("rect",{"class":"area",rx:12,fill:"url(#mist"+colors.get(item.layer)+")",stroke:shades.get(item.layer)},halos)
        entry.root=svg("g",{...attrs,"class":"cluster","data-toggle":item.id},labels)
        entry.pill=svg("rect",{rx:8,height:18,y:-9,fill:"#fff",stroke:shades.get(item.layer),"stroke-opacity":".28"},entry.root)
        entry.caption=svg("text",{y:4},entry.root)
      }else{
        entry.root=svg("g",{...attrs,"class":item.symbol?"orb satellite":"orb"},points)
        entry.ball=svg("circle",{fill:"url(#ball"+colors.get(item.layer)+")","class":"ball"},entry.root)
        entry.caption=svg("text",{"text-anchor":"middle","class":"filename"},entry.root)
        if(item.children.length){
          entry.control=svg("g",{"data-toggle":item.id,"class":"control"},entry.root)
          svg("circle",{r:8,fill:"#fff",stroke:shades.get(item.layer)},entry.control)
          svg("text",{"text-anchor":"middle",y:4},entry.control).textContent="+"
        }
      }
      decorate(entry.root,item.layer)
      entry.full=(open?"− ":"")+item.name+(branch?"  "+item.count:"")
      entry.caption.textContent=entry.full
    }
    const names=["","Groups","Packages","Files","Symbols","Methods"]
    find("level").options[0].textContent="Auto · "+names[level]
  }
  function drawLinks(focus){
    linkFocus=focus
    shownLinks=displayLinks([...model.pairs.values()],linkLimit,focus)
    linkLayer.replaceChildren()
    for(const edge of shownLinks){
      edge.path=svg("path",{fill:"none","class":"relation","data-count":edge.total},linkLayer)
      if(!edge.confirmed)edge.path.setAttribute("stroke-dasharray","4 4")
      edge.path.setAttribute("stroke-width",Math.min(5,.9+Math.log(edge.total)*.7))
    }
    const total=model.pairs.size
    const count=shownLinks.length===total ? total : shownLinks.length+" of "+total
    find("key").textContent=model.leaves.length+" nodes · "+count+" links"+(shownLinks.length?" · ┄ inferred":"")
    find("gestures").textContent=linkLimit==="focus" ? "Hover or select a node to see its links" :
      "Click a group to expand · Drag to pan · Scroll to zoom"
  }
  function positionLinks(){
    for(const {source,target,path} of shownLinks){
      const lift=Math.min(54,Math.abs(source.left-target.left)*.09)
      path.setAttribute("d","M"+source.left+" "+source.top+" Q"+(source.left+target.left)/2+" "+((source.top+target.top)/2-lift)+" "+target.left+" "+target.top)
    }
  }
  function locate(entry,left,top,span,rise){
    const {item,open,root,caption}=entry
    const base={
      left:width/2+(left+span/2-width/2)*camera.zoom+camera.horizontal,
      top:height/2+(top+rise/2-height/2)*camera.zoom+camera.vertical
    }
    const size=span*camera.zoom,tall=rise*camera.zoom
    entry.center=base
    function label(available){
      const capacity=Math.floor((available-(open?16:5))/(open?6.4:6.5))
      const title=entry.full.length<=capacity?entry.full:entry.full.slice(0,Math.max(1,capacity-1))+"…"
      if(caption.textContent!==title)caption.textContent=title
      return {capacity,title}
    }
    if(open){
      const padding=Math.min(5,span*.055,rise*.065)
      const inset=Math.min(21/Math.min(camera.zoom,1.6),rise*.32)
      tileBranches(entry.children,left+padding,top+inset+padding,
        span-2*padding,rise-inset-2*padding,locate)
      const cornerX=base.left-(size-padding*camera.zoom)/2
      const cornerY=base.top-(tall-padding*camera.zoom)/2
      const breadth=Math.max(4,size-padding*camera.zoom)
      const extent=Math.max(4,tall-padding*camera.zoom)
      entry.halo.setAttribute("width",breadth)
      entry.halo.setAttribute("height",extent)
      position(entry.halo,cornerX,cornerY)
      const {capacity,title}=label(breadth)
      const show=capacity>=4&&extent>30
      root.style.display=show?"":"none"
      const labelSize=Math.min(breadth-5,Math.max(25,title.length*6.4+12))
      entry.pill.setAttribute("width",Math.max(0,labelSize))
      caption.setAttribute("x",6)
      entry.left=show?cornerX+labelSize/2+6:base.left
      entry.top=show?cornerY+12:base.top
      position(root,cornerX+6,cornerY+12)
      return
    }
    const {capacity,title}=label(size)
    const radius=Math.min(item.symbol?8:item.file?13:23,Math.max(2,Math.min(size,tall)*.18))
    const showLabel=capacity>=3&&tall>radius*2+16
    entry.left=base.left
    entry.top=base.top-(showLabel?5:0)
    position(root,entry.left,entry.top)
    entry.ball.setAttribute("r",radius)
    caption.setAttribute("y",radius+13)
    caption.style.display=showLabel?"":"none"
    if(entry.control){
      position(entry.control,radius+4,-radius*.55)
      entry.control.style.display=size>44&&tall>30?"":"none"
    }
  }
  function emphasize(){
    if(!model)return
    const key=find("search").value.toLowerCase().trim()
    const focus=hovered||model.endpoint(current.file,current.symbol)
    if(linkLimit==="focus" && focus!==linkFocus){
      drawLinks(focus)
      positionLinks()
    }
    const adjacent=new Set()
    for(const edge of shownLinks){
      const active=edge.source===focus||edge.target===focus
      if(active){adjacent.add(edge.source);adjacent.add(edge.target)}
      edge.path.classList.toggle("strong",active)
      edge.path.classList.toggle("weak",!!focus&&!active)
    }
    const matches=new Set()
    if(key)for(const item of hierarchy.nodes.values()){
      if(item.id.toLowerCase().includes(key)){
        for(let node=item;node;node=node.parent)matches.add(node.id)
      }
    }
    for(const entry of model.visible.values()){
      const match=!key||matches.has(entry.item.id)
      entry.root.classList.toggle("chosen",entry===focus)
      entry.root.classList.toggle("dim",(!match||adjacent.size>0&&!adjacent.has(entry))&&entry!==focus)
    }
  }
  const detailAt=zoom=>levelForZoom(zoom*(window.innerWidth<=700 ? .8 : 1))
  function nodeBudget(zoom){
    return nodes.manual ?? autoNodes(width,height,zoom)
  }
  function paint(){
    renderId=null
    if(!reading())return
    width=frame.clientWidth
    height=frame.clientHeight
    if(!width||!height)return
    const next=Number(find("level").value)||detailAt(camera.zoom)
    const target=nodeBudget(camera.zoom)
    const limit=focusing() ? "focus" : lines.manual ?? automaticLinks
    const changed=next!==level||nodeTarget!==target||!model
    if(changed){
      level=next
      nodeTarget=target
      hovered=null
      rebuild()
    }
    if(changed||linkLimit!==limit){
      linkLimit=limit
      drawLinks()
    }
    nodes.show(target)
    lines.show(limit)
    tileBranches(model.roots,6,5,width-12,height-28,locate)
    if(zoomAnchor){
      const anchor=model.visible.get(zoomAnchor.id)
      if(anchor){
        camera.horizontal+=zoomAnchor.left-anchor.center.left
        camera.vertical+=zoomAnchor.top-anchor.center.top
        tileBranches(model.roots,6,5,width-12,height-28,locate)
      }
      zoomAnchor=null
    }
    positionLinks()
    emphasize()
  }
  function render(){if(!renderId)renderId=requestAnimationFrame(paint)}
  function fit(){
    find("level").value="0"
    overrides.clear()
    model=null
    Object.assign(camera,{zoom:1,horizontal:0,vertical:0})
    render()
  }
  function zoom(factor,left=0,top=0,underPointer){
    const value=Math.max(.4,Math.min(6,camera.zoom*factor))
    if(underPointer&&value>camera.zoom&&
       ((find("level").value==="0"&&detailAt(value)!==level)||nodeBudget(value)!==nodeTarget)){
      zoomAnchor={id:underPointer.item.id,left:width/2+left,top:height/2+top}
    }
    camera.horizontal=left-(left-camera.horizontal)*value/camera.zoom
    camera.vertical=top-(top-camera.vertical)*value/camera.zoom
    camera.zoom=value
    hint.hidden=true
    render()
  }
  function target(event){
    return model?.visible.get(event.target.closest("[data-id]")?.dataset.id)
  }
  world.onpointerdown=event=>{
    if(event.button!==0&&event.button!==2)return
    drag={left:event.clientX,top:event.clientY,start:target(event),toggle:!!event.target.closest("[data-toggle]"),moved:false}
    world.setPointerCapture(event.pointerId)
    hint.hidden=true
    hovered=null
  }
  world.onpointermove=event=>{
    if(drag){
      const across=event.clientX-drag.left,down=event.clientY-drag.top
      if(!drag.moved&&Math.hypot(across,down)<4)return
      drag.moved=true
      drag.left=event.clientX
      drag.top=event.clientY
      camera.horizontal+=across
      camera.vertical+=down
      render()
      return
    }
    const item=target(event)
    if(item!==hovered){hovered=item;emphasize()}
    hint.hidden=!item
    if(!item)return
    const action=item.open?"Collapse":!item.item.file||event.target.closest("[data-toggle]")?"Expand":"View source"
    hint.textContent=action+" · "+item.item.id+(item.item.children.length?" · "+item.item.children.length+" children":"")
    const rect=frame.getBoundingClientRect()
    hint.style.left=Math.max(4,Math.min(event.clientX-rect.left+14,width-hint.offsetWidth-6))+"px"
    hint.style.top=Math.max(5,event.clientY-rect.top-hint.offsetHeight-14)+"px"
  }
  world.onpointerup=()=>{
    const clicked=drag&&!drag.moved&&drag.start
    const expand=drag?.toggle
    drag=null
    hovered=null
    if(clicked&&(expand||!clicked.item.file))toggle(clicked.item)
    else if(clicked)select({file:clicked.item.file,symbol:clicked.item.symbol,mode:overview})
    else emphasize()
  }
  world.onpointercancel=()=>{drag=null}
  world.onpointerleave=()=>{hovered=null;hint.hidden=true;if(reading())emphasize()}
  world.oncontextmenu=event=>event.preventDefault()
  world.onwheel=event=>{
    event.preventDefault()
    const bounds=world.getBoundingClientRect()
    zoom(Math.exp(-event.deltaY*.0015),event.clientX-bounds.left-width/2,event.clientY-bounds.top-height/2,target(event))
  }
  frame.onkeydown=event=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key))return
    event.preventDefault()
    const step=40
    camera.horizontal+=event.key==="ArrowLeft"?-step:event.key==="ArrowRight"?step:0
    camera.vertical+=event.key==="ArrowUp"?-step:event.key==="ArrowDown"?step:0
    render()
  }
  function resetBranches(){overrides.clear();model=null;render()}
  find("level").onchange=resetBranches
  find("fit").onclick=fit
  find("zoomIn").onclick=()=>zoom(1.35)
  find("zoomOut").onclick=()=>zoom(1/1.35)
  find("closeSource").onclick=()=>{
    select({file:"",symbol:"",mode:overview})
    if(window.innerWidth<=700)window.scrollTo(0,0)
  }
  new ResizeObserver(render).observe(frame)
  return {render,fit}
})()
