import { PrismaClient } from "@/generated/prisma"
import { PrismaPg } from "@prisma/adapter-pg"

// Prisma ORM 7 ships Rust-free by default: queries compile through a WASM query
// compiler bundled in the package instead of a downloaded engine binary, so a
// driver adapter (here, over `pg`) is required to actually talk to Postgres.
export * from "@/generated/prisma"

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  // The adapter does real SSL certificate validation, unlike the old Rust engine.
  // If you see "Error: P1010: User was denied access" against a provider using a
  // self-signed or intermediate cert (some poolers/proxies), set
  // DATABASE_SSL_REJECT_UNAUTHORIZED=false in that environment's variables.
  // Leave unset for standard providers like Supabase's direct connection.
  ssl:
    process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "false"
      ? { rejectUnauthorized: false }
      : undefined,
})

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  })

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
