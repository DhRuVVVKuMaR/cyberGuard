const mongoose = require("mongoose")
const { MONGODB_URI } = require("./config")

async function connectDb() {
  if (!MONGODB_URI) throw new Error("MONGODB_URI is required")
  mongoose.set("strictQuery", true)
  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000
  })
  return mongoose.connection
}

module.exports = { connectDb }
