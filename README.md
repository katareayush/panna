# Panna · पन्ना

A multilingual reading companion for India, built with Next.js, TypeScript, and Sarvam AI. Bring a story, PDF, paper page, or Kindle highlights; read and discuss it in your language, save your place, and return to the ideas you want to remember. Sarvam powers page extraction, translation, speech, conversation, and recall cards.

## Current build

- Illustrated landing page with a multilingual sample conversation.
- Reading room with original Hindi and English sample stories.
- Add a passage by pasting text or importing a PDF, PNG, or JPG. Sarvam Vision extracts page-level text; the reader keeps the original file and offers a page-aware PDF view.
- Discuss a passage through Sarvam 105B Conversations. Replies can follow Hindi, English, Hinglish, and other Indian languages.
- Generate recall cards through Sarvam 105B and schedule reviews after a correct or missed answer.
- Record short questions or reading thoughts with Saaras v4 speech to text; hear companion replies with Bulbul v4 Flash.
- Translate a selected line or a full page with Mayura.
- Choose a Panna language for the interface, discussion, and cards. Existing cards translate when the language changes.
- Save a living bookmark with the current paragraph and a thought. Return to that place, review a related card, and see reading days from the last week.
- Import Kindle highlights and notes from a user-provided `My Clippings.txt` file. Panna groups them by book and keeps their Kindle locations. It does not access purchased Kindle books or sync the live Kindle reading position.
- Photograph a paper-book page with a phone camera and read it through Sarvam Vision. Add further pages to the same book.
- Generate a short, spoiler-safe return brief from the saved page and thought using Sarvam 105B; Mayura renders it in the chosen language.
- Trace an idea through already-seen pages or highlights, with links back to the relevant places.
- Reading progress, bookmarks, imported text, conversations, and cards are saved in this browser's local storage. Original PDFs and images are stored in this browser's IndexedDB.

Voice notes use short recordings rather than a live Voice Agent call. The app transcribes each recording through Sarvam and plays generated replies on demand.

## Run locally

Requires Node.js 24 or later.

1. Run `npm install`.
2. Copy `.env.example` to `.env` and set `SARVAM_API_KEY` and a random `PANNA_JOB_SECRET`.
3. Run `npm run dev -- --port 3001`, then open `http://localhost:3001`.

Run `npm run sarvam:check` for one Sarvam API call, `npm run typecheck` for strict TypeScript checks, `npm test` for local checks, and `npm run build` for the production build.

Uploaded files are sent to Sarvam Vision for parsing. This local preview has no sign-in or shared library. A database, authentication, and private object storage are needed for cross-device reading and durable accounts.

## Product direction

Panna helps multilingual readers continue books and remember what mattered to them. The core loop is: open a book or page, read in a comfortable language, save a place and a thought, then return to continue and recall. The next infrastructure step is an account-backed library with synced progress and private file storage. Payments and paywalls are outside the current product scope.
