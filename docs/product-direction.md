# Panna product direction

## Promise

Help people finish more of the books they choose and retain their own understanding of what they read. Panna works with paper pages, PDFs, pasted text, and Kindle highlights, and lets readers think across Indian languages.

## The reading loop

1. **Choose a book and begin.** Make the next reading step small and clear.
2. **Read with the page in front.** Translation, voice, and discussion are available when they remove a reading obstacle.
3. **Pause with a thought.** Save the exact place and one thought or question in the reader's own words.
4. **Return from memory.** Before showing a recap or the earlier thought, invite the reader to write what stayed with them.
5. **Continue and revisit.** Show their old and new thoughts together, return to the saved page, and offer a short recap only after recall.

The distinctive experience is continuity of the reader's thinking, not a list of AI tools. AI should help the reader get back to the book and should stay grounded in pages they have reached.

## MVP delivery status

The habit MVP is implemented in the reader: Panna Daily from the saved place; 5, 10, and 15-minute goals; reading-day streaks; opt-in reminders at a chosen or learned hour; sectioned documents and daily targets; a five-minute path; saved position and session progress; spoken daily segments; a weekly report; a reduced comeback target; and an optional AI habit coach. Email reminder delivery requires a separate Resend key and sender in [deployment](deployment.md#reading-reminders). Readers can now enter topics to get a daily suggestion from their own shelf. A small free-books catalog offers genre filters and verified Project Gutenberg source links as a starting point. The reader caches its app shell for offline reloads and reconciles locally saved progress when the connection returns. Broader discovery and social features remain later work.

The next reading layer adds a prominent Continue Reading card, a reader-defined routine cue, persistent comfort controls, inline paragraph help, and a small next step after each session. DRM-free EPUB imports follow the book's spine order. Spoken daily segments highlight the active paragraph. Paper books can be tracked by physical page without requiring a photo.

## Current build

- Import or photograph a page, read it, translate it, and discuss it in a chosen language.
- Save a place and thought; create review cards and a return brief from supplied text.
- Choose a small next-session goal. Practice recall before revealing the saved thought or requesting a return brief. Type or dictate thoughts and recall answers in the language you speak. Keep each response with the shelf across reloads and account merges, and show earlier returns for the same book.
- Keep the saved passage with each new thought and recall response, and open its page or highlight from the return history.
- Index every reached passage in small batches with Sarvam EmbeddingGemma 2, and cache its vector in the browser. Idea Trail ranks the complete reached set before asking Sarvam 105B for a source-cited answer. Related notes in the Reading Thread use the same semantic search.
- Read original and translated paragraphs together, with native or Roman script for Mayura's Indian-language output. PDF and image imports already use Sarvam Document AI Parse to preserve page reading order.
- Compare each new recall with the earlier saved thought and source passage, then save the reader's own reflection. Keep that reflection with the recall across reloads and shelf merges.
- Make the reading thread the entry point: one tap resumes at the saved place in a focused reading view, and a short session can end with a thought or question for the next visit. Show the reader's own question when they return; keep time goals optional. Save completed sessions with the shelf and preserve them during account merges.
- Let readers browse their earlier thoughts and questions beside the book. After a saved session, offer one optional, page-grounded explanation exercise by voice or text. Keep the exercise secondary to continuing to read; save the reader's explanation and Sarvam's brief feedback with that session.
- Panna Daily now offers a small target from the saved place, with 5, 10, or 15-minute choices, a five-minute shortcut, a 28-day calendar, and a reading streak. Saving a place credits a reading day only after a started session lasts at least a minute, or after the reader advances in the text and spends at least 15 seconds. Marking a book finished does not credit a reading day.
- Panna Daily adds a weekly report, a five-minute comeback plan after a gap, and spoken playback of the planned segment. The spoken session saves the reached place when playback finishes. Signed-in readers can opt into email reminders at a chosen hour or at an hour suggested from their reading sessions; delivery needs the separate email key and hourly job described in deployment docs. A habit coach uses the reader's stated obstacle and recent reading-day counts to suggest one next action and an optional goal change.
- New pasted text, parsed PDFs and photos, and uploaded TXT files are divided into short text sections. TXT files are also grouped into reading pages, allowing the daily target to move through longer documents. Existing imported books keep their saved paragraph positions.

## Next product increments

1. **Reading intention:** record whether readers return and continue after setting a small goal. Do not treat opening the app as reading time.
2. **Longitudinal reading:** make earlier reflections easy to revisit beside later returns so readers can see how an idea developed across sessions.
3. **Language bridge:** let readers flag a translation choice that changes their understanding, including code switching, and keep that note beside the source line.
4. **Search scale:** measure indexing time and storage on full-size books and tune batch size or retention if readers hit delays.
5. **Gentle re-entry:** offer reader-controlled reminders only after the core return flow works; keep email delivery separate from the reading model.

## What to validate

- Can a new reader start reading their own book without explanation?
- After a break, can they find their place and continue within a minute?
- Do they answer the recall prompt in their own words? Does seeing their earlier thought help them resume?
- Over a week, how many readers return to the same book, make progress, and can explain an idea they read? Count these separately from visits and AI requests.

Use a few real books and readers before claiming improved reading or retention. The demo should show one complete journey: bring a page, read, save a thought, return, recall, compare, and continue.
