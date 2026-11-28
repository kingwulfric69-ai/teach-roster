import { Routes, Route, Navigate } from "react-router-dom";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import RequireAuth from "@/components/auth/RequireAuth";
import { Toaster } from "@/components/ui/sonner";
import Home from "@/pages/Home";
import Roster from "@/pages/Roster";
import DayBooking from "@/pages/DayBooking";
import Reports from "@/pages/Reports";
import Certificate from "@/pages/Certificate";
import Admin from "@/pages/Admin";
import { SignInPage, SignUpPage } from "@/pages/Auth";

export default function App() {
  return (
    <ClerkAuthProvider>
      <Routes>
        <Route path="/sign-in/*" element={<SignInPage />} />
        <Route path="/sign-up/*" element={<SignUpPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<Home />} />
          <Route path="/roster" element={<Roster />} />
          <Route path="/roster/:date" element={<DayBooking />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/certificate" element={<Certificate />} />
          <Route path="/admin" element={<Admin />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster richColors />
    </ClerkAuthProvider>
  );
}
