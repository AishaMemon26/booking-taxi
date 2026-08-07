import { NextRequest, NextResponse } from "next/server"
import { headers } from "next/headers"
import { prisma, Prisma, BookingStatus } from "@/lib/prisma"
import { bookingInputSchema } from "@/lib/validations/booking"
import { generateBookingCode } from "@/lib/booking-code"

const MAX_CODE_GENERATION_ATTEMPTS = 5

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = bookingInputSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      )
    }

    const data = parsed.data

    // Duplicate-submission guard: a repeated request with the same idempotency key
    // (double-click, retried fetch, flaky connection) returns the existing booking
    // instead of creating a second one.
    const existing = await prisma.booking.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      include: { customer: true, vehicle: true },
    })
    if (existing) {
      return NextResponse.json({ success: true, booking: existing, deduped: true }, { status: 200 })
    }

    const vehicle = await prisma.vehicle.findUnique({ where: { id: data.vehicleId } })
    if (!vehicle || !vehicle.isActive) {
      return NextResponse.json(
        { success: false, error: "Selected vehicle is not available" },
        { status: 400 }
      )
    }

    const headersList = await headers()
    const ipAddress =
      headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      headersList.get("x-real-ip") ||
      "unknown"
    const userAgent = headersList.get("user-agent") || "unknown"

    let booking = null
    let attempts = 0

    while (!booking && attempts < MAX_CODE_GENERATION_ATTEMPTS) {
      attempts++
      const bookingCode = await generateBookingCode()

      try {
        booking = await prisma.$transaction(async (tx) => {
          const customer = await tx.customer.upsert({
            where: { phone: data.mobileNumber },
            update: {
              name: data.customerName,
              ...(data.email ? { email: data.email } : {}),
            },
            create: {
              name: data.customerName,
              phone: data.mobileNumber,
              email: data.email,
            },
          })

          const newBooking = await tx.booking.create({
            data: {
              bookingCode,
              idempotencyKey: data.idempotencyKey,
              customerId: customer.id,
              vehicleId: data.vehicleId,
              pickupLocation: data.pickupLocation,
              pickupLat: data.pickupLat,
              pickupLng: data.pickupLng,
              dropLocation: data.dropLocation,
              dropLat: data.dropLat,
              dropLng: data.dropLng,
              pickupDate: new Date(data.pickupDate),
              pickupTime: data.pickupTime,
              paymentMethod: data.paymentMethod,
              notes: data.notes || null,
              ipAddress,
              userAgent,
            },
            include: { customer: true, vehicle: true },
          })

          await tx.bookingStatusHistory.create({
            data: {
              bookingId: newBooking.id,
              status: BookingStatus.PENDING,
              changedBy: "system",
              note: "Booking created by customer",
            },
          })

          await tx.activityLog.create({
            data: {
              actorType: "customer",
              actorId: customer.id,
              action: "booking.created",
              entityType: "booking",
              entityId: newBooking.id,
              ipAddress,
            },
          })

          return newBooking
        })
      } catch (err) {
        const isCodeCollision =
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002" &&
          Array.isArray(err.meta?.target) &&
          (err.meta!.target as string[]).includes("bookingCode")

        if (isCodeCollision) {
          // Another request took this sequence number first — retry with the next one.
          continue
        }
        throw err
      }
    }

    if (!booking) {
      return NextResponse.json(
        { success: false, error: "Could not generate a unique booking ID. Please try again." },
        { status: 500 }
      )
    }

    // Admin + customer emails are queued here in the next section (email service).

    return NextResponse.json({ success: true, booking }, { status: 201 })
  } catch (error) {
    console.error("Booking creation failed:", error)
    return NextResponse.json(
      { success: false, error: "Something went wrong. Please try again." },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, Number(searchParams.get("page")) || 1)
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 20))
    const statusParam = searchParams.get("status")
    const search = searchParams.get("search")

    const where: Prisma.BookingWhereInput = {}

    if (statusParam && Object.values(BookingStatus).includes(statusParam as BookingStatus)) {
      where.status = statusParam as BookingStatus
    }

    if (search) {
      where.OR = [
        { bookingCode: { contains: search, mode: "insensitive" } },
        { pickupLocation: { contains: search, mode: "insensitive" } },
        { dropLocation: { contains: search, mode: "insensitive" } },
        { customer: { name: { contains: search, mode: "insensitive" } } },
        { customer: { phone: { contains: search, mode: "insensitive" } } },
      ]
    }

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: { customer: true, vehicle: true, payment: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.booking.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      bookings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Fetching bookings failed:", error)
    return NextResponse.json({ success: false, error: "Something went wrong." }, { status: 500 })
  }
}
