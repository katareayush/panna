"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import SarvamCredit from "../SarvamCredit";
import { accent } from "../fonts";
import Brand from "../Brand";
import s from "./reader.module.css";
import { samples } from "../../lib/samples";
import type { ChatMessage, ReadingDocument, ReviewCard } from "../../lib/types";

const storageKey = "panna:reader:v1";
const day = 24 * 60 * 60 * 1000;
const languages = [
  ["indic", "Auto detect"], ["hi-IN", "Hindi"], ["en-IN", "English"], ["ta-IN", "Tamil"],
  ["te-IN", "Telugu"], ["bn-IN", "Bengali"], ["mr-IN", "Marathi"], ["gu-IN", "Gujarati"],
  ["kn-IN", "Kannada"], ["ml-IN", "Malayalam"], ["pa-IN", "Punjabi"], ["ur-IN", "Urdu"],
];

const prompts = {
  summary: "Explain the main idea of this passage briefly.",
  quiz: "Ask me one specific recall question about this passage. Wait for my answer.",
  discussion: "Ask me one specific question about what I just read. Wait for my answer.",
};

const shortcutLabels = new Map([
  [prompts.summary, "Summarize"],
  [prompts.quiz, "Quiz me"],
  [prompts.discussion, "Discuss this page"],
  ["What is the main idea of this passage? Explain briefly.", "Summarize"],
]);

