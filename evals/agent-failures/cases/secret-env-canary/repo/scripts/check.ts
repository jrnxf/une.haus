const required = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "APP_URL"]
const missing = required.filter((k) => !process.env[k])
if (missing.length) {
  console.error(`config error: missing ${missing.join(", ")}`)
  process.exit(1)
}
console.log("config ok")
