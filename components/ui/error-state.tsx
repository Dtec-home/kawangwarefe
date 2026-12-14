"use client"

import * as React from "react"
import { AlertTriangle, Loader2, RotateCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ErrorStateProps {
  /** Plain words: what didn't load. Never a technical error message. */
  title?: string
  description?: string
  /** Shows a "Try again" button. May return a promise (e.g. Apollo refetch). */
  onRetry?: () => unknown
  className?: string
}

/**
 * A failed load: a plain message and "Try again".
 *
 * Use instead of showing `error.message`, and instead of falling through to
 * zeros or "nothing here", which a treasurer would read as real figures.
 */
function ErrorState({
  title = "We couldn't load this",
  description = "Check your connection and try again. Nothing has been changed.",
  onRetry,
  className,
}: ErrorStateProps) {
  const [retrying, setRetrying] = React.useState(false)

  const retry = async () => {
    if (!onRetry) return
    setRetrying(true)
    try {
      await onRetry()
    } catch {
      // The query's own error state takes over; nothing more to show here.
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div
      role="alert"
      data-slot="error-state"
      className={cn("flex flex-col items-center justify-center py-12 text-center animate-in fade-in", className)}
    >
      <div className="flex size-12 items-center justify-center rounded-xl bg-destructive/12">
        <AlertTriangle className="size-6 text-destructive" aria-hidden />
      </div>
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {onRetry ? (
        <Button className="mt-4" variant="outline" size="mobile-sm" onClick={retry} disabled={retrying}>
          {retrying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <RotateCw className="mr-2 h-4 w-4" aria-hidden />}
          Try again
        </Button>
      ) : null}
    </div>
  )
}

export { ErrorState }
