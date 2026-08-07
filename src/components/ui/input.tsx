import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full rounded-md border border-line bg-paper px-3.5 py-2 text-[15px] text-ink placeholder:text-ink-soft/70 transition-[border-color,box-shadow] outline-none",
        "focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/25",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-red-400 aria-invalid:ring-red-100",
        className
      )}
      {...props}
    />
  )
}

export { Input }
