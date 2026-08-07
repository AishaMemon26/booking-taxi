import { prisma } from "@/lib/prisma"
import { BookingForm, type VehicleOption } from "@/components/booking-form"

export const dynamic = "force-dynamic"

async function getVehicles(): Promise<VehicleOption[]> {
  const vehicles = await prisma.vehicle.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  })
  return vehicles.map((v) => ({
    id: v.id,
    name: v.name,
    description: v.description,
    baseFare: Number(v.baseFare),
    perKmRate: Number(v.perKmRate),
    capacity: v.capacity,
  }))
}

export default async function Home() {
  const vehicles = await getVehicles()

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <span className="font-display text-xl tracking-tight text-ink">
            Taqvion
            <span className="ml-2 inline-block h-px w-6 translate-y-[-4px] bg-gold align-middle" />
          </span>
          <nav className="hidden gap-8 text-[13px] font-medium uppercase tracking-[0.12em] text-ink-soft sm:flex">
            <a href="#fleet" className="transition-colors hover:text-ink">
              Fleet
            </a>
            <a href="#why" className="transition-colors hover:text-ink">
              Why Taqvion
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 py-14 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:py-20">
          <div className="flex flex-col justify-center">
            <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-gold-strong">
              Premium car service
            </p>
            <h1 className="mt-4 font-display text-4xl leading-[1.08] text-ink sm:text-5xl">
              A car, the moment you need it.
            </h1>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-soft">
              Fixed fares, verified drivers, and a confirmed booking reference before you close
              this page. No surge pricing, no guesswork.
            </p>
          </div>

          <div id="book" className="lg:pt-2">
            <div className="rounded-lg border border-line bg-paper shadow-[0_1px_2px_rgba(26,23,18,0.04),0_24px_48px_-24px_rgba(26,23,18,0.18)]">
              <div className="border-b border-line px-6 py-5 sm:px-10">
                <p className="font-display text-xl text-ink">Book your ride</p>
              </div>
              <BookingForm vehicles={vehicles} />
            </div>
          </div>
        </section>

        <section id="fleet" className="border-t border-line bg-cream">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <p className="font-display text-2xl text-ink">The fleet</p>
            <p className="mt-2 max-w-lg text-[15px] text-ink-soft">
              Every fare below is a starting price for a base trip — your exact fare is confirmed
              against distance when you book.
            </p>
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {vehicles.map((v) => (
                <div
                  key={v.id}
                  className="rounded-lg border border-line bg-paper p-5 transition-shadow hover:shadow-[0_12px_32px_-20px_rgba(26,23,18,0.25)]"
                >
                  <p className="font-display text-lg text-ink">{v.name}</p>
                  <p className="mt-1 text-[13px] text-ink-soft">{v.description}</p>
                  <div className="mt-4 flex items-baseline gap-1 border-t border-line pt-4">
                    <span className="font-mono text-lg text-ink">₹{v.baseFare}</span>
                    <span className="text-[13px] text-ink-soft">
                      + ₹{v.perKmRate}/km · seats {v.capacity}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="why" className="mx-auto max-w-6xl px-6 py-16">
          <p className="font-display text-2xl text-ink">Why riders stay with Taqvion</p>
          <div className="mt-8 grid grid-cols-1 gap-10 sm:grid-cols-3">
            <div>
              <p className="font-display text-lg text-ink">Fixed fares</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                The fare you see is the fare you pay — confirmed at booking, not adjusted mid-ride.
              </p>
            </div>
            <div>
              <p className="font-display text-lg text-ink">A real confirmation</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                Every booking gets a reference number and, if you share your email, a written
                confirmation — not just a spinner that disappears.
              </p>
            </div>
            <div>
              <p className="font-display text-lg text-ink">Built for the whole trip</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                Airport runs, intercity trips, or a wait-and-return — the same fixed-fare booking
                either way.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8">
        <p className="text-center text-[13px] text-ink-soft">Made with ❤️ by Taqvion</p>
      </footer>
    </div>
  )
}
