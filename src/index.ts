import { Worker } from "@notionhq/workers"

const worker = new Worker()
export default worker

worker.customBlock("medium", {
  path: "./blocks/medium",
  command: "npx --no-install vite build --base ./",
  output: "dist",
  name: "The Medium",
  slashCommand: "medium",
  description: "Read one database in nine forms, from a newspaper to a word cloud.",
  dataSources: {
    records: { name: "Records", description: "Choose the database you want to explore." },
  },
  grants: [{ action: "page.read", resource: "data_source:records" }],
})
