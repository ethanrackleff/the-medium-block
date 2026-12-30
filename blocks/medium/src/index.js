import "@notionhq/custom-blocks/nds.css"
import "@notionhq/custom-blocks/scrollbars.css"
import { subscribeToTheme, subscribeToContrastMode } from "@notionhq/custom-blocks/preferences"
import { initCustomBlock } from "@notionhq/custom-blocks"
import { NotionDataSource } from "@notionhq/custom-blocks/data-sources"
import { openPage } from "@notionhq/custom-blocks/navigation"
import { subscribe } from "./notion.js"
import { mount } from "./reader.js"
import "./style.css"

const root = document.getElementById("reader")
const notice = document.getElementById("notice")
let reader
let unsubscribe
let session = 0
let stopAppearance = []

function resetReader() {
  reader?.destroy()
  reader = undefined
  root.replaceChildren()
}

function render({ table, open, message, loading, error }) {
  notice.textContent = loading ? "Loading The Medium…" : error || message || ""
  notice.hidden = !notice.textContent
  if (!table) {
    resetReader()
    if (error) {
      const button = document.createElement("button")
      button.textContent = "Try again"
      button.addEventListener("click", start)
      notice.append(button)
    }
  } else if (reader) {
    reader.update(table)
  } else {
    reader = mount(root, { table, open })
  }
}

function close() {
  session++
  for (const stop of stopAppearance) stop()
  stopAppearance = []
  unsubscribe?.()
  unsubscribe = undefined
  resetReader()
}

async function start() {
  close()
  const current = session
  render({ loading: true })
  try {
    await initCustomBlock()
    if (session !== current) return
    stopAppearance.push(
      subscribeToTheme((value) => {
        document.documentElement.style.colorScheme = value
      }),
    )
    stopAppearance.push(
      subscribeToContrastMode((value) => {
        root.dataset.contrast = value
      }),
    )
    unsubscribe = subscribe(NotionDataSource.fromKey("records"), openPage, render)
  } catch (error) {
    if (session === current) render({ error: error.message || "Could not connect to Notion." })
  }
}

window.addEventListener("pagehide", close)
window.addEventListener("pageshow", (event) => {
  if (event.persisted) start()
})
start()
