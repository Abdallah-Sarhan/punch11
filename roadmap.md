# Roadmap

## Phone app (expo/)
- [x] Installable Android + iPhone app: Today, Schedule, Alerts, Add shift, phone alert tones (Android tone picker), Arabic/English.
- [x] Week planner: assign a shift to any day, keep custom shifts for reuse, start/end per day, 14-day strip on Today.
- [x] Saved shift times: morning, evening, night, on call, custom, day off, sleeping day and leave, with editable hours, per-punch alert style and reset to default.
- [x] Punch alerts: punch in, mid-shift, punch out and extra time, each as an alarm, a silent notification or off.
- [x] Live punch countdown two minutes before a punch and five minutes of red overdue, with open attendance app, I punched, snooze and stop.
- [x] Wake-up alarms that follow the shift and skip days off, plus custom alarms.
- [x] Everyday reminders: title, note, time, repeat (once, daily, every other day, weekly, monthly), date and ring as alarm.
- [x] Punch history for the last 30 days with all / recorded / not recorded filters.
- [x] My leave: balances, leave periods and add leave with days counted from the dates, plus before-leave and return-to-work reminders.
- [ ] Sign in with the existing Shiftly account inside the phone app (waits on the phone's generated Supabase client, which appears at the start of the next run; then install expo-backend-api + supabase-auth-expo).
- [ ] Show and edit the account's real shifts and reminder rules in the phone app through `src/routes/api/public/` operations, replacing the phone-only shifts.
- [ ] Schedule photo upload + review in the phone app.
- [ ] Before store submission: in-app account deletion, privacy policy page, store listing.
