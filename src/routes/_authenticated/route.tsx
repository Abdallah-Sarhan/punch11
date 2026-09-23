import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { FullScreenLoader } from "@/components/app/states";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    if (!data.user.email_confirmed_at) {
      throw redirect({ to: "/verify-email", search: { email: data.user.email ?? undefined } });
    }
    return { user: data.user, pathname: location.pathname };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { pathname } = Route.useRouteContext();
  const navigate = useNavigate();
  const { data: profile, isLoading, isError } = useProfile();

  const needsOnboarding = !isLoading && !isError && !profile?.full_name;
  const onOnboarding = pathname.startsWith("/onboarding");

  useEffect(() => {
    if (needsOnboarding && !onOnboarding) navigate({ to: "/onboarding", replace: true });
    if (!needsOnboarding && onOnboarding && !isLoading) navigate({ to: "/dashboard", replace: true });
  }, [needsOnboarding, onOnboarding, isLoading, navigate]);

  if (isLoading) return <FullScreenLoader />;
  if (needsOnboarding && !onOnboarding) return <FullScreenLoader />;

  return <Outlet />;
}
