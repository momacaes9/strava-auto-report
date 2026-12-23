# 🔒 Lock In

Lock in with your partner, your friends, your crew — or solo. Workouts come from Apple Health (Strava, Garmin and Apple Watch all save there), with the same rules as the web dashboard: streaks, consistency, pace without outliers, and challenges (1000 km a year, Christmas, Summer 2027 Shape).

- **Themes:** Greek, Jungle, Beach, Mono Black, Mono White, Sunset, Cosmic, Sakura
- **Crews:** solo, partner (any couple), friends or group (any crew). Labels are optional and inclusive.
- **Pro (US$19.99/month):** a personalized week and race predictions. Code `MONICA` makes it free (an App Store Offer Code).
- **Privacy:** no Lock In server and no account. Crews live in the creator's iCloud (CloudKit). Friends never see routes, heart rate or places. Chat has report and block, and filters out phone numbers and e-mails.
- **Ages 13+**, with an age gate in onboarding.

## Run it (Mac + Xcode 16)
```bash
brew install xcodegen
cd app/LockIn && xcodegen && open LockIn.xcodeproj
swift test        # tests for the math, plan, age gate and chat filter
```
Pick an iPhone simulator and press ▶︎. Purchases use `Products.storekit`, so they're free in the simulator.

See **[APP_STORE.md](APP_STORE.md)** to publish.
