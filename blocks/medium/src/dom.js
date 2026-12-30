export function el(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  for (const child of children.flat()) {
    if (child != null && child !== false) node.append(child)
  }
  return node
}
export function button(className, content, click, label) {
  const b = el("button", className, content)
  b.type = "button"
  if (label) {
    b.title = label
    b.setAttribute("aria-label", label)
  }
  b.addEventListener("click", click)
  return b
}
export function clip(s, n = 90) {
  const t = String(s ?? "")
  if (t.length <= n) return t
  return (
    t
      .slice(0, n - 1)
      .replace(/[\uD800-\uDBFF]$/, "")
      .trimEnd() + "…"
  )
}
const paths = {
  left: "M12.5 4.5 7 10l5.5 5.5",
  right: "m7.5 4.5 5.5 5.5-5.5 5.5",
  down: "m5 8 5 5 5-5",
  shuffle: "M2 5h2q3 0 6 5t6 5h2m-3-3 3 3-3 3M2 15h2q2 0 4-3M12 8q2-3 4-3h2m-3-3 3 3-3 3",
  arrow: "M4 16 16 4M6 4h10v10",
  bookmark: "M5 3q0-1 1-1h8q1 0 1 1v15l-5-3.5L5 18z",
  check: "m3 10 4 4L17 4",
  close: "m5 5 10 10M5 15 15 5",
  list: "M3 5h1m4 0h9M3 10h1m4 0h9M3 15h1m4 0h9",
  search: "M14 8.5a5.75 5.75 0 1 1-11.5 0 5.75 5.75 0 1 1 11.5 0M12.5 12.5l5 5",
  play: "M5 3 16 10 5 17Z",
  stop: "M4 4H16V16H4Z",
  sheets: "m3 4 12-2 2 13-12 2ZM6 7l6-1m-5.5 4L13 9M7 13l3-.5",
  options:
    "M2 6h4m4 0h8M2 14h8m4 0h4M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M14 14a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
}
export function icon(name) {
  const ns = "http://www.w3.org/2000/svg"
  const svg = document.createElementNS(ns, "svg")
  const p = document.createElementNS(ns, "path")
  for (const [k, v] of Object.entries({
    viewBox: "0 0 20 20",
    height: 16,
    width: 16,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.55,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(k, String(v))
  p.setAttribute("d", paths[name])
  svg.append(p)
  return svg
}
