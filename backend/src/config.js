const PORT = Number(process.env.PORT || 8080)
const MONGODB_URI = process.env.MONGODB_URI || ""
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:3000"

module.exports = { PORT, MONGODB_URI, FRONTEND_ORIGIN }
