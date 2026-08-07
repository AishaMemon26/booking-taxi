import { prisma } from "@/lib/prisma"

/**
 * Generates the next candidate booking code for today, e.g. TXQ-20260805-000001.
 * This reads the current count and proposes the next number — it does not reserve it.
 * Callers must handle a unique-constraint collision on `bookingCode` (two requests
 * racing for the same sequence number) by retrying with a fresh call to this function.
 * See the retry loop in app/api/bookings/route.ts.
 */
export async function generateBookingCode(): Promise<string> {
  const now = new Date()
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}`

  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000)

  const countToday = await prisma.booking.count({
    where: {
      createdAt: {
        gte: startOfDay,
        lt: endOfDay,
      },
    },
  })

  const sequence = String(countToday + 1).padStart(6, "0")
  return `TXQ-${datePart}-${sequence}`
}
