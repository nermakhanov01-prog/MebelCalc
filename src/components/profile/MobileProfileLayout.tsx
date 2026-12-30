import type { ReactNode } from "react";

export function MobileProfileLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[var(--canvas)]">
      <main className="mx-auto min-h-dvh w-full max-w-[440px] bg-[var(--background)] px-4 pb-[env(safe-area-inset-bottom)] pt-4 min-[360px]:px-5 md:border-x md:border-[var(--border)]">
        {children}
      </main>
    </div>
  );
}
