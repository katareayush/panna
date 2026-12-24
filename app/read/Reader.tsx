"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { samples } from "../../lib/samples";
import type { ChatMessage, ReadingDocument, ReviewCard } from "../../lib/types";

const storageKey = "panna:reader:v1";
const day = 24 * 60 * 60 * 1000;
const languages = [
  ["indic", "Auto detect"], ["hi-IN", "Hindi"], ["en-IN", "English"], ["ta-IN", "Tamil"],
  ["te-IN", "Telugu"], ["bn-IN", "Bengali"], ["mr-IN", "Marathi"], ["gu-IN", "Gujarati"],
  ["kn-IN", "Kannada"], ["ml-IN", "Malayalam"], ["pa-IN", "Punjabi"], ["ur-IN", "Urdu"],
];

function initials(title: string) { return [...title].slice(0, 1).join(""); }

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

  function addDocument(document: ReadingDocument) {
    setCustom(previous => [...previous, document].slice(-12));
    setSelectedId(document.id);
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
    if (window.innerWidth < 1280) document.getElementById("companion")?.scrollIntoView({ behavior: "smooth", block: "start" });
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

  return <main className="min-h-screen bg-[#f2e9dc] text-[#392a20]">
    <header className="border-b border-[#ddcbb4] bg-[#f8f1e7]"><div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 py-4 sm:px-8"><Link href="/" className="font-editorial text-3xl font-semibold tracking-[-.07em]">panna<span className="text-[#a74632]">.</span></Link><span className="hidden text-[11px] font-bold uppercase tracking-[.2em] text-[#9b8068] sm:block">Your quiet reading room</span><div className="flex items-center gap-3"><span className="rounded-full border border-[#dfccb4] px-3 py-1.5 text-xs font-semibold text-[#815f48]">{completedIds.length} finished</span><Link href="/" className="text-xs font-semibold text-[#a74632]">Home ↗</Link></div></div></header>
    <div className="mx-auto max-w-[1600px] px-4 pb-16 pt-8 sm:px-8"><div className="mb-8 flex flex-wrap items-end justify-between gap-5"><div><p className="text-[11px] font-bold uppercase tracking-[.24em] text-[#a74632]">पन्ना / Your shelf</p><h1 className="font-editorial mt-2 text-4xl tracking-[-.05em] sm:text-5xl">Make a little room to <em className="text-[#a74632]">read.</em></h1></div><button onClick={() => { setShowAdd(true); setError(""); }} className="rounded-full bg-[#a74632] px-5 py-3 text-sm font-bold text-[#fff7ec] transition hover:bg-[#8d3829]">+ Add something to read</button></div>
      {error && <p role="alert" className="mb-5 rounded-xl border border-[#dfb9a5] bg-[#fff1e8] px-4 py-3 text-sm text-[#9a3e2b]">{error}</p>}
      <div className="mb-4 flex items-center gap-3 rounded-xl border border-[#ddcbb4] bg-[#f8f1e7] px-4 py-3 xl:hidden"><label htmlFor="mobile-book" className="shrink-0 text-[11px] font-bold uppercase tracking-[.14em] text-[#9b795e]">Your shelf</label><select id="mobile-book" value={selected.id} onChange={event => { setSelectedId(event.target.value); setPanel("discuss"); }} className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-[#49352a] outline-none">{library.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div>
      <div className="grid gap-5 xl:grid-cols-[240px_minmax(0,1fr)_360px]">
        <aside className="hidden rounded-[1.25rem] border border-[#ddcbb4] bg-[#f8f1e7] p-4 xl:block xl:min-h-[760px]"><div className="flex items-center justify-between px-2 pb-3"><h2 className="text-[11px] font-bold uppercase tracking-[.2em] text-[#987b63]">Your books & pages</h2><span className="text-xs text-[#aa8c70]">{library.length}</span></div><div className="space-y-2">{library.map(item => <button key={item.id} onClick={() => { setSelectedId(item.id); setPanel("discuss"); setError(""); }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${selected?.id === item.id ? "bg-[#ead8c0]" : "hover:bg-[#f0e4d4]"}`}><span className={`grid h-12 w-10 shrink-0 place-items-center rounded-md border text-xl ${selected?.id === item.id ? "border-[#9f4a35] bg-[#ad4b35] text-[#fff4e8]" : "border-[#d8bfa3] bg-[#e5d2b9] text-[#8d5d41]"}`}>{initials(item.title)}</span><span className="min-w-0"><span className="block truncate text-sm font-semibold text-[#49352a]">{item.title}</span><span className="mt-1 block text-[11px] text-[#947861]">{item.language} · {completedIds.includes(item.id) ? "Finished" : "To read"}</span></span></button>)}</div><div className="mt-7 border-t border-[#dfceb8] px-2 pt-5"><p className="font-deva text-[1.15rem] text-[#a74632]">हर पन्ना मायने रखता है।</p><p className="mt-2 text-xs leading-5 text-[#9b8069]">Your reading and cards are saved in this browser.</p></div></aside>
        <section className="overflow-hidden rounded-[1.25rem] border border-[#ddcbb4] bg-[#fffaf1] shadow-[0_18px_50px_rgba(77,47,30,.08)]"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5d7c5] px-6 py-4 text-[11px] font-bold uppercase tracking-[.15em] text-[#a0846a] sm:px-10"><span>Reading room / {selected.language}</span><span>{Math.max(1, Math.ceil(selected.text.split(/\s+/).length / 180))} min read</span></div><div className="mx-auto max-w-[760px] px-6 pb-16 pt-12 sm:px-10 sm:pt-16"><p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#a74632]">{selected.source}</p><h2 className={`${selected.language === "Hindi" ? "font-deva leading-[1.25]" : "font-editorial leading-[1.05]"} mt-5 text-[clamp(2.7rem,4vw,4.4rem)] tracking-[-.035em] text-[#38291f]`}>{selected.title}</h2><p className="mt-4 text-sm text-[#9b8068]">{selected.author}</p><div className="my-9 h-px w-20 bg-[#b85a40]" /><div data-language={selected.language} className="reader-copy text-[1.2rem] leading-[2.05] text-[#4d3a2d] sm:text-[1.32rem]">{selected.text.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div><div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#e8dbc9] pt-7"><button onClick={() => setCompletedIds(previous => previous.includes(selected.id) ? previous.filter(id => id !== selected.id) : [...previous, selected.id])} className={`rounded-full px-5 py-3 text-xs font-bold ${completedIds.includes(selected.id) ? "border border-[#d7bda3] text-[#8c6248]" : "bg-[#a74632] text-[#fff7eb]"}`}>{completedIds.includes(selected.id) ? "✓ Finished · mark unread" : "Mark this as read ✓"}</button><button onClick={() => send("Ask me one specific question about what I just read. Wait for my answer.")} disabled={busy} className="text-xs font-bold text-[#a74632] disabled:opacity-50">Discuss this page ↗</button></div></div></section>
        <aside id="companion" className="flex min-h-[650px] scroll-mt-4 flex-col overflow-hidden rounded-[1.25rem] border border-[#ddcbb4] bg-[#f8f1e7]"><div className="border-b border-[#dfceb8] p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#a74632] text-xl text-white">✳</span><div><h2 className="font-editorial text-2xl text-[#423025]">Your reading companion</h2><p className="mt-0.5 text-xs text-[#9b8068]">Powered by Sarvam AI</p></div></div><div className="mt-6 flex gap-2"><button onClick={() => setPanel("discuss")} className={`rounded-full px-4 py-2 text-xs font-bold ${panel === "discuss" ? "bg-[#4b3327] text-white" : "border border-[#ddc9b1] text-[#80634c]"}`}>Discuss</button><button onClick={() => setPanel("review")} className={`rounded-full px-4 py-2 text-xs font-bold ${panel === "review" ? "bg-[#4b3327] text-white" : "border border-[#ddc9b1] text-[#80634c]"}`}>Review cards {selectedCards.length > 0 && `(${selectedCards.length})`}</button></div></div>
          {panel === "discuss" ? <><div className="flex-1 space-y-4 overflow-y-auto p-5">{messages.length === 0 ? <div className="rounded-xl border border-[#dfcbb2] bg-[#fff9ef] p-5"><p className="font-deva text-[1.2rem] leading-[1.7] text-[#573d2e]">आपने अभी क्या पढ़ा? चलिए, उस पर बात करते हैं।</p><p className="mt-3 text-xs leading-5 text-[#9b8068]">Ask about a line, or let Panna test what stayed with you.</p><div className="mt-5 space-y-2"><button onClick={() => send("Ask me one specific recall question about this passage. Wait for my answer.")} disabled={busy} className="block text-left text-xs font-semibold text-[#a74632] disabled:opacity-50">↗ Ask me a question</button><button onClick={() => send("What is the main idea of this passage? Explain briefly.")} disabled={busy} className="block text-left text-xs font-semibold text-[#a74632] disabled:opacity-50">↗ Explain the main idea</button></div></div> : messages.map((message, index) => <div key={index} className={`rounded-xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-8 bg-[#e9d7bf] text-[#4c3528]" : "mr-7 border border-[#e5d1b7] bg-[#fff9f0] text-[#574133]"}`}>{message.content}</div>)}{busy && <p className="text-xs text-[#9a7b63]">Panna is thinking…</p>}</div><form onSubmit={event => { event.preventDefault(); send(); }} className="border-t border-[#dfceb8] p-4"><div className="flex gap-2 rounded-xl border border-[#ddc9b1] bg-[#fffaf3] p-1.5"><input value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Ask in any language…" aria-label="Ask Panna" className="min-w-0 flex-1 bg-transparent px-3 text-sm text-[#4f392b] outline-none placeholder:text-[#aa927b]" /><button disabled={busy || !prompt.trim()} className="rounded-lg bg-[#a74632] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">Send ↗</button></div><button type="button" onClick={makeCard} disabled={cardBusy} className="mt-3 w-full text-center text-xs font-semibold text-[#a74632] disabled:opacity-50">{cardBusy ? "Making a card…" : "+ Make a recall card from this page"}</button></form></> : <div className="flex-1 space-y-4 overflow-y-auto p-5"><div className="flex items-center justify-between"><div><p className="text-sm font-semibold text-[#594131]">Remember what you read</p><p className="mt-1 text-xs text-[#a08771]">{dueCards.length} due now</p></div><button onClick={makeCard} disabled={cardBusy} className="rounded-full bg-[#a74632] px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50">{cardBusy ? "Making…" : "+ New card"}</button></div>{selectedCards.length === 0 ? <div className="rounded-xl border border-dashed border-[#d9c1a5] px-4 py-10 text-center text-sm text-[#9d8168]">No cards yet. Make one from this page to begin remembering.</div> : selectedCards.map(card => <div key={card.id} className="rounded-xl border border-[#dfc6aa] bg-[#fffaf1] p-5"><p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#b05038]">{card.dueAt <= Date.now() ? "Ready to review" : `Next review ${new Date(card.dueAt).toLocaleDateString()}`}</p><p className="mt-4 font-deva text-[1.15rem] leading-[1.7] text-[#493326]">{card.question}</p>{revealedCard === card.id ? <><p className="mt-4 border-t border-[#e4d0b8] pt-4 text-sm leading-6 text-[#6d5140]">{card.answer}</p><div className="mt-5 flex gap-2"><button onClick={() => reviewCard(card, false)} className="rounded-full border border-[#dcbda4] px-3 py-2 text-[11px] font-bold text-[#986349]">Review tomorrow</button><button onClick={() => reviewCard(card, true)} className="rounded-full bg-[#a74632] px-3 py-2 text-[11px] font-bold text-white">I remembered ✓</button></div></> : <button onClick={() => setRevealedCard(card.id)} className="mt-5 text-xs font-bold text-[#a74632]">Reveal answer →</button>}</div>)}</div>}
        </aside>
      </div>
    </div>
    {showAdd && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#251910]/55 p-4"><div role="dialog" aria-modal="true" aria-label="Add reading" className="w-full max-w-xl rounded-[1.5rem] border border-[#d8bea0] bg-[#faf3e8] p-6 shadow-2xl sm:p-8"><div className="flex items-start justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#a74632]">Your shelf</p><h2 className="font-editorial mt-2 text-4xl tracking-[-.05em]">Add a reading</h2></div><button onClick={() => { setShowAdd(false); setImportStatus(""); }} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full border border-[#dec8ae] text-xl text-[#805d44]">×</button></div><p className="mt-3 text-sm leading-6 text-[#846b56]">Paste a short passage or upload a page. Your library is saved on this browser.</p><div className="mt-6 flex gap-2"><button onClick={() => setAddTab("paste")} className={`rounded-full px-4 py-2 text-xs font-bold ${addTab === "paste" ? "bg-[#493226] text-white" : "border border-[#ddc8ad] text-[#8d6d55]"}`}>Paste text</button><button onClick={() => setAddTab("upload")} className={`rounded-full px-4 py-2 text-xs font-bold ${addTab === "upload" ? "bg-[#493226] text-white" : "border border-[#ddc8ad] text-[#8d6d55]"}`}>Upload PDF or photo</button></div>{addTab === "paste" ? <form onSubmit={addPasted} className="mt-6 space-y-4"><label className="block text-xs font-bold text-[#6e4e39]">Title<input value={title} onChange={event => setTitle(event.target.value)} maxLength={100} placeholder="What are you reading?" className="mt-2 w-full rounded-xl border border-[#d9c2a6] bg-[#fffaf2] px-4 py-3 text-sm font-normal outline-none focus:border-[#a74632]" /></label><label className="block text-xs font-bold text-[#6e4e39]">Your passage<textarea value={pastedText} onChange={event => setPastedText(event.target.value)} rows={8} maxLength={16000} placeholder="Paste at least a few paragraphs…" className="mt-2 w-full resize-y rounded-xl border border-[#d9c2a6] bg-[#fffaf2] px-4 py-3 text-sm font-normal leading-6 outline-none focus:border-[#a74632]" /></label><button className="rounded-full bg-[#a74632] px-6 py-3 text-sm font-bold text-white">Add to shelf ↗</button></form> : <form onSubmit={importFile} className="mt-6 space-y-4"><label className="block text-xs font-bold text-[#6e4e39]">PDF, PNG or JPG<input type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={event => setFile(event.target.files?.[0] || null)} className="mt-2 block w-full rounded-xl border border-[#d9c2a6] bg-[#fffaf2] p-3 text-sm font-normal text-[#765842] file:mr-4 file:rounded-full file:border-0 file:bg-[#e9d6bd] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#734b35]" /></label><label className="block text-xs font-bold text-[#6e4e39]">Language<select value={language} onChange={event => setLanguage(event.target.value)} className="mt-2 w-full rounded-xl border border-[#d9c2a6] bg-[#fffaf2] px-4 py-3 text-sm font-normal outline-none">{languages.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label><label className="block text-xs font-bold text-[#6e4e39]">Title (optional)<input value={title} onChange={event => setTitle(event.target.value)} maxLength={100} placeholder="Defaults to file name" className="mt-2 w-full rounded-xl border border-[#d9c2a6] bg-[#fffaf2] px-4 py-3 text-sm font-normal outline-none focus:border-[#a74632]" /></label><p className="text-xs leading-5 text-[#977a61]">Sarvam Vision reads the uploaded file. For this preview, use a short document under 5 MB.</p><button disabled={!file || busy} className="rounded-full bg-[#a74632] px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Reading…" : "Read this page ↗"}</button>{importStatus && <p role="status" className="text-xs font-semibold text-[#a74632]">{importStatus}</p>}</form>}</div></div>}
  </main>;
}
