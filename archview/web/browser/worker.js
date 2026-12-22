import {readSources} from "./sources.js"
import {analyze} from "./analysis.js"

self.onmessage = async ({data}) => {
  try {
    const progress = message => postMessage({progress:message})
    const project = await readSources(data,progress)
    const index = await analyze(project.files,progress)
    postMessage({snapshot:{...project,...index}})
  } catch (error) {
    postMessage({error:error.message || String(error)})
  }
}
