import { el, button, clip, icon } from "./dom.js"
import { project } from "./records.js"
import { newspaper, letter, facing } from "./editorial.js"
import { shelf, museum, atlas } from "./spatial.js"
import { cards, feed, commonplace } from "./notes.js"
import { radio } from "./radio.js"

export const media = new Map([
  ["Newspaper", newspaper],
  ["Bookshelf", shelf],
  ["Index cards", cards],
  ["Museum", museum],
  ["Feed", feed],
  ["Atlas", atlas],
  ["Radio", radio],
  ["Letter", letter],
  ["Facing pages", facing],
  ["Commonplace book", commonplace],
])
function control(name, label, fn, pressed) {
  const b = button("tm-control", icon(name), fn, label)
  if (pressed != null) b.setAttribute("aria-pressed", String(pressed))
  return b
}
function picker(label, items, selected, fn) {
  const select = el("select", "tm-select")
  select.setAttribute("aria-label", label)
  for (const [key, name] of items) {
    const o = el("option", "", name)
    o.value = key
    o.selected = key === selected
    select.append(o)
  }
  select.addEventListener("change", () => fn(select.value))
  return select
}
export function mount(root, { table, open }) {
  const frame = el("div", "tm")
  root.replaceChildren(frame)
  const marked = new Set()
  let states = new Map(),
    medium = "Newspaper",
    id,
    panel = "",
    query = "",
    onlySaved = false,
    error = "",
    active = true
  const choices = {}
  let model = project(table),
    rows,
    current,
    index,
    cleanup
  function recompute() {
    const matches = query.trim().toLocaleLowerCase()
    rows = model.records.filter(
      (r) =>
        (!onlySaved || marked.has(r.id)) &&
        (!matches ||
          [r.title, ...r.props.map((p) => p.value)].some((s) =>
            s.toLocaleLowerCase().includes(matches),
          )),
    )
    index = Math.max(
      0,
      rows.findIndex((r) => r.id === id),
    )
    current = rows[index]
    if (current) id = current.id
  }
  function setPanel(next) {
    panel = panel === next ? "" : next
    error = ""
    render()
    if (panel === "list") frame.querySelector("input")?.focus()
    if (panel === "details")
      frame.querySelector(".tm-details button")?.focus({ preventScroll: true })
  }
  function select(next, inspect = false) {
    if (!rows.some((r) => r.id === next)) return
    id = next
    error = ""
    panel = inspect ? "details" : ""
    render()
    if (inspect) frame.querySelector(".tm-details button")?.focus({ preventScroll: true })
  }
  function step(delta) {
    if (rows.length) select(rows[(index + delta + rows.length) % rows.length].id)
  }
  function toggle(key) {
    if (marked.has(key)) marked.delete(key)
    else marked.add(key)
    render()
  }
  async function openPage(key) {
    if (!open) return select(key, true)
    if (!model.records.some((r) => r.id === key)) return
    const source = table
    try {
      await open(key)
    } catch (e) {
      if (!active || table !== source) return
      error = e.message || "Could not open this page."
      render()
    }
  }
  function tools() {
    const choose = picker(
      "Medium",
      [...media.keys()].map((key) => [key, key]),
      medium,
      (value) => {
        panel = ""
        medium = value
        error = ""
        render()
      },
    )
    const switcher = el("label", "tm-switch", icon("sheets"), choose, icon("down"))
    const count = button(
      "tm-source",
      el("span", "", clip(table.name, 56)),
      () => setPanel("list"),
      "Browse " + table.name,
    )
    count.append(el("small", "", String(rows.length)))
    const saved = control(
      "bookmark",
      "Saved records",
      () => {
        onlySaved = !onlySaved
        panel = ""
        render()
      },
      onlySaved,
    )
    if (marked.size) saved.append(el("small", "", String(marked.size)))
    const tools = el(
      "div",
      "tm-actions",
      control("search", "Find records", () => setPanel("list"), panel === "list" || !!query),
      saved,
    )
    if (model.available.length)
      tools.append(
        control("options", "Choose fields", () => setPanel("fields"), panel === "fields"),
      )
    return el("div", "tm-header", switcher, count, tools)
  }
  function settings() {
    const options = el("div", "tm-config")
    for (const [key, label, columns] of [
      ["summary", "Excerpt", model.available],
      ["category", "Group", model.available],
      ["date", "Date", model.dates],
    ]) {
      if (!columns.length) continue
      const choicesForField = [["", "None"], ...columns.map((c) => [c.key, c.label])]
      options.append(
        el(
          "label",
          "",
          label,
          picker(label, choicesForField, model.fields[key]?.key ?? "", (v) => {
            choices[key] = v
            model = project(table, choices)
            if (key === "category") states.delete("Bookshelf")
            render()
          }),
        ),
      )
    }
    options.append(
      button("tm-plain", "Reset", () => {
        for (const key of Object.keys(choices)) delete choices[key]
        states.delete("Bookshelf")
        model = project(table)
        render()
      }),
      control("close", "Close fields", () => setPanel("")),
    )
    return options
  }
  function list() {
    const input = el("input", "tm-search")
    input.placeholder = "Search all properties"
    input.type = "search"
    input.value = query
    input.setAttribute("aria-label", input.placeholder)
    input.addEventListener("input", () => {
      query = input.value
      const p = input.selectionStart
      render()
      const replacement = frame.querySelector("input")
      replacement.focus()
      replacement.setSelectionRange(p, p)
    })
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && rows.length) select(rows[0].id)
    })
    const wrap = el(
      "div",
      "tm-browser",
      el(
        "div",
        "tm-flex",
        input,
        control("close", "Close search", () => setPanel("")),
      ),
    )
    const result = el("div", "tm-results")
    for (const row of rows) {
      const b = button("tm-result", el("span", "", row.title), () => select(row.id))
      b.append(el("small", "", clip(row.group || row.date || row.summary, 50)))
      if (row.id === id) b.setAttribute("aria-current", "true")
      result.append(b)
    }
    if (!rows.length) result.append(el("p", "tm-empty", "No matching records."))
    wrap.append(result)
    return wrap
  }
  function details() {
    const dl = el("dl", "tm-props")
    for (const { label, value } of current.props)
      dl.append(el("dt", "", label), el("dd", "", value))
    const close = control("close", "Close details", () => setPanel(""))
    return el(
      "section",
      "tm-details",
      el("div", "tm-flex", el("strong", "", current.title), close),
      dl,
    )
  }
  function footer() {
    const prev = control("left", "Previous record", () => step(-1))
    const next = control("right", "Next record", () => step(1))
    prev.disabled = next.disabled = rows.length === 1
    const focus = button("tm-current", current.title, () => setPanel("details"), "Record details")
    const toggleMark = control(
      marked.has(id) ? "check" : "bookmark",
      marked.has(id) ? "Unsave record" : "Save record",
      () => toggle(id),
      marked.has(id),
    )
    return el(
      "div",
      "tm-footer",
      prev,
      el("span", "tm-index", index + 1 + " / " + rows.length),
      next,
      focus,
      toggleMark,
      open ? control("arrow", "Open in Notion", () => openPage(id)) : null,
    )
  }
  function render() {
    if (!active) return
    cleanup?.()
    cleanup = undefined
    recompute()
    const old = document.activeElement
    const label = frame.contains(old) ? old.getAttribute("aria-label") : null
    const keep = frame.contains(old) && old.className
    const parts = [tools()]
    if (error) {
      const message = el("p", "tm-error", error)
      message.setAttribute("role", "alert")
      parts.push(message)
    }
    if (panel === "fields") parts.push(settings())
    if (query && panel !== "list")
      parts.push(
        button(
          "tm-query",
          el("span", "", clip(query, 60), icon("close")),
          () => {
            query = ""
            render()
          },
          "Clear search",
        ),
      )
    if (panel === "list") parts.push(list())
    else if (!current) {
      const message = !table.columns.length
        ? "No readable properties."
        : !model.records.length
          ? "No accessible records."
          : onlySaved
            ? "No saved records in this selection."
            : "No matching records."
      parts.push(el("div", "tm-empty", message))
    } else {
      if (!states.has(medium)) states.set(medium, {})
      const ctx = {
        name: table.name,
        rows,
        current,
        index,
        groupLabel: model.groupLabel,
        state: states.get(medium),
        marked,
        select,
        step,
        inspect: (key) => select(key, true),
        open: openPage,
        toggle,
        refresh: render,
        random: () => step(1 + Math.floor(Math.random() * (rows.length - 1))),
        onCleanup: (fn) => {
          cleanup = fn
        },
      }
      const body = panel === "details" ? details() : media.get(medium)(ctx)
      parts.push(el("div", "tm-stage", body), footer())
    }
    frame.replaceChildren(...parts)
    const controls = Array.from(frame.querySelectorAll("button,select"))
    if (label || keep)
      controls
        .find((b) => (label ? b.getAttribute("aria-label") === label : b.className === keep))
        ?.focus({ preventScroll: true })
  }
  frame.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panel) {
      event.preventDefault()
      if (panel === "list") query = ""
      setPanel("")
      frame.querySelector(".tm-switch select")?.focus()
    }
  })
  render()
  return {
    update(next) {
      const ids = new Set(next.rows.map((r) => r.id))
      for (const key of marked) if (!ids.has(key)) marked.delete(key)
      if (!ids.has(id)) panel = ""
      if (table.rows.some((r) => !ids.has(r.id))) {
        const notes = states.get("Commonplace book")?.annotations
        states = new Map()
        if (notes)
          states.set("Commonplace book", {
            annotations: new Map([...notes].filter(([key]) => ids.has(key))),
          })
      }
      table = next
      model = project(table, choices)
      error = ""
      render()
    },
    destroy() {
      active = false
      cleanup?.()
      frame.remove()
      states.clear()
      marked.clear()
    },
  }
}
