import { el, button, clip, icon } from "./dom.js"

function seed(text) {
  let n = 2166136261
  for (const c of text) n = Math.imul(n ^ c.codePointAt(0), 16777619)
  return n >>> 0
}

const number = (n) => String(n).padStart(2, "0")
const cloth = [
  "#1c5352",
  "#913b2a",
  "#734021",
  "#344b6e",
  "#594557",
  "#495438",
  "#6e302c",
  "#344247",
]

function boundBook(ctx, row, index) {
  const active = row.id === ctx.current.id
  const hash = seed(row.id)
  const book = button(
    "tm-volume",
    null,
    () => (active ? ctx.inspect(row.id) : ctx.select(row.id)),
    row.title,
  )
  book.title = row.title
  book.setAttribute("aria-pressed", String(active))
  book.style.setProperty("--cloth", cloth[seed(row.group || row.title) % cloth.length])
  book.style.setProperty("--drop", (hash % 7) * 4 + "px")
  book.style.setProperty("--tone", 88 + (hash % 28) + "%")
  const spine = el(
    "span",
    "tm-spine",
    el("span", "", row.title),
    el("small", "", number(index + 1)),
  )
  book.append(spine)
  if (active) {
    const face = el(
      "span",
      "tm-cover",
      el("small", "", clip(row.group || ctx.name, 26)),
      el("span", "tm-cover-title", clip(row.title, 64)),
      el("i", "tm-printer-mark"),
      el("small", "", number(index + 1)),
    )
    if (row.title.length > 30) face.classList.add("tm-long")
    book.append(face)
  }
  return book
}

export function shelf(ctx) {
  const { rows, current, state } = ctx
  const order = new Map((state.order || []).map((id, i) => [id, i]))
  const sorted = [...rows].sort(
    (a, b) => (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size),
  )
  const pos = sorted.findIndex((r) => r.id === current.id)
  const size = 10,
    start = Math.floor(pos / size) * size
  const page = sorted.slice(start, start + size)
  const shift = (delta) => {
    const target = pos + delta
    if (target < 0 || target >= sorted.length) return
    ;[sorted[pos], sorted[target]] = [sorted[target], sorted[pos]]
    state.order = sorted.map((row) => row.id)
    ctx.refresh()
  }
  const header = el("div", "tm-shelf-head", el("span", "", "Shelf " + number(start / size + 1)))
  if (rows.length > size) {
    const back = button(
      "",
      icon("left"),
      () => ctx.select(sorted[Math.max(0, start - size)].id),
      "Previous shelf",
    )
    const next = button(
      "",
      icon("right"),
      () => ctx.select(sorted[Math.min(rows.length - 1, start + size)].id),
      "Next shelf",
    )
    back.disabled = start === 0
    next.disabled = start + size >= rows.length
    header.prepend(back)
    header.append(next)
  }
  const deck = el("div", "tm-volumes")
  deck.style.setProperty("--slots", String(Math.max(1, page.length - 1)))
  deck.style.setProperty("--volumes", String(page.length))
  if (page.length <= 4) deck.classList.add("tm-few")
  page.forEach((row, i) => deck.append(boundBook(ctx, row, start + i)))
  const caption = el(
    "div",
    "tm-shelf-caption",
    button("tm-volume-title", current.title, () => ctx.inspect(current.id)),
  )
  if (rows.length > 1) {
    const left = button("", icon("left"), () => shift(-1), "Move book left")
    const right = button("", icon("right"), () => shift(1), "Move book right")
    left.disabled = pos === 0
    right.disabled = pos === rows.length - 1
    caption.append(el("div", "tm-book-move", left, "Move", right))
  }
  return el("section", "tm-shelf", header, deck, caption)
}

function svg(tag, attrs) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag)
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value)
  return element
}

