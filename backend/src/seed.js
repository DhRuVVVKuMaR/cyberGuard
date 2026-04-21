require("dotenv").config()

const { connectDb } = require("./db")
const BreachedPassword = require("./models/BreachedPassword")

// Top 300+ most common/breached passwords from known public datasets
const DEFAULTS = [
  // Top 10
  "123456", "password", "123456789", "12345678", "12345", "qwerty",
  "abc123", "password1", "111111", "iloveyou",
  // 11-30
  "admin", "welcome", "letmein", "monkey", "dragon", "football",
  "princess", "sunshine", "login", "solo", "starwars", "master",
  "hello", "shadow", "superman", "michael", "jessica", "password123",
  "1234567", "1234567890",
  // 31-60
  "123123", "qwerty123", "000000", "1q2w3e", "aa12345678", "abc12345",
  "password2", "pass", "test", "user", "guest", "baseball", "batman",
  "trustno1", "access", "matrix", "696969", "mustang", "corvette",
  "tigger", "cheese", "qazwsx", "654321", "jordan23", "harley",
  "buster", "soccer", "hunter", "ranger", "dakota",
  // 61-100
  "eagle1", "guitar", "joshua", "cookie", "letsgo", "asdfgh",
  "zxcvbn", "google", "purple", "orange", "banana", "computer",
  "chicken", "chocolate", "summer", "winter", "spring", "thomas",
  "jennifer", "charlie", "bubbles", "secret", "freedom", "whatever",
  "pass123", "hello123", "flower", "hockey", "1111111", "12341234",
  "1234", "password12", "abcdef", "qwerty1", "123321", "987654321",
  "superman1", "batman123", "maggie", "loveme",
  // 101-150
  "fuckyou", "login123", "admin123", "root", "toor", "pass1234",
  "000000", "1111", "12121212", "11111111", "1q2w3e4r", "q1w2e3r4",
  "1qaz2wsx", "zaq12wsx", "qweasd", "asdzxc", "asdqwe", "zxcasd",
  "1234qwer", "test123", "demo", "demo123", "abc", "aaa", "aaaa",
  "111", "1234321", "321654", "456789", "555555", "777777", "888888",
  "999999", "abcdefg", "abcdefgh", "zzzzzz", "xxxxxx", "ffffff",
  "121212", "232323", "789456", "852456", "741258", "753951",
  "1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm",
  // 151-200
  "robert", "andrew", "daniel", "george", "jordan", "steven",
  "richard", "charles", "matthew", "anthony", "donald", "kenneth",
  "linda", "mary", "barbara", "patricia", "elizabeth", "dorothy",
  "alice", "samantha", "ashley", "amanda", "melissa", "sarah",
  "monkey123", "shadow123", "dragon1", "master1", "password01",
  "pass1word", "p@ssword", "p@ss123", "p@ssw0rd", "pa$$word",
  "passw0rd", "pa55word", "l0gin", "adm1n", "4dm1n", "s3cur3",
  "secur1ty", "s@msung", "apple123", "iphone", "android",
  "samsung", "nokia", "motorola", "google1", "yahoo",
  // 201-250
  "facebook", "twitter", "instagram", "linkedin", "snapchat",
  "whatsapp", "youtube", "netflix", "amazon1", "microsoft",
  "windows", "office", "outlook", "hotmail", "gmail",
  "minecraft", "roblox", "fortnite", "valorant", "pokemon",
  "naruto", "soccer1", "football1", "basketball", "baseball1",
  "liverpool", "chelsea", "arsenal", "barcelona", "madrid",
  "password!", "password#", "password$", "Password1", "Password123",
  "P@ssword", "P@$$w0rd", "Welcome1", "Welcome123", "Admin@123",
  "root123", "root1234", "admin1234", "administrator", "superuser",
  // 251-300
  "changeme", "change123", "qwerty12", "qwerty123456", "asdf1234",
  "zxcvbn1", "mnbvcxz", "poiuytrewq", "lkjhgfdsa",
  "1a2b3c", "a1b2c3", "abc123def", "abc1234", "1234abc",
  "q1w2e3", "a1s2d3", "z1x2c3", "1q2a3z", "qwer1234",
  "love", "love123", "lovelove", "sexy", "sex123",
  "kiss", "sweet", "angel", "devil", "heaven", "hell123",
  "money", "cash", "rich", "gold", "silver",
  "blue", "red", "green", "black", "white",
  "dog", "cat", "fish", "bird", "horse",
  "cookie1", "butter", "cheese1", "pizza", "burger",
  "coffee", "tea123", "beer", "wine", "juice",
  "happy", "sad123", "angry", "crazy", "lucky",
  "1password", "2password", "3password", "mypassword", "newpassword",
  "oldpassword", "temppass", "temp1234", "default", "default1"
]

async function main() {
  await connectDb()
  const values = DEFAULTS.map((v) => v.trim()).filter(Boolean)
  const unique = Array.from(new Set(values))
  const ops = unique.map((value) => ({
    updateOne: { filter: { value }, update: { $setOnInsert: { value } }, upsert: true }
  }))
  if (ops.length) await BreachedPassword.bulkWrite(ops, { ordered: false })
  const count = await BreachedPassword.countDocuments()
  process.stdout.write(`Seeded. Total breached passwords in DB: ${count}\n`)
  process.exit(0)
}

main().catch((err) => {
  process.stderr.write(String(err && err.stack ? err.stack : err) + "\n")
  process.exit(1)
})
