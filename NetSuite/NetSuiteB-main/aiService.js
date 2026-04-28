const axios = require("axios")

async function askAI(message) {

  const res = await axios.post(
    "http://localhost:5000/api/chat",
    { message }
  )

  return res.data.reply
}

module.exports = askAI