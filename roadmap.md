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
- [x] Work profile on the phone: name, role, hospital, unit, roster name, staff number, country and work time zone, with an in-app privacy note and erase-my-data.
- [x] Roster import by pasting rows from a spreadsheet: pick your row, review the seven days, change any shift, then save the week to the planner.
- [x] Backup text: every saved item written as one block of text, with a summary of what it holds, and a restore that checks the text before replacing what is on the phone.
- [x] My leave: balances, leave periods and add leave with days counted from the dates, plus before-leave and return-to-work reminders.
- [ ] Sign in with the existing Shiftly account inside the phone app (waits on the phone's generated Supabase client, which appears at the start of the next run; then install expo-backend-api + supabase-auth-expo).
- [ ] Show and edit the account's real shifts and reminder rules in the phone app through `src/routes/api/public/` operations, replacing the phone-only shifts.
- [x] Roster photo scan screen (`expo/app/scan-roster.tsx`): capture with camera, pick a photo or PDF, upload and extract shifts through `src/routes/api/public/schedule-*`, match your row, review/edit each day and save to the planner.
- [ ] Roster photo scan with on-device text recognition (the reference app uses Google ML Kit, which is a native module the Expo app does not include yet).
- [ ] Excel backup and roster sheets (`.xlsx`) as an import and export format, which needs a spreadsheet module.
- [ ] Team roster: the whole team's week from one photo, with row by row review.
- [ ] Over shift (extra duty) with its own start, end and punches, and a second shift on the same day.
- [ ] Missed-punch follow-ups, end-of-day checks and rests between shifts.
- [ ] Home-screen widget and live countdowns, which are native platform features.
- [ ] Calendar export of a planned week (`.ics`), which needs a sharing module in the phone app.
- [ ] Reminders pushed from the web (web push), which needs the backend infrastructure.
- [ ] Usage analytics, deliberately left out until the account work lands.
- [ ] Before store submission: in-app account deletion, privacy policy page, store listing.
