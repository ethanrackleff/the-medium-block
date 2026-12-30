# The Medium

A read-only [Notion custom block](https://developers.notion.com/custom-blocks/overview) for experiencing a database in nine different media. Pick a record and switch media to keep following it.

## Try it in Notion

Use Node.js 24 and npm 11, a workspace with [custom blocks and Workers enabled](https://www.notion.com/help/custom-blocks), and permission to create Workers.

~~~sh
git clone https://github.com/ethanrackleff/the-medium-block.git
cd the-medium-block
npm install
npm run check
npx --no-install ntn login
npm run deploy
~~~

Choose the same workspace for login and deployment. On an editable page, type **/medium** or choose **/custom → The Medium**. In **Data access**, bind **Records** to a database. No column names are required.

Use **npm run dev** for the local Notion dev shell. Keep the generated workers.json private. Run **npx --no-install ntn workers deploy** for subsequent updates from that checkout.

## Reading

| Medium | Interaction |
| --- | --- |
| Newspaper | Promote any brief to the lead story. |
| Bookshelf | Pull a book forward or move it along the shelf. |
| Index cards | Recall the details before flipping the card. |
| Museum | View a locally drawn print and its record label. |
| Feed | Browse in source order, by date or shuffled. |
| Atlas | Follow shared properties or adjacent titles. |
| Radio | Listen with a local device voice or read the transcript. |
| Letter | Read a templated letter with links to other entries. |
| Word cloud | Choose a word to see the records that use it in their title, excerpt or tags. |

Larger words appear in more records. Each record counts once per word. Search and saved filters also narrow the cloud.

Use the sliders to change the excerpt, grouping or date field. Search covers all loaded properties. Click the current title for details or the arrow to open the page in Notion.

## Data boundaries

The Worker asks for page.read on the connected data source only. The block reads up to 999 active rows and flags partial results. It uses visible row properties, including any drafts the viewer can read. It does not read page bodies or send data to an AI service. Illustrations are procedural. Letters use deterministic text and source fields. Radio requires a local speech voice and starts only on request.

Bookmarks, shelf order and word selections live in memory. They are cleared on reload or reconnection. The block makes no database writes and requests no external origins.

[Block setup](https://developers.notion.com/custom-blocks/quickstart) · [Permissions](https://developers.notion.com/custom-blocks/guides/security)
