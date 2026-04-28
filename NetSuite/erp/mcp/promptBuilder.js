export function buildPrompt(question, memory, docs) {

  const history = memory
    .map(m => `${m.role}: ${m.content}`)
    .join("\n")

  const contextDocs = docs
    .map(d => `Title: ${d.title}\nContent: ${d.content}`)
    .join("\n\n")

  return `
You are an AI assistant for NetSuite ERP.

Use the provided ERP documentation FIRST.
If the answer exists in the documentation, respond using that information.

ERP DOCUMENTATION:
${contextDocs}

Conversation History:
${history}

User Question:
${question}

Answer clearly and briefly.
`
}