// A deterministic print stays attached to its record as a collection is filtered or reordered.
function print(row) {
  const hash = seed(row.id)
  const [ground, ink, pigment, wash] = [
    ["#ece2cb", "#172e34", "#c84e2d", "#cdad63"],
    ["#f3e8d4", "#2b3446", "#275792", "#dd7953"],
    ["#f0e8d6", "#193635", "#397969", "#d7912b"],
    ["#ede6db", "#3a2d38", "#9b453a", "#cdacbb"],
    ["#eee9d8", "#243241", "#486790", "#b0bb97"],
    ["#ede5cc", "#202925", "#af571d", "#77916b"],
  ][seed(row.title) % 6]
  const art = svg("svg", { viewBox: "0 0 300 356", "aria-hidden": "true" })
  const rect = (x, y, width, height, fill) => art.append(svg("rect", { x, y, width, height, fill }))
  const circle = (cx, cy, r, fill) => art.append(svg("circle", { cx, cy, r, fill }))
  const draw = (d, stroke, width = 2) =>
    art.append(svg("path", { d, stroke, "stroke-width": width, fill: "none" }))
  const off = ((hash >>> 8) % 45) - 22
  rect(0, 0, 300, 356, ground)
  switch (hash % 4) {
    case 0:
      circle(164 + off, 120, 86, pigment)
      rect(0, 180, 300, 176, wash)
      for (let i = 0; i < 25; i++) {
        const d = i * 8
        draw("M-10 " + (185 + d) + " Q130 " + (84 + d + off) + " 310 " + (219 + d), ink, 3)
      }
      rect(49, 0, 6, 356, ink)
      break
    case 1:
      rect(0, 0, 149, 356, pigment)
      circle(150, 174 + off, 118, ink)
      circle(150, 174 + off, 84, ground)
      circle(150, 174 + off, 59, wash)
      for (let x = 150; x <= 300; x += 6) draw("M" + x + " 15v323", ink, 2)
      circle(150, 174 + off, 19, ink)
      break
    case 2:
      rect(150, 0, 150, 356, wash)
      circle(88, 75, 39 + off / 3, pigment)
      for (let j = 0; j < 7; j++) rect(34 + j * 38, 310 - j * 38, 270, 46 + j * 38, ink)
      for (let i = 0; i < 12; i++) draw("M" + (86 + i * 10) + " 356l300 -300", ground, 2)
      break
    default:
      rect(0, 228, 300, 128, ink)
      circle(170 + off, 182, 93, pigment)
      for (let i = 0; i < 13; i++) {
        const x = 24 + i * 7,
          r = 105 - i * 7
        draw(
          "M" + x + " 356V150a" + r + " " + r + " 0 0 1 " + 2 * r + " 0V356",
          i % 3 === 0 ? wash : ink,
          4,
        )
      }
      circle(130, 228, 19, ground)
  }
  return art
}

export function museum(ctx) {
  const { current: row, state } = ctx
  const expanded = state.enlarged === row.id
  const frame = button(
    "tm-print",
    print(row),
    () => {
      state.enlarged = expanded ? null : row.id
      ctx.refresh()
    },
    expanded ? "Reduce generated print" : "Enlarge generated print",
  )
  frame.setAttribute("aria-expanded", String(expanded))
  const caption = el(
    "div",
    "tm-plaque",
    el("small", "", "Exhibit " + number(ctx.index + 1)),
    button("tm-exhibit-title", row.title, () => ctx.inspect(row.id)),
    el("em", "", [row.group, row.date].filter(Boolean).join(" · ")),
  )
  const note =
    row.summary ||
    row.props
      .filter((p) => p.value !== row.group && p.value !== row.date)
      .slice(0, 2)
      .map((p) => p.label + " · " + p.value)
      .join("\n")
  if (note) caption.append(el("p", "", clip(note, 310)))
  return el(
    "section",
    expanded ? "tm-museum tm-enlarged" : "tm-museum",
    el("div", "tm-frame", frame),
    caption,
  )
}

