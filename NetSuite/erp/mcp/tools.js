import { getInvoices } from "./dbQuery.js"

export async function runTool(toolName) {

  if (toolName === "get_invoices") {

    return new Promise((resolve) => {
      getInvoices((data) => {
        resolve(JSON.stringify(data))
      })
    })

  }

  return "Tool not found"
}