import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const docsPath = path.join(__dirname, "../vectorStore/documents.json")

const docs = JSON.parse(fs.readFileSync(docsPath, "utf-8"))

export function searchDocs(query) {

  const results = docs.filter(doc =>
    doc.content.toLowerCase().includes(query.toLowerCase())
  )

  return results.slice(0, 2)
}