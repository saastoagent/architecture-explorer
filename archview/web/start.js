"use strict"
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
