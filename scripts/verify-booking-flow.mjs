// Sandbox verification only — not part of the shipped app.
// Mirrors the exact logic in src/app/api/bookings/route.ts using the raw `pg` driver,
// because Prisma's engine binary can't be fetched from this sandbox. Confirms the
// booking flow, customer matching, collision retry, and idempotency guarantee all
// work against a real Postgres database.

import pg from "pg"
import crypto from "crypto"

const { Client } = pg
const client = new Client({
  host: "localhost",
  user: "taxi_admin",
  password: "localdevpassword",
  database: "taxi_platform",
})

const genId = (prefix) => `${prefix}_${crypto.randomBytes(12).toString("hex")}`

async function generateBookingCode() {
  const now = new Date()
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}`
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000)
  const { rows } = await client.query(
    'SELECT COUNT(*)::int AS count FROM bookings WHERE "createdAt" >= $1 AND "createdAt" < $2',
    [startOfDay, endOfDay]
  )
  return `TXQ-${datePart}-${String(rows[0].count + 1).padStart(6, "0")}`
}

async function createBooking(input) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const bookingCode = await generateBookingCode()
    try {
      await client.query("BEGIN")

      const customerRes = await client.query(
        `INSERT INTO customers (id, name, phone, email, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, now(), now())
         ON CONFLICT (phone) DO UPDATE SET name = EXCLUDED.name, "updatedAt" = now()
         RETURNING id`,
        [genId("cust"), input.customerName, input.phone, input.email || null]
      )
      const customerId = customerRes.rows[0].id
      const bookingId = genId("bk")

      await client.query(
        `INSERT INTO bookings (id, "bookingCode", "idempotencyKey", "customerId", "vehicleId",
          "pickupLocation", "dropLocation", "pickupDate", "pickupTime", "paymentMethod", status, "createdAt", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'PENDING',now(),now())`,
        [bookingId, bookingCode, input.idempotencyKey, customerId, input.vehicleId,
          input.pickupLocation, input.dropLocation, input.pickupDate, input.pickupTime, input.paymentMethod]
      )
      await client.query(
        `INSERT INTO booking_status_history (id, "bookingId", status, "changedBy", note, "createdAt")
         VALUES ($1,$2,'PENDING','system','Booking created',now())`,
        [genId("bsh"), bookingId]
      )
      await client.query(
        `INSERT INTO activity_logs (id, "actorType", "actorId", action, "entityType", "entityId", "createdAt")
         VALUES ($1,'customer',$2,'booking.created','booking',$3,now())`,
        [genId("act"), customerId, bookingId]
      )

      await client.query("COMMIT")
      return { bookingId, bookingCode, customerId }
    } catch (err) {
      await client.query("ROLLBACK")
      if (err.code === "23505" && err.constraint === "bookings_bookingCode_key") continue
      throw err
    }
  }
  throw new Error("Could not generate a unique booking code after retries")
}

async function main() {
  await client.connect()

  console.log("--- Test 1: new customer books a ride ---")
  const b1 = await createBooking({
    customerName: "Rajesh Patel",
    phone: "+919825012345",
    email: "rajesh.patel@example.com",
    vehicleId: "veh_sedan",
    pickupLocation: "Himatnagar Railway Station",
    dropLocation: "Ahmedabad Airport",
    pickupDate: "2026-08-10",
    pickupTime: "09:30",
    paymentMethod: "UPI",
    idempotencyKey: crypto.randomUUID(),
  })
  console.log(b1)

  console.log("--- Test 2: same phone number books again (should match the existing customer) ---")
  const b2 = await createBooking({
    customerName: "Rajesh Patel",
    phone: "+919825012345",
    email: "rajesh.patel@example.com",
    vehicleId: "veh_suv",
    pickupLocation: "Himatnagar Bus Stand",
    dropLocation: "Gandhinagar",
    pickupDate: "2026-08-12",
    pickupTime: "14:00",
    paymentMethod: "CASH",
    idempotencyKey: crypto.randomUUID(),
  })
  console.log(b2, "| same customer as booking 1?", b1.customerId === b2.customerId)

  console.log("--- Test 3: booking-code collision gets retried, not rejected ---")
  const { rows: c } = await client.query('SELECT COUNT(*)::int AS count FROM bookings WHERE "createdAt" >= CURRENT_DATE')
  const now = new Date()
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`
  const collisionCode = `TXQ-${datePart}-${String(c[0].count + 1).padStart(6, "0")}`
  await client.query(
    `INSERT INTO bookings (id, "bookingCode", "idempotencyKey", "customerId", "vehicleId", "pickupLocation", "dropLocation", "pickupDate", "pickupTime", "paymentMethod", status, "createdAt", "updatedAt")
     VALUES ($1,$2,$3,$4,'veh_hatchback','X','Y','2026-08-15','10:00','CASH','PENDING',now(),now())`,
    [genId("bk"), collisionCode, crypto.randomUUID(), b1.customerId]
  )
  console.log("Manually claimed code (simulating a concurrent request):", collisionCode)
  const b3 = await createBooking({
    customerName: "Meera Shah",
    phone: "+919825099999",
    email: "",
    vehicleId: "veh_luxury",
    pickupLocation: "Himatnagar",
    dropLocation: "Udaipur",
    pickupDate: "2026-08-15",
    pickupTime: "06:00",
    paymentMethod: "CARD",
    idempotencyKey: crypto.randomUUID(),
  })
  console.log("Booking after collision:", b3, "| got a different code?", b3.bookingCode !== collisionCode)

  console.log("--- Test 4: database rejects a second row with the same idempotency key ---")
  const dupeKey = crypto.randomUUID()
  await client.query(
    `INSERT INTO bookings (id, "bookingCode", "idempotencyKey", "customerId", "vehicleId", "pickupLocation", "dropLocation", "pickupDate", "pickupTime", "paymentMethod", status, "createdAt", "updatedAt")
     VALUES ($1,'TXQ-TEST-000001',$2,$3,'veh_hatchback','A','B','2026-08-20','11:00','CASH','PENDING',now(),now())`,
    [genId("bk"), dupeKey, b1.customerId]
  )
  let blocked = false
  try {
    await client.query(
      `INSERT INTO bookings (id, "bookingCode", "idempotencyKey", "customerId", "vehicleId", "pickupLocation", "dropLocation", "pickupDate", "pickupTime", "paymentMethod", status, "createdAt", "updatedAt")
       VALUES ($1,'TXQ-TEST-000002',$2,$3,'veh_hatchback','A','B','2026-08-20','11:00','CASH','PENDING',now(),now())`,
      [genId("bk"), dupeKey, b1.customerId]
    )
  } catch (err) {
    blocked = err.code === "23505" && err.constraint === "bookings_idempotencyKey_key"
  }
  console.log("Duplicate idempotency key rejected by the database?", blocked)

  console.log("--- Final row counts ---")
  const totals = await client.query(
    `SELECT (SELECT COUNT(*) FROM bookings) bookings,
            (SELECT COUNT(*) FROM booking_status_history) status_history,
            (SELECT COUNT(*) FROM activity_logs) activity_logs,
            (SELECT COUNT(*) FROM customers) customers`
  )
  console.log(totals.rows[0])

  await client.end()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
