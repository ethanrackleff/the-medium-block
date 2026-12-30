import assert from "node:assert/strict"
import test, { after } from "node:test"
import { JSDOM } from "jsdom"
import { newspaper, letter, facing } from "../blocks/medium/src/editorial.js"
import { cards, feed, commonplace } from "../blocks/medium/src/notes.js"
import { shelf, museum, atlas } from "../blocks/medium/src/spatial.js"

const { window } = new JSDOM()
globalThis.document = window.document
after(() => {
  window.close()
  delete globalThis.document
})

function reader(size = 6) {
  const rows = Array.from({ length: size }, (_, i) => ({
    id: String(i),
    title: "Note " + i + " <img>",
    summary: "",
    date: "",
    time: null,
    group: "",
    tags: [],
    props: [],
  }))
  const ctx = {
    rows,
    current: rows[0],
    index: 0,
    state: {},
    marked: new Set(),
    name: "Archive",
    groupLabel: "Type",
    refresh() {},
    inspect: (id) => (ctx.inspected = id),
    open: (id) => (ctx.opened = id),
    toggle: (id) => ctx.marked.add(id),
    select(id) {
      ctx.index = rows.findIndex((row) => row.id === id)
      ctx.current = rows[ctx.index]
    },
  }
  return ctx
}

test("Each medium safely renders a one-column source at both size limits", () => {
  const media = [newspaper, letter, facing, cards, feed, commonplace, shelf, museum, atlas]
  for (const size of [1, 999]) {
    const ctx = reader(size)
    ctx.select(String(size - 1))
    for (const view of media) {
      ctx.state = {}
      const node = view(ctx)
      assert.ok(node.textContent.includes(ctx.current.title), view.name)
      assert.equal(node.querySelector("img"), null)
      for (const control of node.querySelectorAll("button,select,textarea")) {
        assert.ok(
          control.getAttribute("aria-label") ||
            (control.localName === "button" && control.textContent.trim()),
          view.name,
        )
      }
    }
  }
})

test("A brief becomes the lead and letter references select related records", () => {
  const ctx = reader()
  newspaper(ctx).querySelector(".tm-brief").click()
  assert.equal(ctx.current.id, "1")
  newspaper(ctx).querySelector(".tm-lead").click()
  assert.equal(ctx.inspected, "1")
  ctx.rows[1].group = ctx.rows[4].group = "Essays"
  letter(ctx).querySelectorAll(".tm-letter-link")[1].click()
  assert.equal(ctx.current.id, "4")
})

test("The right page can be chosen, swapped, shuffled and opened", () => {
  const ctx = reader(3)
  const menu = facing(ctx).querySelector("select")
  menu.value = "2"
  menu.dispatchEvent(new window.Event("change"))
  facing(ctx).querySelector('[aria-label="Swap pages"]').click()
  assert.equal(ctx.current.id, "2")
  facing(ctx).querySelector('[aria-label="Shuffle right page"]').click()
  facing(ctx).querySelectorAll(".tm-book-title")[1].click()
  assert.equal(ctx.opened, "1")
})

test("Cards conceal the next answer and margin notes stay with their record", () => {
  const ctx = reader()
  ctx.current.summary = "Answer"
  cards(ctx).querySelector(".tm-card-flip").click()
  assert.match(cards(ctx).textContent, /Answer/)
  ctx.select("1")
  assert.ok(cards(ctx).querySelector(".tm-card-question"))
  const note = commonplace(ctx).querySelector("textarea")
  note.value = "Revisit"
  note.dispatchEvent(new window.Event("input"))
  commonplace(ctx).querySelector('[aria-label="Next page"]').click()
  assert.equal(commonplace(ctx).querySelector("textarea").value, "")
  ctx.select("0")
  assert.equal(commonplace(ctx).querySelector("textarea").value, "Revisit")
})

test("Feed sorts dated entries before undated ones and marks the displayed row", () => {
  const ctx = reader(4)
  ctx.rows[1].time = 0
  ctx.rows[3].time = 100
  const node = feed(ctx)
  node.querySelector(".tm-feed-read").click()
  assert.equal(ctx.inspected, "3")
  node.querySelector(".tm-note-mark").click()
  assert.equal(feed(ctx).querySelector(".tm-note-mark").getAttribute("aria-pressed"), "true")
  assert.equal(ctx.rows[0].id, "0")
})

test("Shelf reordering preserves the source and enlarged artwork stays with its record", () => {
  const ctx = reader()
  shelf(ctx).querySelector('[aria-label="Move book right"]').click()
  shelf(ctx).querySelector(".tm-volume").click()
  assert.equal(ctx.current.id, "1")
  assert.equal(ctx.rows[0].id, "0")
  museum(ctx).querySelector(".tm-print").click()
  assert.equal(museum(ctx).querySelector(".tm-print").getAttribute("aria-expanded"), "true")
  ctx.select("0")
  assert.equal(museum(ctx).querySelector(".tm-print").getAttribute("aria-expanded"), "false")
})

test("Atlas matches a shared tag in the same property, then falls back to adjacent titles", () => {
  const ctx = reader()
  assert.match(atlas(ctx).textContent, /A–Z/)
  ctx.rows[0].tags = ["Paper", "Ink"]
  ctx.rows[0].props = [{ label: "Materials", value: "Paper · Ink" }]
  ctx.rows[1].props = [{ label: "Title", value: "Ink" }]
  ctx.rows[3].props = [{ label: "Materials", value: "Ink" }]
  atlas(ctx).querySelector(".tm-stop").click()
  assert.equal(ctx.current.id, "3")
})
