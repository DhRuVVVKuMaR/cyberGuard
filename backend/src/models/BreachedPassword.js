const mongoose = require("mongoose")

const BreachedPasswordSchema = new mongoose.Schema(
  {
    value: { type: String, required: true, unique: true, index: true }
  },
  { timestamps: true }
)

BreachedPasswordSchema.pre("save", function (next) {
  if (typeof this.value === "string") this.value = this.value.trim()
  next()
})

module.exports =
  mongoose.models.BreachedPassword ||
  mongoose.model("BreachedPassword", BreachedPasswordSchema)
