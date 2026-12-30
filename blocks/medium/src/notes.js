import { el, button, clip, icon } from "./dom.js"

function mark(ctx, row) {
  const saved = ctx.marked.has(row.id)
  const toggle = button(
    "tm-note-mark",
    icon(saved ? "check" : "bookmark"),
    () => ctx.toggle(row.id),
    (saved ? "Unsave " : "Save ") + row.title,
  )
  toggle.setAttribute("aria-pressed", String(saved))
  return toggle
}

const number = (value) => String(value).padStart(2, "0")
const label = (symbol, name) => el("span", "tm-note-label", icon(symbol), name)

export function cards(ctx) {
  const { current: row, state } = ctx
  if (state.card !== row.id) {
    state.card = row.id
    state.back = false
  }
  const flip = () => {
    state.back = !state.back
    ctx.refresh()
  }
  const top = el(
    "div",
    "tm-card-top",
    el("span", "", clip(row.group || ctx.name, 50)),
    el("span", "", number(ctx.index + 1) + " / " + number(ctx.rows.length)),
  )
  const body = el("div", "tm-card-body")
  if (!state.back) {
    body.append(el("h2", "tm-card-question", clip(row.title, 136)))
  } else {
    if (row.summary) body.append(el("p", "tm-card-answer", clip(row.summary, 300)))
    const fields = row.props.filter((p) => p.value !== row.summary)
    if (fields.length) {
      const facts = el("dl", "tm-card-facts")
      for (const { label, value } of fields.slice(0, row.summary ? 3 : 5)) {
        facts.append(el("dt", "", clip(label, 34)), el("dd", "", clip(value, 90)))
      }
      body.append(facts)
    }
    if (!body.childElementCount) body.append(el("p", "tm-card-answer", clip(row.title, 340)))
  }
  const card = el("article", "tm-card-sheet", top, body)
  const flipButton = button("tm-card-flip", state.back ? "Show front" : "Flip card", flip)
  flipButton.setAttribute("aria-pressed", String(state.back))
  const controls = el("div", "tm-card-controls", flipButton)
  if (ctx.rows.length > 1)
    controls.append(
      button("tm-card-shuffle", label("shuffle", "Shuffle"), () => {
        state.back = false
        ctx.random()
      }),
    )
  return el("div", "tm-cards", el("div", "tm-card-pile", card), controls)
}

// Keep long sources bounded while following the same record across media.
function spread(ctx, ordered, size, render) {
  const start = Math.floor(ordered.findIndex((row) => row.id === ctx.current.id) / size) * size
  const visible = ordered.slice(start, start + size)
  const pages = el("div", "tm-note-pages")
  if (ordered.length > size) {
    for (const delta of [-1, 1]) {
      const target = ordered[start + delta * size]
      const go = button(
        "tm-note-turn",
        icon(delta < 0 ? "left" : "right"),
        () => ctx.select(target.id),
        delta < 0 ? "Previous page" : "Next page",
      )
      go.disabled = !target
      pages.append(go)
    }
    pages.prepend(
      el("span", "", start + 1 + "–" + (start + visible.length) + " / " + ordered.length),
    )
  }
  const items = visible.map((row, offset) => {
    const entry = render(ctx, row, start + offset)
    if (row.id === ctx.current.id) entry.setAttribute("aria-current", "true")
    return entry
  })
  return { items, pages }
}

function post(ctx, row) {
  const source = row.group || ctx.name
  const stamp = el("span", "tm-feed-stamp", Array.from(source)[0]?.toUpperCase() || "·")
  stamp.setAttribute("aria-hidden", "true")
  const preview = el(
    "span",
    "tm-feed-copy",
    el("span", "tm-feed-byline", clip(source, 54), row.date ? el("span", "", row.date) : null),
    el("strong", "", clip(row.title, 130)),
  )
  const body =
    row.summary ||
    row.props
      .filter((p) => p.value !== row.group && p.value !== row.date)
      .slice(0, 2)
      .map((p) => p.label + " · " + p.value)
      .join("   ")
  if (body) preview.append(el("span", "tm-feed-text", clip(body, 260)))
  return el(
    "article",
    "tm-feed-post",
    stamp,
    button("tm-feed-read", preview, () => ctx.inspect(row.id)),
    mark(ctx, row),
  )
}

function shuffled(rows) {
  const order = rows.map((r) => r.id)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return new Map(order.map((id, i) => [id, i]))
}

export function feed(ctx) {
  const { state, rows } = ctx
  const dated = rows.some((row) => Number.isFinite(row.time))
  if (!state.order || (!dated && state.order === "Newest"))
    state.order = dated ? "Newest" : "Source"
  function ordered() {
    if (state.order === "Newest")
      return [...rows].sort((a, b) => (b.time ?? -Infinity) - (a.time ?? -Infinity))
    if (state.order === "Shuffle")
      return [...rows].sort(
        (a, b) => (state.ranks.get(a.id) ?? Infinity) - (state.ranks.get(b.id) ?? Infinity),
      )
    return rows
  }
  if (rows.length === 1) return el("section", "tm-feed", post(ctx, rows[0]))
  const tabs = el("div", "tm-feed-tabs")
  for (const mode of dated ? ["Newest", "Source", "Shuffle"] : ["Source", "Shuffle"]) {
    const tab = button("tm-feed-order", mode === "Shuffle" ? label("shuffle", mode) : mode, () => {
      state.order = mode
      if (mode === "Shuffle") state.ranks = shuffled(rows)
      const first = ordered()[0]
      if (first.id === ctx.current.id) ctx.refresh()
      else ctx.select(first.id)
    })
    tab.setAttribute("aria-pressed", String(mode === state.order))
    tabs.append(tab)
  }
  const { items, pages } = spread(ctx, ordered(), 5, post)
  return el("section", "tm-feed", el("div", "tm-note-head", tabs, pages), ...items)
}

function excerpt(ctx, row, i) {
  const book = ctx.state.annotations
  const source = button(
    "tm-common-source",
    el("span", "", clip(row.title, 96), icon("arrow")),
    () => ctx.inspect(row.id),
  )
  const text = el("div", "tm-common-entry")
  if (row.summary) {
    text.append(el("blockquote", "", clip(row.summary, 340)), source)
  } else {
    text.append(source)
    const caption = [row.group, row.date].filter(Boolean).join(" · ")
    if (caption) text.append(el("small", "", clip(caption, 90)))
  }
  const note = el("textarea", "tm-common-note")
  note.rows = 3
  note.placeholder = "Margin note…"
  note.setAttribute("aria-label", "Margin note for " + row.title)
  note.value = book.get(row.id) || ""
  note.addEventListener("input", () => {
    if (note.value) book.set(row.id, note.value)
    else book.delete(row.id)
  })
  return el(
    "article",
    "tm-common-leaf",
    el("div", "tm-common-mark", number(i + 1), mark(ctx, row)),
    text,
    note,
  )
}

export function commonplace(ctx) {
  ctx.state.annotations ??= new Map()
  const { items, pages } = spread(ctx, ctx.rows, 4, excerpt)
  return el(
    "section",
    "tm-common",
    el("div", "tm-note-head", el("span", "tm-common-caption", "Notes stay in this session"), pages),
    ...items,
  )
}
