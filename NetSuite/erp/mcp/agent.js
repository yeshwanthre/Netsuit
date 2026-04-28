import { searchDocs } from "./rag.js"
import { buildPrompt } from "./promptBuilder.js"
import { askOllama } from "../services/ollamaService.js"
import { saveMessage, getMemory } from "./memory.js"

export async function runAgent(question) {

  console.log("===== MCP AGENT START =====")
  console.log("User question:", question)

  const docs = searchDocs(question)
  console.log("RAG docs found:", docs)

  const memory = getMemory()
  console.log("Memory:", memory)

  const prompt = buildPrompt(question, memory, docs)

  const answer = await askOllama(prompt)

  console.log("AI answer generated")

  saveMessage("user", question)
  saveMessage("assistant", answer)

  console.log("===== MCP AGENT END =====")

  return answer
}