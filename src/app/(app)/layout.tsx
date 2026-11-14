import { Gauge, Settings } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { requireSpace } from "@/lib/dal";
import { BottomNav } from "@/components/bottom-nav";

async function SpaceName() {
  const { space } = await requireSpace();
  return <span className="text-sm text-muted">{space.name}</span>;
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/90 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur">
        <div className="flex items-baseline gap-2">
          <Link href="/inicio" className="text-lg font-semibold tracking-tight">
            Eliza
          </Link>
          <Suspense fallback={<span className="h-4 w-16 rounded bg-line" />}>
            <SpaceName />
          </Suspense>
        </div>
        <div className="flex items-center">
          <Link href="/credito" aria-label="Crédito" className="rounded-full p-2 text-muted hover:bg-card">
            <Gauge size={20} />
          </Link>
          <Link href="/ajustes" aria-label="Ajustes" className="rounded-full p-2 text-muted hover:bg-card">
            <Settings size={20} />
          </Link>
        </div>
      </header>
      <main className="flex-1 px-4 pt-4 pb-28">{children}</main>
      <BottomNav />
    </div>
  );
}
