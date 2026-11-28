import { NavLink, Outlet } from "react-router-dom";
import { UserButton, useClerk } from "@clerk/react";
import { motion } from "motion/react";
import { Award, BarChart3, CalendarDays, Home, KeyRound, ShieldCheck } from "lucide-react";
import type { Member } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GroupBadge } from "@/components/common/GroupBadge";

const NAV = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/roster", label: "Roster", icon: CalendarDays, end: false },
  { to: "/reports", label: "Reports", icon: BarChart3, end: false },
  { to: "/certificate", label: "CME", icon: Award, end: false },
];

export default function AppShell({ me }: { me: Member | undefined }) {
  const clerk = useClerk();
  const items = me?.role === "admin" ? [...NAV, { to: "/admin", label: "Admin", icon: ShieldCheck, end: false }] : NAV;

  return (
    <div className="min-h-dvh bg-[#F8FAFC]">
      <header className="sticky top-0 z-40 bg-[#0F172A] text-white shadow-[0_1px_0_rgba(255,255,255,0.06)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <NavLink to="/" className="flex items-center gap-3" data-testid="nav-brand-link">
            <span className="grid size-9 place-items-center rounded-lg bg-[#0284C7] font-heading text-sm font-extrabold tracking-tight">
              NED
            </span>
            <span className="leading-tight">
              <span className="block font-heading text-[15px] font-bold tracking-tight">Nelson ED</span>
              <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">
                Teaching Roster
              </span>
            </span>
          </NavLink>

          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {items.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                data-testid={`nav-${n.label.toLowerCase()}-link`}
                className={({ isActive }) =>
                  cn(
                    "relative rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200",
                    isActive ? "text-white" : "text-slate-400 hover:text-white",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {n.label === "CME" ? "CME Certificate" : n.label}
                    {isActive && (
                      <motion.span
                        layoutId="nav-underline"
                        className="absolute inset-x-3 -bottom-[13px] h-[3px] rounded-full bg-[#38BDF8]"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {me && (
              <div className="hidden text-right sm:block" data-testid="nav-current-user">
                <div className="text-sm font-semibold">{me.name}</div>
                <div className="mt-0.5 flex justify-end">
                  <GroupBadge group={me.group} dark />
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => clerk.openUserProfile()}
              data-testid="nav-change-password-button"
              title="Account & password"
              className="hidden items-center gap-1.5 rounded-md border border-white/15 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors duration-200 hover:border-white/40 hover:text-white sm:flex"
            >
              <KeyRound className="size-3.5" /> Password
            </button>
            <div data-testid="nav-user-button">
              <UserButton />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 md:pb-12 md:pt-8">
        <Outlet />
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
        data-testid="mobile-tab-bar"
      >
        <div className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              data-testid={`mobile-nav-${n.label.toLowerCase()}-link`}
              className={({ isActive }) =>
                cn(
                  "flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors duration-200",
                  isActive ? "text-[#0284C7]" : "text-slate-500",
                )
              }
            >
              <n.icon className="size-5" />
              {n.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
