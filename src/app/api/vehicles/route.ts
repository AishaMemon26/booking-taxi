import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const vehicles = await prisma.vehicle.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    })
    return NextResponse.json({ success: true, vehicles })
  } catch (error) {
    console.error("Fetching vehicles failed:", error)
    return NextResponse.json({ success: false, error: "Could not load vehicles." }, { status: 500 })
  }
}
