import { runAgent } from "../mcp/agent.js"

export async function chat(req, res) {

  const { message } = req.body

  console.log("AI REQUEST RECEIVED:", message)

  const reply = await runAgent(message)

  console.log("AI RESPONSE:", reply)

  res.json({ reply })
}