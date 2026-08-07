"use client"

import { useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { Loader2, CheckCircle2, ArrowRight } from "lucide-react"
import { bookingInputSchema, PAYMENT_METHODS, type BookingInput } from "@/lib/validations/booking"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type VehicleOption = {
  id: string
  name: string
  description: string | null
  baseFare: number
  perKmRate: number
  capacity: number
}

const PAYMENT_LABELS: Record<(typeof PAYMENT_METHODS)[number], string> = {
  CASH: "Cash",
  CARD: "Card",
  UPI: "UPI",
  WALLET: "Wallet",
}

const todayISO = () => new Date().toISOString().split("T")[0]

function newIdempotencyKey() {
  return crypto.randomUUID()
}

type BookingResult = { bookingCode: string; pickupDate: string; pickupTime: string }

async function submitBooking(input: BookingInput): Promise<BookingResult> {
  const res = await fetch("/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  })
  const json = await res.json()
  if (!res.ok || !json.success) {
    const err = new Error(json.error || "Something went wrong. Please try again.") as Error & {
      details?: Record<string, string[]>
    }
    err.details = json.details
    throw err
  }
  return {
    bookingCode: json.booking.bookingCode,
    pickupDate: json.booking.pickupDate,
    pickupTime: json.booking.pickupTime,
  }
}

export function BookingForm({ vehicles }: { vehicles: VehicleOption[] }) {
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BookingInput>({
    resolver: zodResolver(bookingInputSchema),
    defaultValues: {
      customerName: "",
      mobileNumber: "",
      email: "",
      pickupLocation: "",
      dropLocation: "",
      pickupDate: todayISO(),
      pickupTime: "",
      vehicleId: vehicles[0]?.id ?? "",
      paymentMethod: "CASH",
      notes: "",
      idempotencyKey,
    },
  })

  const mutation = useMutation({
    mutationFn: submitBooking,
    onError: (err: Error & { details?: Record<string, string[]> }) => {
      if (err.details) {
        for (const [field, messages] of Object.entries(err.details)) {
          setError(field as keyof BookingInput, { message: messages[0] })
        }
      }
    },
  })

  function onSubmit(data: BookingInput) {
    mutation.mutate({ ...data, idempotencyKey })
  }

  function bookAnother() {
    const nextKey = newIdempotencyKey()
    setIdempotencyKey(nextKey)
    mutation.reset()
    reset({
      customerName: "",
      mobileNumber: "",
      email: "",
      pickupLocation: "",
      dropLocation: "",
      pickupDate: todayISO(),
      pickupTime: "",
      vehicleId: vehicles[0]?.id ?? "",
      paymentMethod: "CASH",
      notes: "",
      idempotencyKey: nextKey,
    })
  }

  if (mutation.isSuccess) {
    const booking = mutation.data
    return (
      <div className="flex flex-col items-center gap-6 px-6 py-14 text-center sm:px-10">
        <CheckCircle2 className="size-10 text-gold-strong" strokeWidth={1.5} />
        <div className="space-y-1.5">
          <p className="font-display text-2xl text-ink">Ride confirmed</p>
          <p className="text-[15px] text-ink-soft">
            We&apos;ll have a car ready for {booking.pickupDate} at {booking.pickupTime}.
          </p>
        </div>
        <div className="rounded-md border border-gold/40 bg-gold-pale px-6 py-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-soft">
            Booking reference
          </p>
          <p className="font-mono text-lg tracking-wide text-ink">{booking.bookingCode}</p>
        </div>
        <Button variant="outline" onClick={bookAnother}>
          Book another ride
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 sm:p-10" noValidate>
      <input type="hidden" {...register("idempotencyKey")} value={idempotencyKey} readOnly />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="pickupLocation">Pickup location</Label>
          <Input
            id="pickupLocation"
            placeholder="Where should we collect you?"
            aria-invalid={!!errors.pickupLocation}
            {...register("pickupLocation")}
          />
          {errors.pickupLocation && <FieldError message={errors.pickupLocation.message} />}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dropLocation">Drop location</Label>
          <Input
            id="dropLocation"
            placeholder="Where are you headed?"
            aria-invalid={!!errors.dropLocation}
            {...register("dropLocation")}
          />
          {errors.dropLocation && <FieldError message={errors.dropLocation.message} />}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pickupDate">Pickup date</Label>
          <Input
            id="pickupDate"
            type="date"
            min={todayISO()}
            aria-invalid={!!errors.pickupDate}
            {...register("pickupDate")}
          />
          {errors.pickupDate && <FieldError message={errors.pickupDate.message} />}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pickupTime">Pickup time</Label>
          <Input
            id="pickupTime"
            type="time"
            aria-invalid={!!errors.pickupTime}
            {...register("pickupTime")}
          />
          {errors.pickupTime && <FieldError message={errors.pickupTime.message} />}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="vehicleId">Vehicle</Label>
          <Controller
            control={control}
            name="vehicleId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="vehicleId" aria-invalid={!!errors.vehicleId}>
                  <SelectValue placeholder="Choose a vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name} — from ₹{v.baseFare}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.vehicleId && <FieldError message={errors.vehicleId.message} />}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="paymentMethod">Payment method</Label>
          <Controller
            control={control}
            name="paymentMethod"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="paymentMethod" aria-invalid={!!errors.paymentMethod}>
                  <SelectValue placeholder="Choose payment method" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((method) => (
                    <SelectItem key={method} value={method}>
                      {PAYMENT_LABELS[method]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.paymentMethod && <FieldError message={errors.paymentMethod.message} />}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="customerName">Full name</Label>
          <Input
            id="customerName"
            placeholder="As you'd like the driver to greet you"
            aria-invalid={!!errors.customerName}
            {...register("customerName")}
          />
          {errors.customerName && <FieldError message={errors.customerName.message} />}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mobileNumber">Mobile number</Label>
          <Input
            id="mobileNumber"
            type="tel"
            placeholder="+91 98250 12345"
            aria-invalid={!!errors.mobileNumber}
            {...register("mobileNumber")}
          />
          {errors.mobileNumber && <FieldError message={errors.mobileNumber.message} />}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="email">
            Email <span className="normal-case text-ink-soft/70">(optional)</span>
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="For your booking confirmation"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
          {errors.email && <FieldError message={errors.email.message} />}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="notes">
            Notes <span className="normal-case text-ink-soft/70">(optional)</span>
          </Label>
          <Textarea
            id="notes"
            placeholder="Extra luggage, a preferred route, anything the driver should know"
            aria-invalid={!!errors.notes}
            {...register("notes")}
          />
          {errors.notes && <FieldError message={errors.notes.message} />}
        </div>
      </div>

      {mutation.isError && !mutation.error.message.includes("Validation") && (
        <p className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {mutation.error.message}
        </p>
      )}

      <Button
        type="submit"
        variant="gold"
        size="lg"
        className="mt-7 w-full"
        disabled={isSubmitting || mutation.isPending}
      >
        {mutation.isPending ? (
          <>
            <Loader2 className="animate-spin" /> Booking your ride…
          </>
        ) : (
          <>
            Book now <ArrowRight />
          </>
        )}
      </Button>
    </form>
  )
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-[13px] text-red-600">{message}</p>
}
