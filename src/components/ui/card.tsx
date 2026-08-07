import * as React from "react"
import { cn } from "@/lib/utils"

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "rounded-lg border border-line bg-paper shadow-[0_1px_2px_rgba(26,23,18,0.04),0_12px_32px_-16px_rgba(26,23,18,0.15)]",
        className
      )}
      {...props}
    />
  )
}

export { Card }
