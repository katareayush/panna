# Panna · पन्ना

A multilingual reading companion for India, built with Next.js, TypeScript, and Sarvam AI. Bring a story, PDF, paper page, or Kindle highlights; read and discuss it in your language, save your place, and return to the ideas you want to remember. Sarvam powers page extraction, translation, speech, conversation, and recall cards.

Live app: [panna.katareayush.com](https://panna.katareayush.com).

## Current build

- Illustrated landing page with a multilingual sample conversation.
- Reading room with original Hindi and English sample stories.
- Curated free classics by genre at `/library`, linked to their Project Gutenberg source records. Readers can download an EPUB there and import it into Panna.
- Add a passage by pasting text or importing a TXT, PDF, PNG, or JPG. Long text blocks are split into manageable reading sections; TXT files become reading pages. Sarvam Vision extracts page-level text from PDFs and images; the reader keeps those original files and offers a page-aware PDF view.
- Discuss a passage through Sarvam 105B Conversations. Replies can follow Hindi, English, Hinglish, and other Indian languages.
- Generate recall cards through Sarvam 105B and schedule reviews after a correct or missed answer.
- Record short chat questions with Saaras v4 speech to text. Dictate turns spoken thoughts and recall answers into editable text, including code mixed speech. Hear companion replies with Bulbul v4 Flash.
- Translate a selected line or a full page with Mayura. Full-page reading pairs each original paragraph with its translation; readers can choose native or Roman script for Indian-language output.
- Choose a Panna language for the interface, discussion, and cards. Existing cards translate when the language changes.
- Save a living bookmark with the current paragraph and a thought. Return to that place, review a related card, and see reading days from the last week.
- Set a small goal for the next reading session. On return, recall what stayed with you before revealing your saved thought or requesting an AI recap. Compare that memory with the earlier thought and source passage, then save what changed in your understanding; these responses remain with your shelf.
- Resume at the saved place with one tap in a focused reading view, even if you only want to read a paragraph. Open the companion when needed. At the end, optionally leave a spoken or typed question for your future self; Panna brings it back on your next visit. Saved sessions stay with your shelf across devices and account merges. Time goals are optional.
- Revisit earlier thoughts and questions from the same book. After saving a session, optionally answer one page-grounded question by voice or text; Sarvam 105B responds with a concise observation tied to the passage. These explanations stay with the reading thread.
- Carry a question into the next session and answer it when you pause again. The earlier question, your answer, and optional explanation feedback remain visible in the book's reading history.
- Open Panna Daily for a 5, 10, or 15-minute target from your saved place. Its calendar, streak, and weekly report focus on reading days. After a break, the daily target becomes five minutes without replacing your usual goal. Listen to the prepared segment and save the reached place when playback finishes.
- A Continue Reading card opens the most recently saved book. Readers can attach a five-minute reading plan to a daily routine and adjust text spacing, width, font, and background. Select text or use a paragraph's Explain button for help on the page.
- Import DRM-free EPUB books in spine order, up to 2 million readable characters. Jump between chapters, see supported inline illustrations, and return to source sections from the Reading Thread. Larger shelves use browser database storage for offline reloads.
- Start audio at any paragraph, then play once to continue through the planned reading segment. Pause, resume, replay, skip between paragraphs, change speed, or stop from a control bar that stays in reach. Supported browsers also expose system media controls. Stopping saves the reached place.
- Track a paper book by title without photographing it. Record the physical page reached and an optional thought after a session, then photograph pages later if useful.
- Open the Reading Thread to revisit sessions, recall answers alongside earlier thoughts, saved language moments, and questions carried into the next visit. Return to the source, see a book map and related notes, or export one book's thread as Markdown.
- Signed-in readers can opt into email reminders at a chosen hour or an hour suggested from their reading history. Panna skips reminders on days already read. The optional habit coach uses a reader's stated obstacle and recent reading days to suggest a small next action and goal.
- Import Kindle highlights and notes from a user-provided `My Clippings.txt` file. Panna groups them by book and keeps their Kindle locations. It does not access purchased Kindle books or sync the live Kindle reading position.
- Photograph a paper-book page with a phone camera and read it through Sarvam Vision. Add further pages to the same book.
- Generate a short, spoiler-safe return brief from the saved page and thought using Sarvam 105B; Mayura renders it in the chosen language.
- Trace an idea through every reached passage or highlight, with links back to the relevant places. Passage vectors are cached locally after the first search. Find related notes by meaning in the Reading Thread.
- Reading progress, bookmarks, imported text, conversations, and cards are saved in Neon Postgres. Original PDFs and images are stored in private Neon Object Storage. The browser keeps local copies when possible.
- Readers can begin without an account, then create one to keep their shelf and open it on another device. Neon Auth handles email sign-in and recovery codes.
- When a returning account has a separate guest shelf, the reader can merge its books, bookmarks, progress, cards, conversations, and original files into the account shelf.
- Remove imported books and their original files from the shelf. PDF pages render in the reader with page navigation and zoom.
- Interface translations are cached in Postgres so each language version is generated once and reused across readers.

Voice notes use short recordings rather than a live Voice Agent call. The app transcribes each recording through Sarvam and plays generated replies on demand.

## Run locally

Requires Node.js 24 or later.

1. Run `npm install`.
2. Run `neon init -y --org-id org-misty-morning-00334655 --project-id quiet-firefly-43611465 --branch production --services postgres,object-storage`, then `neon deploy` to pull the Neon environment into `.env` (or `.env.local` if no `.env` exists). Set `SARVAM_API_KEY`, a random `PANNA_JOB_SECRET`, `PANNA_READER_SECRET`, and `NEON_AUTH_COOKIE_SECRET`; both secrets must be at least 32 characters.
3. Run `npm run db:migrate` to create the reader and account tables. If your Neon variables are in `.env.local`, copy or load them into `.env` for this script.
4. Run `npm run dev -- --port 3001`, then open `http://localhost:3001`.

Run `npm run sarvam:check` for one Sarvam API call, `npm run typecheck` for strict TypeScript checks, `npm test` for local checks, and `npm run build` for the production build.

Costly and stateful API requests use shared Neon rate limits. Repeated calls return HTTP 429 with a `Retry-After` header; the limits cover AI, voice, imports, embeddings, shelf sync, and original-file access. Client IPs are hashed before storage. The production deploy checks the app, database, Docker container, Nginx, certificate renewal timer, and available disk space.

Email reminders additionally require `RESEND_API_KEY`, `PANNA_REMINDER_FROM`, and an hourly call to the protected delivery route. See [deployment instructions](docs/deployment.md#reading-reminders). Without them, the reminder preference is saved but no email is sent.

Uploaded files are sent to Sarvam Vision for parsing. A signed, HTTP-only browser cookie identifies a guest shelf. Existing browser-saved reading state migrates to Neon when that browser first loads its shelf. Creating an account links that guest shelf to the Neon Auth user, including access to its private original files. Signing in elsewhere restores the same shelf. Guest shelves without an account still cannot be recovered after their browser cookie is cleared.

The production Docker image and deployment steps are in [docs/deployment.md](docs/deployment.md). The deployed origin, custom email provider, and live signup and password recovery flows have been checked. Email reminder delivery still needs an opted-in reader to confirm receipt and timing; the seven-day reader pilot and offline device check remain to be done. See [the pilot guide](docs/pilot.md).

## Product direction

Panna helps multilingual readers continue books and remember what mattered to them. The core loop is: open a book or page, read in a comfortable language, save a place and a thought, then return to continue and recall. Payments and paywalls are outside the current product scope.

The longer term plan and validation questions are in [docs/product-direction.md](docs/product-direction.md).
The seven-day reader pilot, task checklist, and private report instructions are in [docs/pilot.md](docs/pilot.md).
