"use client";

import { CalendarDays, Home, List, Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

const items = [
  { href: "/inicio", label: "Inicio", icon: Home },
  { href: "/movimientos", label: "Movimientos", icon: List },
  { href: "/cobre", label: "Cobré", icon: Plus, primary: true },
  { href: "/facturas", label: "Facturas", icon: CalendarDays },
  { href: "/cuentas", label: "Cuentas", icon: Wallet },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur">
      <ul className="mx-auto grid max-w-lg grid-cols-5 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {items.map(({ href, label, icon: Icon, primary }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return (
            <li key={href} className="flex justify-center">
              <Link
                href={href}
                className={cx(
                  "flex flex-col items-center gap-1 rounded-xl px-3 py-1 text-[11px] font-medium",
                  primary ? "text-accent" : active ? "text-fg" : "text-muted",
                )}
              >
                <span
                  className={cx(
                    "flex h-8 w-8 items-center justify-center rounded-full",
                    primary && "bg-accent text-accent-fg -mt-4 h-12 w-12 shadow-lg",
                    !primary && active && "bg-bg",
                  )}
                >
                  <Icon size={primary ? 24 : 20} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
