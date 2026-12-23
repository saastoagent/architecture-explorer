const byId = id => document.getElementById(id)
const form = byId("choose"), input = byId("location"), picker = byId("files")
const submit = byId("submit"), error = byId("error")
let local, url = "", viewer
const reset = byId("reset")
reset.onclick = () => {
  viewer.remove()
  viewer = null
  picker.value = input.value = url = ""
  byId("current").hidden = true
  mode(true)
  byId("browse").focus()
}
function mode(isLocal) {
  if (!local) url = input.value
  local = isLocal
  byId("local").setAttribute("aria-pressed", String(local))
  byId("github").setAttribute("aria-pressed", String(!local))
  byId("label").textContent = local ? "Project folder" : "Public repository URL"
  input.readOnly = local
  input.value = local ? picker.files[0]?.webkitRelativePath.split("/")[0] || "" : url
  input.placeholder = local ? "Choose a folder" : "https://github.com/psf/requests"
  byId("browse").hidden = !local
  byId("help").textContent = local ?
    "Files stay in this tab. Choose the folder again to refresh. Hidden paths are skipped. Rules in .gitignore do not apply." :
    "Read the default branch from GitHub without signing in. Open it again for newer commits."
  error.hidden = true
}
byId("local").onclick = () => mode(true)
byId("github").onclick = () => mode(false)
byId("browse").onclick = () => picker.click()
input.onclick = () => { if (local) picker.click() }
picker.onchange = () => mode(true)
mode(true)

function syncTheme(from,to) {
  if (to.documentElement.dataset.theme!==from.documentElement.dataset.theme) {
    to.getElementById("theme").click()
  }
}
function showMap(frame) {
  viewer = frame
  syncTheme(document,frame.contentDocument)
  document.title = frame.title
  frame.hidden = false
  document.body.style.overflow = "hidden"
  for (const el of document.querySelectorAll("body > main, body > header")) el.inert = true
  frame.contentWindow.focus()
}
function showHome(event) {
  event.preventDefault()
  if (location.search === "?demo=requests") history.replaceState(null, "", "./")
  syncTheme(viewer.contentDocument,document)
  viewer.hidden = true
  document.body.style.overflow = ""
  for (const el of document.querySelectorAll("body > main, body > header")) el.inert = false
  document.title = "Open a project · Architecture Explorer"
  byId("current").hidden = false
  byId("return").textContent = "← Return to " + viewer.contentDocument.getElementById("project").textContent
  byId("return").focus()
}
byId("return").onclick = event => { event.preventDefault(); showMap(viewer) }

async function display(snapshot) {
  const frame = document.createElement("iframe")
  frame.title = snapshot.name + " · Architecture Explorer"
  frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:1"
  frame.src = "./viewer.html"
  const loaded = new Promise(resolve => frame.onload = resolve)
  document.body.append(frame)
  await loaded
  try {
    if (typeof frame.contentWindow.openSnapshot !== "function") {
      throw Error("The map viewer failed to start. Reload the page and open the project again.")
    }
    frame.contentWindow.openSnapshot(snapshot)
    frame.contentDocument.getElementById("switch").onclick = showHome
  } catch (e) {
    frame.remove()
    throw e
  }
  viewer?.remove()
  showMap(frame)
}

form.onsubmit = async event => {
  event.preventDefault()
  if (local && !picker.files.length) { picker.click(); return }
  const controls = [...form.elements]
  byId("return").inert = true
  reset.disabled = true
  const label = [...submit.childNodes]
  controls.forEach(el => el.disabled = true)
  error.hidden = true
  submit.textContent = local ? "Reading files…" : "Reading GitHub tree…"
  let worker
  try {
    worker = new Worker("./worker.js", {type:"module"})
    const snapshot = await new Promise((resolve,reject) => {
      worker.onerror = event => reject(Error(event.message || "Cannot load browser analyzer. Check the static files."))
      worker.onmessage = ({data}) => {
        if (data.progress) submit.textContent = data.progress
        else if (data.error) reject(Error(data.error))
        else resolve(data.snapshot)
      }
      worker.postMessage(local ? {files:picker.files} : {url:input.value.trim()})
    })
    await display(snapshot)
  } catch (e) {
    error.hidden = false
    error.textContent = e.message
  } finally {
    worker?.terminate()
    byId("return").inert = false
    reset.disabled = false
    controls.forEach(el => el.disabled = false)
    submit.replaceChildren(...label)
  }
}

if (location.search === "?demo=requests") {
  mode(false)
  input.value = "https://github.com/psf/requests"
  form.requestSubmit()
}
