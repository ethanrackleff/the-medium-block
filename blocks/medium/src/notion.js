// Column IDs survive renames and do not require manual property mappings.
const types = new Map([
  ["title", "title"],
  ["rich_text", "text"],
  ["number", "number"],
  ["checkbox", "boolean"],
  ["select", "category"],
  ["multi_select", "category"],
  ["status", "category"],
  ["date", "date"],
  ["place", "location"],
  ["people", "category"],
  ["relation", "category"],
  ["files", "text"],
  ["created_by", "category"],
  ["last_edited_by", "category"],
  ["created_time", "date"],
  ["last_edited_time", "date"],
  ["verification", "category"],
  ...["email", "url", "phone_number", "unique_id", "formula", "rollup", "button"].map((type) => [
    type,
    "text",
  ]),
])

// Keep references comparable without asking for access to profiles or other databases.
function referenceLabels() {
  const labels = new Map()
  return (item, kind) => {
    if (item?.name) return item.name
    if (!item?.id) return null
    const group = item.object === "group" ? "Group" : kind
    if (!labels.has(group)) labels.set(group, new Map())
    const ids = labels.get(group)
    if (!ids.has(item.id)) ids.set(item.id, group + " " + (ids.size + 1))
    return ids.get(item.id)
  }
}

function readValue(property, labelFor) {
  if (!property || property.restricted || !types.has(property.type)) return null
  const type = property.type
  const field = type.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
  const value = property[field] ?? property[type]
  if (value == null) return null
  switch (type) {
    case "title":
    case "rich_text":
      return value.map((part) => part.plainText ?? part.plain_text ?? "").join("")
    case "select":
    case "status":
      return value.name ?? null
    case "multi_select":
    case "files":
      return value.map((item) => item.name).filter(Boolean)
    case "date":
      return value.start ?? null
    case "place":
      return (
        value.name ||
        value.address ||
        (Number.isFinite(value.latitude) && Number.isFinite(value.longitude)
          ? [value.latitude, value.longitude].join(", ")
          : null)
      )
    case "created_by":
    case "last_edited_by":
      return labelFor(value, "Person")
    case "people":
    case "relation":
      return value
        .map((item) => labelFor(item, type === "people" ? "Person" : "Page"))
        .filter(Boolean)
    default:
      return typeof value === "string" || typeof value === "boolean" || Number.isFinite(value)
        ? value
        : null
  }
}

function tableMapper(binding) {
  const columns = Object.entries(binding.getPropertiesById())
    .filter(([, field]) => field && !field.restricted && types.has(field.type))
    .map(([key, field]) => ({ key, label: field.name, type: types.get(field.type) }))
  const name = binding.getTitle()?.trim() || "Untitled database"
  const labelFor = referenceLabels()
  return (items) => {
    const rows = []
    for (const { page, data } of items) {
      if (data.isArchived || data.inTrash) continue
      const values = Object.fromEntries(
        columns.map(({ key }) => [key, readValue(data.getPropertyById(key), labelFor)]),
      )
      rows.push({ id: page.target.pageId, values })
    }
    return { name, columns, rows }
  }
}

// Each source change invalidates both the previous query and its page handles.
export function subscribe(source, openPage, render) {
  let active = true
  let generation = 0
  let stopQuery
  const stopSource = source.subscribe((binding) => {
    if (!active) return
    const current = ++generation
    stopQuery?.()
    stopQuery = undefined
    if (binding.status === "error") return render({ error: binding.error.message })
    if (binding.type === "loading") return render({ loading: true })
    if (binding.type === "not_bound")
      return render({ message: "Choose a database under Data access to start exploring." })
    if (binding.type !== "available")
      return render({
        message: "This database is unavailable. Check your access or choose another database.",
      })

    render({ loading: true })
    const toTable = tableMapper(binding)
    let ids = new Set()
    async function open(id) {
      if (!active || current !== generation || !ids.has(id))
        throw new Error("This record is no longer available.")
      const result = await openPage(source.page(id), { mode: "side_peek" })
      if (result.status === "error") throw new Error(result.error.message)
    }

    stopQuery = source.createQuery({ archiveStatus: "active" }).subscribe({
      limit: 999,
      onSnapshot(snapshot) {
        if (!active || current !== generation) return
        ids.clear()
        if (snapshot.status === "loading") return render({ loading: true })
        if (snapshot.status === "error") return render({ error: snapshot.error.message })
        const table = toTable(snapshot.items)
        ids = new Set(table.rows.map((row) => row.id))
        const message = snapshot.hasMore
          ? "Notion returned only the first " +
            table.rows.length +
            " records. All counts refer to this subset."
          : ""
        render({ table, open, message })
      },
    })
  })
  return () => {
    if (!active) return
    active = false
    stopSource()
    stopQuery?.()
  }
}
