import test from "node:test"
import assert from "node:assert/strict"
import { JSDOM } from "jsdom"
import { project } from "../blocks/medium/src/records.js"
import { mount, media } from "../blocks/medium/src/reader.js"
const table = {
  name: "Fieldwork",
  columns: [
    { key: "t", label: "Specimen", type: "title" },
    { key: "x", label: "Description", type: "text" },
    { key: "g", label: "Biomes", type: "category" },
    { key: "d", label: "Observed", type: "date" },
    { key: "z", label: "Count", type: "number" },
    { key: "u", label: "Link", type: "text" },
  ],
  rows: ["Oak", "Fir", "Elm"].map((title, i) => ({
    id: "row" + i,
    values: {
      t: title,
      x: "Notes about " + title,
      g: ["Forest", "North"],
      d: "2026-01-0" + (i + 1),
      z: i,
      u: "https://example.org/long-path",
    },
  })),
}
function setup(t, source = table) {
  const dom = new JSDOM("<main></main>")
  globalThis.window = dom.window
  globalThis.document = window.document
  const errors = [],
    opened = []
  window.addEventListener("error", (event) => errors.push(event.error))
  const root = document.querySelector("main")
  const reader = mount(root, {
    table: source,
    open: async (id) => {
      opened.push(id)
    },
  })
  t.after(() => {
    reader.destroy()
    dom.window.close()
    delete globalThis.window
    delete globalThis.document
    assert.deepEqual(errors, [])
  })
  const get = (s) => root.querySelector(s)
  const click = (s) => get(s).click()
  const choose = (mode) => {
    const picker = get('[aria-label="Medium"]')
    picker.value = mode
    picker.dispatchEvent(new window.Event("change"))
  }
  return { reader, root, get, click, choose, opened }
}

test("Property mapping follows type and IDs, skips URLs, preserves zeroes and uses UTC", () => {
  const model = project(table)
  const first = model.records[0]
  assert.equal(model.groupLabel, "Biomes")
  assert.equal(first.summary, "Notes about Oak")
  assert.deepEqual(first.tags, ["Forest", "North"])
  assert.equal(first.time, Date.UTC(2026, 0, 1))
  assert.equal(first.props.find((p) => p.label === "Count").value, "0")
  assert.equal(project(table, { summary: "z", category: "", date: "" }).records[0].summary, "0")
  assert.equal(project(table, { date: "" }).records[0].date, "")
})

test("All nine media keep the active page and allow opening the original", (t) => {
  const h = setup(t)
  h.click('[aria-label="Next record"]')
  assert.equal(media.size, 9)
  assert.ok(media.has("Word cloud"))
  assert.ok(!media.has("Commonplace book") && !media.has("Facing pages"))
  for (const name of media.keys()) {
    h.choose(name)
    assert.ok(h.get(".tm-stage").childElementCount)
    assert.equal(h.get(".tm-current").textContent, "Fir")
    assert.equal(h.get(".tm-switch select").value, name)
    assert.doesNotMatch(h.root.textContent, /undefined|NaN|\[object Object\]/)
  }
  h.click('[aria-label="Open in Notion"]')
  assert.deepEqual(h.opened, ["row1"])
})

test("Search, marks and updates never keep a removed page on screen", (t) => {
  const h = setup(t)
  h.click('[aria-label="Find records"]')
  const input = h.get("input")
  input.value = "fir"
  input.dispatchEvent(new window.Event("input"))
  assert.equal(h.root.querySelectorAll(".tm-result").length, 1)
  h.click(".tm-result")
  h.click('[aria-label="Save record"]')
  h.click('[aria-label="Clear search"]')
  h.click('[aria-label="Saved records"]')
  assert.equal(h.get(".tm-index").textContent, "1 / 1")
  h.reader.update({ ...table, rows: [table.rows[2]] })
  assert.ok(!h.root.textContent.includes("Fir"))
  h.click('[aria-label="Saved records"]')
  assert.equal(h.get(".tm-current").textContent, "Elm")
  h.reader.update({ ...table, rows: [] })
  assert.ok(h.get(".tm-empty"))
})

