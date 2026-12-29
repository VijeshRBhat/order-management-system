/**
 * Native checkbox (submitted as "on") styled as a switch. It stays a real
 * <input type="checkbox">, so it works without JS and keeps its <label>.
 */
export function SwitchCheckbox({
  id,
  name,
  label,
  description,
  defaultChecked,
}: {
  id: string;
  name: string;
  label: string;
  description: string;
  defaultChecked?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border bg-background/50 p-4">
      <div className="space-y-0.5">
        <label htmlFor={id} className="cursor-pointer text-sm font-medium">
          {label}
        </label>
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      <span className="relative inline-flex shrink-0">
        <input
          id={id}
          name={name}
          type="checkbox"
          role="switch"
          defaultChecked={defaultChecked}
          aria-describedby={`${id}-description`}
          className="peer h-6 w-11 cursor-pointer appearance-none rounded-full bg-muted-foreground/30 transition-colors outline-none checked:bg-success focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0.5 left-0.5 size-5 rounded-full bg-card shadow-sm transition-transform peer-checked:translate-x-5"
        />
      </span>
    </div>
  );
}
