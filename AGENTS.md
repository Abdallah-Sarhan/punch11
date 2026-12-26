<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture
- The native Android/iPhone app is the Expo app in `expo/`; the TanStack Start app in `src/` is its backend and the website. Why: the user needs a real installed app with phone alert tones. `capacitor.config.ts` is a superseded earlier attempt; do not extend it.
- Phone alerts are local notifications scheduled on the device from `expo/lib/reminders.ts` rules through `expo/lib/os/notifications`. Why: they must ring with the phone's own tone without a server push.
- Once the phone has sign-in, phone code reads and writes account data only through operations under `src/routes/api/public/`, never `supabase.from()` in `expo/`. Why: installed builds keep calling the shapes they shipped with.
