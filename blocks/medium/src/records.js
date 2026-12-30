const parts = (value) =>
  (Array.isArray(value) ? value : [value])
    .filter((x) => x != null)
    .map((x) => String(x).trim())
    .filter(Boolean)
const text = (value) => parts(value).join(" · ")
const dateLabel = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})
const timeOf = (value) => {
  const date = text(value)
  if (!/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(date)) return null
  const ms = Date.parse(date)
  if (
    !Number.isFinite(ms) ||
    (date.length === 10 && new Date(ms).toISOString().slice(0, 10) !== date)
  )
    return null
  return ms
}
const link = /^https?:\/\//i
// Use source property IDs for overrides, so renaming a column preserves the mapping.
export function project(table, choices = {}) {
  const { rows, columns } = table
  const title = columns.find((c) => c.type === "title") || columns[0]
  const available = columns.filter((c) => c !== title && rows.some((r) => text(r.values[c.key])))
  const texts = available.filter((c) => c.type === "text")
  const groups = available.filter((c) => ["category", "location", "boolean"].includes(c.type))
  const dates = available.filter((c) => c.type === "date")
  const pick = (key, defaultField) =>
    choices[key] === "" ? null : available.find((c) => c.key === choices[key]) || defaultField
  const length = (c) =>
    rows.reduce((sum, r) => {
      const s = text(r.values[c.key])
      return sum + (link.test(s) ? 0 : Math.min(s.length, 350))
    }, 0)
  const prose = texts
    .map((c) => [c, length(c)])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
  const summary = pick("summary", prose[0]?.[0])
  const category = pick("category", groups[0])
  const date = pick("date", dates[0])
  const records = rows.map((r, i) => {
    const read = (c) => (c ? text(r.values[c.key]) : "")
    const time = timeOf(read(date))
    const props = available.map((c) => ({ label: c.label, value: read(c) })).filter((p) => p.value)
    const tags = new Set(
      [category, ...groups].filter(Boolean).flatMap((c) => parts(r.values[c.key])),
    )
    const value = read(summary)
    return {
      id: r.id,
      title: read(title) || "Untitled " + (i + 1),
      summary: link.test(value) && choices.summary === undefined ? "" : value,
      group: category ? parts(r.values[category.key])[0] || "" : "",
      tags: [...tags],
      date: time == null ? "" : dateLabel.format(time),
      time,
      props,
    }
  })
  return {
    records,
    available,
    dates,
    groupLabel: category?.label || "",
    fields: { category, summary, date },
  }
}
