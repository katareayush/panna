# Panna reader pilot

## Goal

Find out whether a reader can begin with their own material, complete a short session, and return on another day without help. The north-star measure is **Weekly Active Reading Days per User**, calculated from qualifying reading days among readers active in the trailing 28 days. Page opens and AI requests do not count.

## Run the pilot

Invite a small group of readers who already want to read more often. Ask them to use their own permitted material for seven days. Observe the first session without explaining the interface. The suggested invitation is: “Try Panna with something you already want to read. Use it for a few minutes when it suits you this week. If you get stuck, use ‘Tell us how reading went’ in Panna Daily.”

Ask each reader to try these tasks:

1. Add or choose a book or passage and start a five-minute session.
2. Save their place and one thought or question.
3. Return on a different day, find that place, recall what stayed with them, and continue.
4. If they want reminders, sign in and opt in. Check that the reminder arrives at their chosen time, and that no reminder arrives after they have already read that day.
5. On one device, open `/read` while online, then test a reload and short reading session with connectivity off. Reconnect and confirm the saved place appears after reloading.

Record whether each task happened without help, the time to first reading, the first point of confusion, and the reader's own words about whether they would return. Do not ask for a favorable rating. The in-app feedback form records where a reader got stuck, what worked, or an idea; contact permission is optional.

## Review results

Run `npm run pilot:report` from a checkout with production database credentials, or run `sudo docker run --rm --env-file /etc/panna/panna.env panna-migrate:<deployed-sha> node scripts/pilot-report.mjs` on the production instance. Add `--feedback` to include the last 50 written reports; keep that output private because it can include readers' words and email addresses only when they allowed contact. The default report shows aggregate WARD, readers who returned on two days, saved places, reading sessions, recall, reminder opt-in, and feedback categories.

Review feedback daily. Fix any blocker that prevents a reader from starting, saving, or returning before recruiting more people. After seven days, compare what people did with what they said. Treat the pilot as successful enough to expand if readers independently return on multiple days and can describe a useful reading outcome; investigate the first-session and return flow if they do not. Do not infer product retention from a single demo or a healthy deployment.

The deployment workflow checks reminder configuration and eligibility without sending email. Actual delivery still needs one opted-in reader to confirm receipt and timing. Offline behavior needs a real browser and device check, because a production build alone cannot prove service-worker behavior.
