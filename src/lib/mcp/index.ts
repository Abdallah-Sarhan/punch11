import { auth, defineMcp } from "@lovable.dev/mcp-js";
import getProfile from "./tools/get-profile";
import listSchedules from "./tools/list-schedules";
import listShifts from "./tools/list-shifts";

const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "schedule-pal",
  title: "Schedule Pal",
  version: "0.1.0",
  instructions:
    "Read-only access to the signed-in user's Shiftly data: profile, uploaded schedules and upcoming shifts.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [getProfile, listSchedules, listShifts],
});
