/** Slim, honest notice above the header: this is a demo store taking Stripe test cards only. */
export function AnnouncementBar() {
  return (
    <div className="bg-foreground text-background">
      <p className="mx-auto max-w-7xl px-4 py-2 text-center text-xs tracking-wide sm:px-6 lg:px-8">
        Demo store — pay with test card{" "}
        <span className="font-mono font-medium whitespace-nowrap tabular-nums">4242 4242 4242 4242</span>
        <span className="hidden sm:inline"> · any future expiry, any CVC. No real payments are taken.</span>
      </p>
    </div>
  );
}
