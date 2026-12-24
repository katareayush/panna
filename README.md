# Panna · पन्ना

A Next.js and TypeScript reading companion for India. Read a page, talk it through in your language, and return to the ideas you want to remember.

## Current build

- Editorial light landing page with a warm beige, brown, and terracotta palette.
- Reading room with original Hindi and English sample stories.
- Add a passage by pasting text or importing a short PDF, PNG, or JPG. Sarvam Vision parses uploads.
- Discuss a passage through Sarvam 105B Conversations. Replies can follow Hindi, English, Hinglish, and other Indian languages.
- Generate recall cards through Sarvam 105B and schedule reviews after a correct or missed answer.
- Reading progress, imported text, conversations, and cards are saved in this browser's local storage.

The web Voice Agent is the next product step. The current companion uses live text chat; it does not yet listen or speak.

## Run locally

Requires Node.js 24 or later.

1. Run `npm install`.
2. Copy `.env.example` to `.env` and set `SARVAM_API_KEY` and a random `PANNA_JOB_SECRET`.
3. Run `npm run dev -- --port 3001`, then open `http://localhost:3001`.

Run `npm run sarvam:check` for one Sarvam API call, `npm run typecheck` for strict TypeScript checks, `npm test` for local checks, and `npm run build` for the production build.

Uploaded files are sent to Sarvam Vision for parsing. The app keeps the extracted text in the current browser only. This local preview has no sign-in or shared library; add production authentication and storage before public deployment.

## Hackathon direction

Main track: **Read More Books**. Demo loop: open a page, understand it in your language, answer a recall question, and revisit the saved idea.