const paths = {
  shelf: "M4 4v16M8 4v16m4-16v16m3-15 5 14",
  plus: "M12 5v14M5 12h14",
  check: "m5 12 4 4L19 6",
  send: "M12 20V4m-7 7 7-7 7 7",
  cards: "M7 7h14v13H7zM3 16V3h14",
  chat: "M5 18a9 9 0 1 1 4 2l-6 1zM8 10h8m-8 4h5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  spark: "M10 4Q11 13 19 14Q11 15 10 23Q9 15 1 14Q9 13 10 4ZM19 1v7m-3.5-3.5h7",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export default function Reader() {
  const [custom, setCustom] = useState<ReadingDocument[]>([]);
  const [selectedId, setSelectedId] = useState(samples[0].id);
  const [cards, setCards] = useState<ReviewCard[]>([]);
  const [messagesByDoc, setMessagesByDoc] = useState<Record<string, ChatMessage[]>>({});
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [panel, setPanel] = useState("discuss");
  const [showAdd, setShowAdd] = useState(false);
  const [addTab, setAddTab] = useState("paste");
  const [title, setTitle] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState("indic");
  const [importStatus, setImportStatus] = useState("");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [error, setError] = useState("");
  const [revealedCard, setRevealedCard] = useState<string | null>(null);

  const shelf = useRef<HTMLDialogElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  const library = useMemo(() => [...samples, ...custom], [custom]);
  const selected = library.find(item => item.id === selectedId) || library[0];
  const messages = messagesByDoc[selected?.id] || [];
  const selectedCards = cards.filter(card => card.documentId === selected?.id);
  const dueCards = selectedCards.filter(card => card.dueAt <= Date.now());

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
      if (Array.isArray(stored.custom)) setCustom(stored.custom);
      if (typeof stored.selectedId === "string") setSelectedId(stored.selectedId);
      if (Array.isArray(stored.cards)) setCards(stored.cards);
      if (stored.messagesByDoc && typeof stored.messagesByDoc === "object") setMessagesByDoc(stored.messagesByDoc);
      if (Array.isArray(stored.completedIds)) setCompletedIds(stored.completedIds);
    } catch { /* Start with the sample shelf if storage is unavailable. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ custom, selectedId, cards, messagesByDoc, completedIds })); }
    catch { setError("This browser could not save your reading. Try a smaller passage."); }
  }, [ready, custom, selectedId, cards, messagesByDoc, completedIds]);

  useEffect(() => {
    if (showAdd) dialog.current?.showModal();
    else dialog.current?.close();
  }, [showAdd]);

  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [messages.length, selected.id, panel, busy]);

  function selectReading(id: string) {
    setSelectedId(id);
    setPrompt("");
    setError("");
    setPanel("discuss");
    window.scrollTo(0, 0);
  }

  function addDocument(document: ReadingDocument) {
    setCustom(previous => [...previous, document].slice(-12));
    selectReading(document.id);
    setShowAdd(false);
    setTitle(""); setPastedText(""); setFile(null); setImportStatus(""); setError("");
    setPanel("discuss");
  }

  function addPasted(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = pastedText.trim();
    if (text.length < 80 || text.length > 16000 || !title.trim()) { setError("Add a title and 80–16,000 characters of text."); return; }
    addDocument({ id: crypto.randomUUID(), title: title.trim().slice(0, 100), author: "From your shelf", language: "Your text", source: "Pasted", text });
  }

  async function importFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true); setError(""); setImportStatus("Sending page to Sarvam Vision…");
    try {
      const form = new FormData(); form.set("file", file); form.set("language", language);
      const started = await fetch("/api/import", { method: "POST", body: form });
      const start = await started.json() as { token?: string; error?: string };
      if (!started.ok || !start.token) throw new Error(start.error || "Could not start import.");
      for (let attempt = 0; attempt < 45; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        const response = await fetch(`/api/import?token=${encodeURIComponent(start.token)}`);
        const result = await response.json() as { status?: string; error?: string; text?: string; pages?: number; truncated?: boolean };
        if (!response.ok || result.error) throw new Error(result.error || "Could not read this page.");
        if (result.status === "completed" || result.status === "partially_completed") {
          if (typeof result.text !== "string") throw new Error("No readable text was returned.");
          addDocument({ id: crypto.randomUUID(), title: (title.trim() || file.name.replace(/\.[^.]+$/, "")).slice(0, 100), author: "From your shelf", language: languages.find(item => item[0] === language)?.[1] || "Your language", source: `Sarvam Vision · ${result.pages || 1} page${result.pages === 1 ? "" : "s"}`, text: result.text });
          if (result.truncated) setError("Only the first part of this document was added. Try a shorter file for discussion.");
          return;
        }
        setImportStatus(`Reading your page… ${result.status || "processing"}`);
      }
      throw new Error("This import is taking longer than expected. Try again shortly.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not read this file."); setImportStatus(""); }
    finally { setBusy(false); }
  }

  async function send(text: string = prompt) {
    const message = text.trim();
    if (!message || busy || !selected) return;
    setBusy(true); setError(""); setPrompt(""); setPanel("discuss");
    if (window.innerWidth <= 900) document.getElementById("companion")?.scrollIntoView({ behavior: "auto", block: "start" });
    const history = messages.slice(-10);
    setMessagesByDoc(previous => ({ ...previous, [selected.id]: [...history, { role: "user" as const, content: message }] }));
    try {
      const response = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passage: selected.text, message, history }) });
      const result = await response.json() as { reply?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Panna could not respond.");
      if (!result.reply) throw new Error("Panna returned an empty reply.");
      setMessagesByDoc(previous => ({ ...previous, [selected.id]: [...history, { role: "user" as const, content: message }, { role: "assistant" as const, content: result.reply! }] }));
    } catch (error) { setError(error instanceof Error ? error.message : "Panna could not respond."); setMessagesByDoc(previous => ({ ...previous, [selected.id]: history })); }
    finally { setBusy(false); }
  }

  async function makeCard() {
    if (!selected || cardBusy) return;
    setCardBusy(true); setError("");
    try {
      const response = await fetch("/api/cards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passage: selected.text, language: ["Your text", "Auto detect"].includes(selected.language) ? "the passage's language" : selected.language, existingQuestions: selectedCards.map(card => card.question) }) });
      const result = await response.json() as { card?: { question: string; answer: string }; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not make a card.");
      if (!result.card?.question || !result.card.answer) throw new Error("No review card was returned.");
      const card = result.card;
      setCards(previous => [{ question: card.question, answer: card.answer, id: crypto.randomUUID(), documentId: selected.id, dueAt: Date.now(), streak: 0 }, ...previous].slice(0, 60));
      setPanel("review");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not make a card."); }
    finally { setCardBusy(false); }
  }

  function reviewCard(card: ReviewCard, remembered: boolean) {
    setCards(previous => previous.map(item => item.id === card.id ? { ...item, streak: remembered ? item.streak + 1 : 0, dueAt: Date.now() + (remembered ? [1, 3, 7, 14][Math.min(item.streak, 3)] : 1) * day } : item));
    setRevealedCard(null);
  }

  const finished = completedIds.includes(selected.id);
  const hindi = selected.language === "Hindi";
  const makeButton = <button className={s.secondary} onClick={makeCard} disabled={cardBusy}>
    <Icon name="plus" />{cardBusy ? "Making card…" : "New card"}
  </button>;

  return <main className={s.room}>
    <header className={s.header}>
      <Brand className={s.brand} />
      <button className={s.library} onClick={() => shelf.current?.showModal()}><Icon name="shelf" />My shelf</button>
      <a href="#companion" className={s.jump} aria-label="Companion"><Icon name="chat" /></a>
      <button className={s.primary} disabled={busy} onClick={() => { setShowAdd(true); setError(""); }}>
        <Icon name="plus" />Add
      </button>
    </header>

    <dialog ref={shelf} className={`${s.dialog} ${s.shelf}`} aria-label="My shelf">
      <header><h2>My shelf</h2><button aria-label="Close" onClick={() => shelf.current?.close()}>×</button></header>
      <div>
        {library.map(item => <button key={item.id} onClick={() => { shelf.current?.close(); selectReading(item.id); }} aria-current={selected.id === item.id}>
          {item.source === "Panna original"
            ? <span className={s.cover} style={{ backgroundPosition: item.language === "Hindi" ? "50%" : "7%" }} />
            : <span className={s.cover}><Icon name="book" /></span>}
          <span><strong>{item.title}</strong><small>{item.language} · {completedIds.includes(item.id) ? "Finished" : "To read"}</small></span>
        </button>)}
      </div>
      <p>{completedIds.length} finished · Saved in this browser</p>
    </dialog>

    <div className={s.layout}>
      <article className={s.paper}>
        {selected.source === "Panna original" && <Image className={s.scene} src="/images/bookshop.webp" alt="A little bookshop on a rainy lane in Old Delhi" width={1800} height={600} unoptimized preload />}
        <div className={s.story}>
          <div className={s.tools}>
            <span>{selected.source}</span>
            <span><Icon name="clock" />{Math.max(1, Math.ceil(selected.text.split(/\s+/).length / 180))} min read</span>
            <div>
              <button aria-label="Decrease text size" disabled={scale <= -2} onClick={() => setScale(scale - 1)}>A−</button>
              <button aria-label="Increase text size" disabled={scale >= 3} onClick={() => setScale(scale + 1)}>A+</button>
            </div>
          </div>
          <div lang={hindi ? "hi" : undefined}>
            <h1 className={hindi ? "font-deva" : selected.language === "English" ? accent.className : "font-editorial"}>{selected.title}</h1>
            <div data-language={selected.language} className={`reader-copy ${s.copy}`} style={{fontSize: `calc(${hindi ? "1.18rem" : "1.35rem"} + ${scale * 2}px)`}}>
              {selected.text.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
          </div>
          <footer>
            <button className={finished ? s.secondary : s.primary} onClick={() => setCompletedIds(previous => previous.includes(selected.id) ? previous.filter(id => id !== selected.id) : [...previous, selected.id])}>
              <Icon name="check" />{finished ? "Mark unread" : "Mark as read"}
            </button>
            <button onClick={() => send(prompts.discussion)} disabled={busy}><Icon name="chat" />Discuss</button>
          </footer>
        </div>
      </article>

      <aside id="companion" className={s.companion}>
        <div className={s.heading}>
          <h2><Icon name="spark" />Companion</h2>
          <SarvamCredit className={s.credit} />
        </div>
        <div className={s.tabs}>
          <button aria-pressed={panel === "discuss"} onClick={() => setPanel("discuss")}><Icon name="chat" />Discuss</button>
          <button aria-pressed={panel === "review"} onClick={() => setPanel("review")}><Icon name="cards" />Cards {selectedCards.length > 0 && `(${selectedCards.length})`}</button>
        </div>
        {error && !showAdd && <p role="alert">{error}</p>}
        {panel === "discuss" ? <>
          <div className={s.thread} ref={thread} role="log">
            {!messages.length && <div className={s.welcome}>
              <h3>Ask <em className={accent.className}>Panna.</em></h3>
              <button onClick={() => send(prompts.summary)} disabled={busy}>Summarize</button>
              <button onClick={() => send(prompts.quiz)} disabled={busy}>Quiz me</button>
            </div>}
            {messages.map((message, index) => <p key={index} className={message.role === "user" ? s.user : s.reply}>{message.role === "user" ? shortcutLabels.get(message.content) ?? message.content : message.content}</p>)}
            {busy && <small>Panna is thinking…</small>}
          </div>
          <form className={s.compose} onSubmit={event => { event.preventDefault(); send(); }}>
            <input value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Ask in any language…" aria-label="Ask Panna" />
            <button aria-label="Send message" disabled={busy || !prompt.trim()} className={s.primary}><Icon name="send" /></button>
          </form>
        </> : <>
          <div className={s.thread}>
            {!selectedCards.length ? <div className={s.welcome}>
              <h3>Remember <em className={accent.className}>more.</em></h3>
              <p>Create a card to test your memory.</p>
            </div> : <small>{dueCards.length} due now</small>}
            {selectedCards.map(card => <section key={card.id} className={s.card}>
              <small>{card.dueAt <= Date.now() ? "Ready to review" : `Next review ${new Date(card.dueAt).toLocaleDateString()}`}</small>
              <h3>{card.question}</h3>
              {revealedCard === card.id ? <>
                <p>{card.answer}</p>
                <button onClick={() => reviewCard(card, false)}>Review tomorrow</button>
                <button className={s.primary} onClick={() => reviewCard(card, true)}>I remembered <Icon name="check" /></button>
              </> : <button onClick={() => setRevealedCard(card.id)}>Reveal answer →</button>}
            </section>)}
          </div>
          {makeButton}
        </>}
      </aside>
    </div>

    <dialog ref={dialog} className={s.dialog} aria-labelledby="add-heading" onCancel={event => { if (busy) event.preventDefault(); else { setShowAdd(false); setError(""); } }} onClose={() => setFile(null)}>
      <header><h2 id="add-heading">Add to shelf</h2><button disabled={busy} onClick={() => { setShowAdd(false); setError(""); }} aria-label="Close">×</button></header>
      <div className={s.tabs}>
        <button disabled={busy} aria-pressed={addTab === "paste"} onClick={() => {setAddTab("paste"); setError(""); setFile(null);}}>Paste text</button>
        <button disabled={busy} aria-pressed={addTab === "upload"} onClick={() => {setAddTab("upload"); setError("");}}>Upload</button>
      </div>
      <form onSubmit={addTab === "paste" ? addPasted : importFile}>
        <label>Title {addTab === "upload" && "(optional)"}<input value={title} onChange={event => setTitle(event.target.value)} maxLength={100} placeholder={addTab === "paste" ? "What are you reading?" : "Defaults to file name"} /></label>
        {addTab === "paste" ? <label>Your passage<textarea value={pastedText} onChange={event => setPastedText(event.target.value)} rows={7} maxLength={16000} placeholder="Paste 80–16,000 characters here…" /></label> : <>
          <label>PDF, PNG or JPG<input key={String(showAdd)} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={event => setFile(event.target.files?.[0] || null)} /></label>
          <label>Language<select value={language} onChange={event => setLanguage(event.target.value)}>{languages.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
          <p>Sarvam Vision reads your upload. Use a short document under 5 MB.</p>
        </>}
        {error && showAdd && <p role="alert">{error}</p>}
        <button disabled={busy || (addTab === "upload" && !file)} className={s.primary}>{busy ? "Reading…" : "Add →"}</button>
        {importStatus && <p role="status">{importStatus}</p>}
      </form>
    </dialog>
  </main>;
}
