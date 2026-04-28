const express = require("express")
const askAI = require("../aiService")

const router = express.Router()

router.post("/ai", async (req,res)=>{

  const { message } = req.body

  const reply = await askAI(message)

  res.json({ reply })

})

module.exports = router