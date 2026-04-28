const memory = []

export function saveMessage(role, content) {
  memory.push({ role, content })

  if (memory.length > 10) {
    memory.shift()
  }
}

export function getMemory() {
  return memory
}