test("Radio never uses a remote voice and cancels playback on view change", (t) => {
  const h = setup(t)
  const list = [{ localService: false, name: "Remote", lang: "en-US" }]
  const spoken = []
  let stopped = 0
  window.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text
    }
  }
  window.speechSynthesis = {
    getVoices: () => list,
    speak: (u) => spoken.push(u),
    cancel: () => stopped++,
  }
  h.choose("Radio")
  assert.equal(h.get(".tm-play").disabled, true)
  assert.match(h.get(".tm-transcript").textContent, /Oak/)
  list.push({ name: "Local", lang: "en-US", localService: true })
  h.choose("Radio")
  h.click(".tm-play")
  assert.equal(spoken[0].voice.name, "Local")
  h.choose("Museum")
  assert.equal(stopped, 1)
  spoken[0].onend()
  assert.equal(spoken.length, 1)
})

test("A one-column database does not need field configuration", (t) => {
  const h = setup(t, {
    ...table,
    columns: table.columns.slice(0, 1),
    rows: table.rows.slice(0, 1),
  })
  for (const name of media.keys()) {
    h.choose(name)
    assert.ok(h.get(".tm-stage"))
    assert.equal(h.get(".tm-current").textContent, "Oak")
    assert.ok(h.get('[aria-label="Next record"]').disabled)
  }
})

test("Word cloud counts records once, follows searches and opens original pages", (t) => {
  const h = setup(t)
  h.choose("Word cloud")
  assert.ok(h.get('[aria-label="Oak · 1 record"]'))
  assert.ok(h.get('[aria-label="North · 3 records"]'))
  assert.doesNotMatch(h.get(".tm-cloud").textContent, /about|https|example/)
  h.click('[aria-label="Fir · 1 record"]')
  assert.equal(h.get(".tm-current").textContent, "Fir")
  assert.equal(h.get(".tm-word-matches .tm-result").textContent, "Fir")
  h.click('[aria-label="Open Fir"]')
  assert.deepEqual(h.opened, ["row1"])
  h.click(".tm-word-matches .tm-result")
  assert.match(h.get(".tm-details").textContent, /Notes about Fir/)
  h.click('[aria-label="Close details"]')
  h.click('[aria-label="Clear word"]')
  assert.ok(!h.get(".tm-word-matches"))
  h.click('[aria-label="Find records"]')
  const input = h.get("input")
  input.value = "oak"
  input.dispatchEvent(new window.Event("input"))
  h.click(".tm-result")
  assert.ok(h.get('[aria-label="North · 1 record"]'))
  assert.doesNotMatch(h.get(".tm-cloud").textContent, /Fir|Elm/)
  h.click('[aria-label="Oak · 1 record"]')
  h.reader.update({ ...table, rows: [table.rows[2]] })
  h.click('[aria-label="Clear search"]')
  assert.ok(!h.get(".tm-word-matches"))
  assert.doesNotMatch(h.root.textContent, /Oak/)
})

test("Word cloud normalizes accents and case, skips links and handles wordless records", (t) => {
  const source = {
    ...table,
    columns: table.columns.slice(0, 1),
    rows: ["Café, café! 東京", "CAFE\u0301 https://example.com <img>", "123"].map((t, i) => ({
      id: String(i),
      values: { t },
    })),
  }
  const h = setup(t, source)
  h.choose("Word cloud")
  assert.ok(h.get('[aria-label="東京 · 1 record"]'))
  h.click('[aria-label="Café · 2 records"]')
  assert.equal(h.root.querySelectorAll(".tm-word-matches .tm-result").length, 2)
  assert.ok(!h.get(".tm-stage img"))
  h.click('[aria-label="Café · 2 records"]')
  assert.ok(!h.get(".tm-word-matches"))
  h.reader.update({ ...source, rows: [source.rows[2]] })
  assert.match(h.get(".tm-empty").textContent, /No words/)
})
