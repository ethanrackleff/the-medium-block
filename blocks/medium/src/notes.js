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
function feedPage(ctx, ordered) {
  const size = 5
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
  const items = visible.map((row) => {
    const entry = post(ctx, row)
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
    const tab = button(
      "tm-feed-order",
      mode === "Shuffle" ? label("shuffle", mode) : mode,
      () => {
        state.order = mode
        if (mode === "Shuffle") state.ranks = shuffled(rows)
        const first = ordered()[0]
        if (first.id === ctx.current.id) ctx.refresh()
        else ctx.select(first.id)
      },
    )
    tab.setAttribute("aria-pressed", String(mode === state.order))
    tabs.append(tab)
  }
  const { items, pages } = feedPage(ctx, ordered())
  return el("section", "tm-feed", el("div", "tm-note-head", tabs, pages), ...items)
}

const stopWords = new Set(
  (
    "a about all am an and are as at be been but by can do for from had has have he her here " +
    "his how i if in into is it it's its me more my no not of on or our out she so some than " +
    "that the their them then there these they this to up us was we were what when which who " +
    "will with would you your"
  ).split(" "),
)

function terms(text) {
  const clean = text.normalize("NFC").replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+/gi, " ")
  return clean.match(/\p{L}[\p{L}\p{M}\p{N}]*(?:['’\-][\p{L}\p{M}\p{N}]+)*/gu) || []
}

function vocabulary(rows) {
  const entries = new Map()
  for (const row of rows) {
    const seen = new Set()
    // Count each record once, even when a word also appears in its tags.
    for (const field of [row.title, ...row.tags, row.summary]) {
      for (const word of terms(field)) {
        const key = word.toLowerCase().replaceAll("’", "'").replace(/'s$/, "")
        if (key.length > 36 || stopWords.has(key) || seen.has(key)) continue
        seen.add(key)
        if (!entries.has(key))
          entries.set(key, { key, word: word.replace(/['’]s$/i, ""), rows: [] })
        entries.get(key).rows.push(row)
      }
    }
  }
  return [...entries.values()].sort((a, b) => b.rows.length - a.rows.length).slice(0, 40)
}

export function wordCloud(ctx) {
  const { state, current } = ctx
  const words = vocabulary(ctx.rows)
  if (!words.length) return el("p", "tm-empty", "No words in these titles, excerpts or tags.")
  const selected = words.find((entry) => entry.key === state.word)
  if (!selected) delete state.word
  const page = el("section", "tm-words")
  const cloud = el("div", "tm-cloud")
  const peak = words[0].rows.length
  // Place the most frequent terms in the middle of the wrapping rows.
  const layout = []
  words.forEach((entry, rank) => {
    if (rank % 2) layout.unshift(entry)
    else layout.push(entry)
  })
  for (const entry of layout) {
    const { key, word, rows } = entry
    const count = rows.length
    const weight = peak === 1 ? 0.42 : Math.log(count) / Math.log(peak)
    const b = button(
      "tm-word",
      word,
      () => {
        state.word = entry === selected ? undefined : key
        if (state.word && !rows.includes(current)) ctx.select(rows[0].id)
        else ctx.refresh()
      },
      word + " · " + count + (count === 1 ? " record" : " records"),
    )
    b.style.setProperty("--weight", weight.toFixed(3))
    b.setAttribute("aria-pressed", String(entry === selected))
    if (!selected && rows.includes(current)) b.classList.add("tm-word-current")
    cloud.append(b)
  }
  page.append(cloud)
  if (selected) {
    const list = el("div", "tm-word-matches")
    const heading = el(
      "div",
      "tm-flex",
      el("strong", "", selected.word),
      el(
        "span",
        "",
        selected.rows.length + (selected.rows.length === 1 ? " record" : " records"),
      ),
      button(
        "tm-control",
        icon("close"),
        () => {
          delete state.word
          ctx.refresh()
        },
        "Clear word",
      ),
    )
    list.append(heading)
    for (const row of selected.rows) {
      const focus = button("tm-result", el("span", "", row.title), () => ctx.inspect(row.id))
      if (row === current) focus.setAttribute("aria-current", "true")
      const open = button(
        "tm-control",
        icon("arrow"),
        () => ctx.open(row.id),
        "Open " + row.title,
      )
      list.append(el("div", "tm-flex", focus, open))
    }
    page.append(list)
  } else {
    page.append(el("p", "tm-word-hint", "Choose a word to see its records."))
  }
  return page
}
