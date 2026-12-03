/**
 * Formats a number of seconds as a short readable duration (AB#13).
 * Examples: 45 -> "45s", 125 -> "2m 5s", 3660 -> "1h 1m", 0 -> "0s".
 */
export function formatDuration(seconds: number): string {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) {
    throw new TypeError("formatDuration expects a number of seconds")
  }
  if (seconds < 0) {
    throw new RangeError("formatDuration expects a non-negative number of seconds")
  }

  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60

  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${secs}s`
  return `${secs}s`
}
