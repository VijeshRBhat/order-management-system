/** Format an ISO timestamp for display. Always UTC, so server and client render the same text. */
export function formatDateTime(iso: string): string {
  return `${new Date(iso).toLocaleString("en-GB", { timeZone: "UTC" })} UTC`;
}
