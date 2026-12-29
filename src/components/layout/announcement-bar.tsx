/** Slim store-wide notice above the header. */
export function AnnouncementBar() {
  return (
    <div className="bg-foreground text-background">
      <p className="mx-auto max-w-7xl px-4 py-2 text-center text-xs tracking-wide sm:px-6 lg:px-8">
        Happy New Year! · New arrivals every week
        <span className="hidden sm:inline"> · Free shipping on all orders</span>
      </p>
    </div>
  );
}
