# Roadmap

## Phone app (expo/)
- [x] Installable Android + iPhone app: Today, Schedule, Alerts, Add shift, phone alert tones (Android tone picker), Arabic/English.
- [ ] Sign in with the existing Shiftly account inside the phone app (waits on the phone's generated Supabase client, which appears at the start of the next run; then install expo-backend-api + supabase-auth-expo).
- [ ] Show and edit the account's real shifts and reminder rules in the phone app through `src/routes/api/public/` operations, replacing the phone-only shifts.
- [ ] Schedule photo upload + review in the phone app.
- [ ] Before store submission: in-app account deletion, privacy policy page, store listing.
