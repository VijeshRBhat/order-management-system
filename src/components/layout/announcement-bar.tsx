/** Slim store-wide notice above the header. */
export function AnnouncementBar() {
  return (
    <div className="bg-foreground text-background">
      <p className="mx-auto max-w-7xl px-4 py-2 text-center text-xs tracking-wide sm:px-6 lg:px-8">
        New arrivals every week
        <span className="hidden sm:inline"> · Secure checkout · Track every order from your account</span>
      </p>
    </div>
  );
}
