import {
  createFileRoute,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { FullScreenLoader } from "@/components/app/states";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth", search: { mode: "login" } });
    if (!data.user.email_confirmed_at) {
      throw redirect({ to: "/verify-email", search: data.user.email ? { email: data.user.email } : {} });
    }
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const { data: profile, isLoading, isError } = useProfile();

  const needsOnboarding = !isLoading && !isError && !profile?.full_name;
  const onOnboarding = pathname.startsWith("/onboarding");

  useEffect(() => {
    if (isLoading) return;
    if (needsOnboarding && !onOnboarding) navigate({ to: "/onboarding", replace: true });
    if (!needsOnboarding && onOnboarding) navigate({ to: "/dashboard", replace: true });
  }, [needsOnboarding, onOnboarding, isLoading, navigate]);

  if (isLoading) return <FullScreenLoader />;
  if (needsOnboarding && !onOnboarding) return <FullScreenLoader />;

  return <Outlet />;
}
