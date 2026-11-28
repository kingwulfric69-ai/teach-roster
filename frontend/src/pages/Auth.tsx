import { SignIn, SignUp } from "@clerk/react";
import { CalendarCheck2, ClipboardList, GraduationCap } from "lucide-react";

const HERO =
  "https://images.unsplash.com/photo-1666214280465-a40313304801?crop=entropy&cs=srgb&fm=jpg&q=80&w=1400";

function AuthLayout({ children, mode }: { children: React.ReactNode; mode: "in" | "up" }) {
  return (
    <div className="grid min-h-dvh bg-[#F8FAFC] lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#0F172A] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img src={HERO} alt="" className="absolute inset-0 size-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/80 to-[#0F172A]/40" />
        <div className="relative flex items-center gap-3 text-white">
          <span className="grid size-10 place-items-center rounded-lg bg-[#0284C7] font-heading text-sm font-extrabold">NED</span>
          <div>
            <p className="font-heading text-lg font-bold leading-tight">Nelson ED</p>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">Teaching Roster</p>
          </div>
        </div>
        <div className="relative max-w-md text-white">
          <h1 className="font-heading text-4xl font-bold leading-tight tracking-tight">
            Clinical teaching, rostered and recorded.
          </h1>
          <ul className="mt-8 space-y-4 text-sm text-slate-300">
            <li className="flex gap-3"><CalendarCheck2 className="size-5 shrink-0 text-sky-400" /> Book sessions against the ACEM 2022 curriculum</li>
            <li className="flex gap-3"><ClipboardList className="size-5 shrink-0 text-sky-400" /> Self-mark attendance with feedback</li>
            <li className="flex gap-3"><GraduationCap className="size-5 shrink-0 text-sky-400" /> Download your annual CME certificate</li>
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Nelson Hospital Emergency Department · Aotearoa New Zealand</p>
      </aside>
      <main className="flex flex-col items-center justify-center gap-6 px-4 py-10">
        <div className="flex items-center gap-3 lg:hidden">
          <span className="grid size-10 place-items-center rounded-lg bg-[#0F172A] font-heading text-sm font-extrabold text-white">NED</span>
          <div>
            <p className="font-heading text-lg font-bold leading-tight text-slate-900">Nelson ED</p>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">Teaching Roster</p>
          </div>
        </div>
        <div data-testid={mode === "in" ? "sign-in-panel" : "sign-up-panel"}>{children}</div>
        <p className="max-w-sm text-center text-xs leading-relaxed text-slate-500" data-testid="auth-help-text">
          {mode === "in"
            ? "Accounts are set up by the roster administrator. First time here? Choose “Sign up” and use the email your administrator registered."
            : "Use the email address your roster administrator registered for you, and choose your own password."}
        </p>
      </main>
    </div>
  );
}

export function SignInPage() {
  return (
    <AuthLayout mode="in">
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp />
    </AuthLayout>
  );
}

export function SignUpPage() {
  return (
    <AuthLayout mode="up">
      <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
    </AuthLayout>
  );
}
