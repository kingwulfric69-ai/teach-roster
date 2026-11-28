import { useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";
import { Show, useAuth, useClerk } from "@clerk/react";
import { ShieldAlert } from "lucide-react";
import { ApiError, setTokenGetter } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useMe } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import AppShell from "@/components/layout/AppShell";

function AuthBridge({ children }: { children: React.ReactNode }) {
  const { getToken, userId } = useAuth();
  setTokenGetter(() => getToken());
  const prev = useRef(userId);
  useEffect(() => {
    // Different account on this browser → wipe the previous account's cached data.
    if (prev.current !== userId) {
      queryClient.clear();
      prev.current = userId;
    }
  }, [userId]);
  return <>{children}</>;
}

function NotRegistered() {
  const { signOut } = useClerk();
  return (
    <div className="min-h-dvh grid place-items-center bg-[#F8FAFC] px-6">
      <div className="max-w-md rounded-2xl border bg-white p-8 shadow-sm" data-testid="not-registered-panel">
        <div className="mb-4 grid size-12 place-items-center rounded-xl bg-amber-50 text-amber-700">
          <ShieldAlert className="size-6" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-slate-900">Account not yet activated</h1>
        <p className="mt-2 text-slate-600 leading-relaxed">
          Your email hasn't been added to the Nelson ED teaching roster. Ask the roster administrator to add you, then
          sign in again with the same email.
        </p>
        <Button
          className="mt-6"
          data-testid="not-registered-sign-out-button"
          onClick={async () => {
            queryClient.clear();
            await signOut({ redirectUrl: "/sign-in" });
          }}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}

function MemberGate() {
  const me = useMe();
  if (me.error instanceof ApiError && me.error.status === 403) return <NotRegistered />;
  return <AppShell me={me.data} />;
}

export default function RequireAuth() {
  return (
    <>
      <Show when="signed-in">
        <AuthBridge>
          <MemberGate />
        </AuthBridge>
      </Show>
      <Show when="signed-out">
        <Navigate to="/sign-in" replace />
      </Show>
    </>
  );
}
