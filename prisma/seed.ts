import { PrismaClient } from "@/generated/prisma"
import { PrismaPg } from "@prisma/adapter-pg"

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

const vehicles = [
  {
    name: "Hatchback",
    slug: "hatchback",
    description: "Compact and economical, ideal for 1-3 passengers.",
    baseFare: 60,
    perKmRate: 12,
    capacity: 4,
    sortOrder: 1,
  },
  {
    name: "Sedan",
    slug: "sedan",
    description: "Comfortable ride for city and highway trips.",
    baseFare: 90,
    perKmRate: 15,
    capacity: 4,
    sortOrder: 2,
  },
  {
    name: "SUV",
    slug: "suv",
    description: "Extra space for luggage and larger groups.",
    baseFare: 130,
    perKmRate: 19,
    capacity: 6,
    sortOrder: 3,
  },
  {
    name: "Luxury Sedan",
    slug: "luxury-sedan",
    description: "Premium vehicles for a first-class experience.",
    baseFare: 220,
    perKmRate: 28,
    capacity: 4,
    sortOrder: 4,
  },
]

async function main() {
  for (const vehicle of vehicles) {
    await prisma.vehicle.upsert({
      where: { slug: vehicle.slug },
      update: {},
      create: vehicle,
    })
  }
  console.log(`Seeded ${vehicles.length} vehicle types.`)
  console.log(
    "These are starting values — edit fares, capacity, and add/remove vehicle types from the admin panel once it's built, or directly in the vehicles table."
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
