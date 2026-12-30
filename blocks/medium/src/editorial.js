import { el, button, clip, icon } from "./dom.js"

const number = (n) => String(n).padStart(2, "0")
const span = (cls, ...content) => el("span", cls, ...content)
const line = (row) => [row.group, row.date].filter(Boolean).join("  ·  ")
const extras = (row) =>
  row.props.filter((p) => ![row.title, row.group, row.date, row.summary].includes(p.value))

function story(ctx, row, lead) {
  const block = button(
    lead ? "tm-lead" : "tm-brief",
    null,
    () => (lead ? ctx.inspect(row.id) : ctx.select(row.id)),
    (lead ? "Inspect " : "Feature ") + row.title,
  )
  const byline = line(row)
  if (byline) block.append(span("tm-imprint", clip(byline, 70)))
  block.append(span("tm-headline", clip(row.title, lead ? 124 : 72)))
  const synopsis =
    row.summary ||
    extras(row)
      .slice(0, lead ? 3 : 1)
      .map((p) => p.label + " · " + p.value)
      .join("  /  ")
  if (synopsis && (lead || !byline)) block.append(span("tm-deck", clip(synopsis, lead ? 310 : 84)))
  if (lead) {
    const plate = span("tm-blockprint", span(""), span(""), span(""))
    plate.setAttribute("aria-hidden", "true")
    block.prepend(plate)
  }
  return block
}

// An edition keeps its five stories together as a different headline takes the lead.
export function newspaper(ctx) {
  const first = Math.floor(ctx.index / 5) * 5
  const briefs = ctx.rows.slice(first, first + 5).filter((r) => r.id !== ctx.current.id)
  const top = el(
    "header",
    "tm-nameplate",
    span("tm-imprint", "Edition " + number(first / 5 + 1)),
    el("h2", "", "The Medium"),
    span("tm-imprint", ctx.rows.length + (ctx.rows.length === 1 ? " entry" : " entries")),
  )
  const columns = el("div", "tm-columns", story(ctx, ctx.current, true))
  if (briefs.length) {
    columns.append(el("div", "tm-briefs", ...briefs.map((r) => story(ctx, r, false))))
  }
  return el("article", "tm-press", top, columns)
}

function reference(ctx, row) {
  return button(
    "tm-letter-link",
    clip(row.title, 92),
    () => (ctx.current.id === row.id ? ctx.inspect(row.id) : ctx.select(row.id)),
    row.title,
  )
}

export function letter(ctx) {
  const { current: row, rows } = ctx
  const stamp = span("tm-postmark", "M")
  stamp.setAttribute("aria-hidden", "true")
  const paper = el(
    "article",
    "tm-letter",
    el("header", "", span("tm-imprint", clip(line(row) || ctx.name, 92)), stamp),
    el("p", "tm-salutation", "Dear reader,"),
    el(
      "p",
      "",
      "I’ve enclosed ",
      reference(ctx, row),
      " from ",
      el("em", "", clip(ctx.name, 80), ""),
      ".",
    ),
  )
  if (row.summary) paper.append(el("blockquote", "", clip(row.summary, 530)))
  else {
    const values = extras(row).slice(0, 3)
    if (values.length)
      paper.append(
        el(
          "blockquote",
          "",
          ...values.map((p) =>
            span("tm-enclosure", span("tm-imprint", clip(p.label, 36)), clip(p.value, 112)),
          ),
        ),
      )
  }
  if (rows.length > 1) {
    const others = rows.filter((r) => r.id !== row.id)
    const related = row.group ? others.filter((r) => r.group === row.group) : []
    const [one, two] = related.length ? related : others
    paper.append(
      el(
        "p",
        "",
        related.length ? "You’ll find " : "Read it alongside ",
        reference(ctx, one),
        two ? " and " : null,
        two ? reference(ctx, two) : null,
        related.length ? " in the same group." : ".",
      ),
    )
  }
  paper.append(el("p", "tm-signature", "Yours,", el("br", ""), el("em", "", "The Medium")))
  return el("div", "tm-letter-tray", paper)
}

function pageTitle(ctx, row) {
  if (!row) return el("th", "", "A second entry is needed.")
  return el(
    "th",
    "",
    button("tm-book-title", clip(row.title, 94), () => ctx.open(row.id), "Open " + row.title),
  )
}

function fields(row) {
  const entries = new Map(row.props.map((p) => [p.label, p.value]))
  if (!entries.size && row.summary) entries.set("Excerpt", row.summary)
  return entries
}

function pairTools(ctx, other) {
  const tools = el("div", "tm-pair-tools")
  const choices = ctx.rows.filter((r) => r.id !== ctx.current.id)
  const candidates = choices.filter((r) => r.id !== other.id)
  const swap = () => {
    ctx.state.partner = ctx.current.id
    ctx.select(other.id)
  }
  tools.append(button("tm-pair-action", "Swap", swap, "Swap pages"))
  if (candidates.length) {
    const chooser = el("select", "tm-choose-page")
    chooser.setAttribute("aria-label", "Choose right page")
    for (const row of choices) {
      const option = el("option", "", clip(row.title, 100))
      option.value = row.id
      option.selected = row.id === other.id
      chooser.append(option)
    }
    chooser.addEventListener("change", () => {
      ctx.state.partner = chooser.value
      ctx.refresh()
    })
    const shuffle = button(
      "tm-pair-action",
      icon("shuffle"),
      () => {
        ctx.state.partner = candidates[Math.floor(Math.random() * candidates.length)].id
        ctx.refresh()
      },
      "Shuffle right page",
    )
    tools.append(chooser, shuffle)
  }
  return tools
}

export function facing(ctx) {
  const { current, rows, state } = ctx
  const other =
    rows.find((r) => r.id === state.partner && r.id !== current.id) ||
    (rows.length > 1 ? rows[(ctx.index + 1) % rows.length] : null)
  const left = fields(current)
  const right = other ? fields(other) : new Map()
  const labels = [...new Set([...left.keys(), ...right.keys()])]
  const sheet = el(
    "table",
    "tm-spread",
    el("thead", "", el("tr", "", pageTitle(ctx, current), pageTitle(ctx, other))),
  )
  sheet.setAttribute("aria-label", "Facing pages")
  const body = el("tbody", "")
  for (const label of labels) {
    const a = left.get(label),
      b = right.get(label)
    const cell = (value) =>
      el("td", "", span("tm-imprint", label), span("", value ? clip(value, 230) : "—"))
    body.append(el("tr", a && a === b ? "tm-shared" : "", cell(a), cell(b)))
  }
  const folio = (record) => el("td", "", record ? number(rows.indexOf(record) + 1) : "")
  sheet.append(body, el("tfoot", "", el("tr", "", folio(current), folio(other))))
  return el("div", "tm-facing", sheet, other ? pairTools(ctx, other) : null)
}
