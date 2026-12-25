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

## Current build

- Import or photograph a page, read it, translate it, and discuss it in a chosen language.
- Save a place and thought; create review cards and a return brief from supplied text.
- Choose a small next-session goal. Practice recall before revealing the saved thought or requesting a return brief. Type or dictate thoughts and recall answers in the language you speak. Keep each response with the shelf across reloads and account merges, and show earlier returns for the same book.
- Keep the saved passage with each new thought and recall response, and open its page or highlight from the return history.
- Search reached passages with Sarvam EmbeddingGemma 2 before Idea Trail asks Sarvam 105B for a source-cited answer. Long texts are sampled across reached pages and labeled as such.
- Read original and translated paragraphs together, with native or Roman script for Mayura's Indian-language output. PDF and image imports already use Sarvam Document AI Parse to preserve page reading order.
- Compare each new recall with the earlier saved thought and source passage, then save the reader's own reflection. Keep that reflection with the recall across reloads and shelf merges.

## Next product increments

1. **Reading intention:** record whether readers return and continue after setting a small goal. Do not treat opening the app as reading time.
2. **Longitudinal reading:** make earlier reflections easy to revisit beside later returns so readers can see how an idea developed across sessions.
3. **Language bridge:** let readers flag a translation choice that changes their understanding, including code switching, and keep that note beside the source line.
4. **Search scale:** index imported books incrementally so Idea Trail can cover every reached passage without sampling or re-embedding on each search.
5. **Gentle re-entry:** offer reader-controlled reminders only after the core return flow works; keep email delivery separate from the reading model.

## What to validate

- Can a new reader start reading their own book without explanation?
- After a break, can they find their place and continue within a minute?
- Do they answer the recall prompt in their own words? Does seeing their earlier thought help them resume?
- Over a week, how many readers return to the same book, make progress, and can explain an idea they read? Count these separately from visits and AI requests.

Use a few real books and readers before claiming improved reading or retention. The demo should show one complete journey: bring a page, read, save a thought, return, recall, compare, and continue.
