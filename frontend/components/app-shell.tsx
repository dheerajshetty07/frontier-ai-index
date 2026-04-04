import { cn } from "@/lib/utils";

export function AppShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="relative min-h-[calc(100vh-3.5rem)] sm:min-h-[calc(100vh-4rem)]">
      <div
        className={cn(
          "relative mx-auto w-full max-w-6xl px-4 pb-8 pt-6 sm:px-6 sm:py-10 md:py-14",
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}