const normalize = (s) => s.trim().toLowerCase()
function properties(ctx, row) {
  const tags = new Set(row.tags)
  const pairs = row.props.flatMap(({ label, value }) => {
    const parts = value.split(" · ")
    return parts.length > 1 && parts.every((tag) => tags.has(tag))
      ? parts.map((tag) => [label, tag])
      : [[label, value]]
  })
  if (row.group && ctx.groupLabel) pairs.push([ctx.groupLabel, row.group])
  return new Map(
    pairs
      .filter(([, v]) => v && v.trim() && v.length <= 140)
      .map(([label, value]) => [
        JSON.stringify([normalize(label), normalize(value)]),
        { label, value },
      ]),
  )
}

function routes(ctx) {
  const keys = properties(ctx, ctx.current)
  const adjacent = new Map()
  for (const row of ctx.rows) {
    if (row.id === ctx.current.id) continue
    for (const key of properties(ctx, row).keys()) {
      if (!keys.has(key)) continue
      if (!adjacent.has(key)) adjacent.set(key, { ...keys.get(key), key, rows: [] })
      adjacent.get(key).rows.push(row)
    }
  }
  const groups = [...adjacent.values()].sort((a, b) => b.rows.length - a.rows.length)
  if (!groups.length && ctx.rows.length > 1) {
    const alpha = [...ctx.rows].sort((a, b) => a.title.localeCompare(b.title))
    const i = alpha.findIndex((row) => row.id === ctx.current.id)
    groups.push({
      key: "alpha",
      label: "A–Z",
      value: "Adjacent titles",
      rows: [alpha[i - 1], alpha[i + 1]].filter(Boolean),
    })
  }
  return groups
}

export function atlas(ctx) {
  const { current, state } = ctx
  const groups = routes(ctx)
  const first = state.routeOwner === current.id && state.allRoutes ? groups : groups.slice(0, 5)
  const active = first.find((g) => g.key === state.route) || first[0]
  const origin = button("tm-origin", el("span", "", current.title), () => ctx.inspect(current.id))
  const map = el("section", "tm-atlas", origin)
  if (!active) {
    map.append(el("span", "tm-lone", "One record"))
    return map
  }
  const network = el("div", "tm-routes")
  for (const [i, route] of first.entries()) {
    const chosen = route === active
    const label = el(
      "span",
      "tm-route-name",
      el("small", "", route.label),
      el("span", "", route.value),
    )
    const track = button("tm-track", label, () => {
      state.route = route.key
      state.routeOwner = current.id
      state.stops = 5
      ctx.refresh()
    })
    track.append(el("span", "tm-count", String(route.rows.length)))
    track.setAttribute("aria-pressed", String(chosen))
    const line = el("div", "tm-route", track)
    line.style.setProperty(
      "--route",
      ["#a34c31", "#29625e", "#465685", "#795677", "#817024"][i % 5],
    )
    if (chosen) {
      const max = state.routeOwner === current.id ? state.stops || 5 : 5
      const list = el("div", "tm-stops")
      for (const row of route.rows.slice(0, max)) {
        list.append(button("tm-stop", row.title, () => ctx.select(row.id)))
      }
      if (max < route.rows.length)
        list.append(
          button(
            "tm-station-more",
            "+" + (route.rows.length - max),
            () => {
              state.routeOwner = current.id
              state.stops = max + 10
              ctx.refresh()
            },
            "Show more records",
          ),
        )
      line.append(list)
    }
    network.append(line)
  }
  if (groups.length > 5)
    network.append(
      button(
        "tm-station-more",
        first.length === groups.length ? "Fewer routes" : "+" + (groups.length - 5) + " routes",
        () => {
          state.routeOwner = current.id
          state.allRoutes = first.length !== groups.length
          state.route = groups[0].key
          state.stops = 5
          ctx.refresh()
        },
      ),
    )
  map.append(network)
  return map
}
