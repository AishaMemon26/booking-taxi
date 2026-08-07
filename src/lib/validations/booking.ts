import { z } from "zod"

export const PAYMENT_METHODS = ["CASH", "CARD", "UPI", "WALLET"] as const

export const bookingInputSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long"),

  mobileNumber: z
    .string()
    .trim()
    .regex(/^[+]?[0-9]{10,15}$/, "Enter a valid mobile number"),

  email: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || z.string().email().safeParse(val).success, {
      message: "Enter a valid email address",
    }),

  pickupLocation: z.string().trim().min(3, "Pickup location is required").max(300),
  pickupLat: z.number().min(-90).max(90).optional(),
  pickupLng: z.number().min(-180).max(180).optional(),

  dropLocation: z.string().trim().min(3, "Drop location is required").max(300),
  dropLat: z.number().min(-90).max(90).optional(),
  dropLng: z.number().min(-180).max(180).optional(),

  pickupDate: z.string().refine((val) => {
    const date = new Date(val)
    if (Number.isNaN(date.getTime())) return false
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return date >= today
  }, "Pickup date cannot be in the past"),

  pickupTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Enter a valid time (HH:MM)"),

  vehicleId: z.string().min(1, "Select a vehicle"),

  paymentMethod: z.enum(PAYMENT_METHODS, {
    message: "Select a payment method",
  }),

  notes: z.string().trim().max(500, "Notes must be under 500 characters").optional(),

  // Client-generated UUID (crypto.randomUUID()); lets a double-click or retried
  // request return the original booking instead of creating a duplicate.
  idempotencyKey: z.string().uuid("Invalid request"),
})

export type BookingInput = z.infer<typeof bookingInputSchema>
