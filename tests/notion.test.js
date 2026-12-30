import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { subscribe } from "../blocks/medium/src/notion.js"

function harness() {
  let bind
  let stopped = false
  const queries = []
  const calls = []
  const source = {
    subscribe(listener) {
      bind = listener
      return () => {
        stopped = true
      }
    },
    page: (id) => ({ target: { pageId: id } }),
    createQuery(options) {
      assert.deepEqual(options, { archiveStatus: "active" })
      return {
        subscribe({ onSnapshot, limit }) {
          assert.equal(limit, 999)
          const query = { emit: onSnapshot, closed: false }
          queries.push(query)
          return () => {
            query.closed = true
          }
        },
      }
    },
  }
  let view
  const stop = subscribe(
    source,
    async (page, options) => {
      calls.push([page, options])
      return { status: "success" }
    },
    (update) => {
      view = update
    },
  )
  return {
    stop,
    calls,
    queries,
    bind,
    get view() {
      return view
    },
    get stopped() {
      return stopped
    },
    connect(properties) {
      bind({
        status: "success",
        type: "available",
        getTitle: () => "Observations",
        getPropertiesById: () => properties,
      })
      return queries.at(-1)
    },
  }
}

function row(id, values, extra = {}) {
  return {
    page: { target: { pageId: id } },
    data: {
      getPropertyById: (key) => values[key] ?? null,
      ...extra,
    },
  }
}

test("declares one read-only source with no required column names", () => {
  const code = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8")
  assert.deepEqual(
    [...code.matchAll(/action:\s*"([^"]+)"/g)].map((match) => match[1]),
    ["page.read"],
  )
  assert.match(code, /resource:\s*"data_source:records"/)
  assert.doesNotMatch(code, /properties:/)
})

test("uses each source's property IDs and preserves typed values, including false and zero", async () => {
  const h = harness()
  const query = h.connect({
    title: { type: "title", name: "Species" },
    "x?!": { type: "multi_select", name: "Habitat" },
    n: { type: "number", name: "Count" },
    seen: { type: "checkbox", name: "Seen" },
    p: { type: "place", name: "Site" },
    d: { type: "date", name: "Visit" },
    r: { type: "rich_text", name: "Notes" },
    c: { type: "created_time", name: "Added" },
    hidden: { type: "text", restricted: true, name: "Hidden" },
    unknown: { type: "unknown", name: "Unsupported" },
    absent: undefined,
  })
  query.emit({
    status: "success",
    items: [
      row("a", {
        title: { type: "title", title: [{ plainText: "Red " }, { plainText: "fox" }] },
        "x?!": { type: "multi_select", multiSelect: [{ name: "Forest" }, { name: "Coast" }] },
        n: { type: "number", number: 0 },
        seen: { type: "checkbox", checkbox: false },
        p: { type: "place", place: { name: "West bluff" } },
        d: { type: "date", date: { start: "2025-05-02", end: "2025-05-03" } },
        r: { type: "rich_text", restricted: true, richText: [{ plainText: "secret" }] },
      }),
      row("b", {}, { inTrash: true }),
      row("c", {}, { isArchived: true }),
    ],
  })
  const { table, open } = h.view
  assert.equal(table.name, "Observations")
  assert.deepEqual(
    table.columns.map((c) => c.type),
    ["title", "category", "number", "boolean", "location", "date", "text", "date"],
  )
  assert.deepEqual(table.columns[1], { key: "x?!", label: "Habitat", type: "category" })
  assert.deepEqual(table.rows, [
    {
      id: "a",
      values: {
        title: "Red fox",
        "x?!": ["Forest", "Coast"],
        n: 0,
        seen: false,
        p: "West bluff",
        d: "2025-05-02",
        r: null,
        c: null,
      },
    },
  ])
  await open("a")
  assert.deepEqual(h.calls, [[{ target: { pageId: "a" } }, { mode: "side_peek" }]])
  query.emit({ status: "success", items: [] })
  assert.equal(h.view.table.rows.length, 0)
  await assert.rejects(open("a"), /no longer available/)
  h.stop()
})

test("keeps repeated references comparable without exposing IDs or signed attachment URLs", () => {
  const h = harness()
  const query = h.connect({
    owner: { type: "people", name: "Owner" },
    notes: { type: "files", name: "Files" },
    links: { type: "relation", name: "Related" },
  })
  const values = {
    owner: { type: "people", people: [{ object: "user", id: "private-id" }] },
    notes: { type: "files", files: [{ name: "notes.txt", file: { url: "private-url" } }] },
    links: { type: "relation", relation: [{ id: "private-page" }] },
  }
  query.emit({ status: "success", items: [row("a", values), row("b", values)] })
  for (const item of h.view.table.rows) {
    assert.deepEqual(item.values, { owner: ["Person 1"], notes: ["notes.txt"], links: ["Page 1"] })
  }
  h.stop()
})

test("clears stale data on access changes, query failures, and teardown", async () => {
  const h = harness()
  h.bind({ status: "success", type: "not_bound" })
  assert.match(h.view.message, /Data access/)
  const q = h.connect({ title: { type: "title", name: "Task" } })
  const items = [row("1", { title: { type: "title", title: [{ plainText: "Task" }] } })]
  q.emit({ status: "success", items, hasMore: true })
  assert.match(h.view.message, /subset/)
  const oldOpen = h.view.open
  q.emit({ status: "error", error: { message: "denied" }, items })
  assert.deepEqual(h.view, { error: "denied" })
  q.emit({ status: "success", items })
  assert.equal(h.view.table.rows.length, 1)
  const replacement = h.connect({ title: { type: "title", name: "Animal" } })
  assert.ok(q.closed)
  q.emit({ status: "success", items })
  assert.deepEqual(h.view, { loading: true })
  replacement.emit({ status: "success", items })
  assert.equal(h.view.table.columns[0].label, "Animal")
  await assert.rejects(oldOpen("1"), /no longer available/)
  h.bind({ status: "success", type: "unavailable" })
  assert.ok(replacement.closed)
  assert.equal(h.view.table, undefined)
  assert.match(h.view.message, /unavailable/)
  h.stop()
  assert.ok(h.stopped)
})
