"use client";

import { useMemo, useRef, useState } from "react";
import Brand from "../Brand";
import type { LanguageMoment, ReadingBookmark, ReadingDocument, ReadingSession, RecallAttempt } from "../../lib/types";
import { exportThreadMarkdown, relatedThreadEntries, threadEntries } from "../../lib/reading-thread";
import { semanticEmbeddings } from "../../lib/semantic-embeddings";
import { cosineSimilarity } from "../../lib/semantic-search";
import type { UiKey } from "../../lib/ui-copy";
import s from "./thread.module.css";

type Props = {
  library: ReadingDocument[];
  selectedId: string;
  sessions: ReadingSession[];
  recalls: RecallAttempt[];
  moments: LanguageMoment[];
  bookmarks: Record<string, ReadingBookmark>;
  paperProgress: Record<string, number>;
  language: string;
  t: (key: UiKey) => string;
};

function sourceHref(document: ReadingDocument, page: number, paragraph: number) {
  const params = new URLSearchParams({ book: document.id });
  if (document.kind === "paper" && !document.text) params.set("paperPage", String(page));
  else { params.set("page", String(page)); params.set("paragraph", String(paragraph)); }
  return `/read?${params.toString()}`;
}

export default function ReadingThread({ library, selectedId, sessions, recalls, moments, bookmarks, paperProgress, language, t }: Props) {
  const [bookId, setBookId] = useState(selectedId);
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [relatedIds, setRelatedIds] = useState<string[] | null>(null);
  const [relatedBusy, setRelatedBusy] = useState(false);
  const [relatedError, setRelatedError] = useState(false);
  const relatedRequest = useRef(0);
  const document = library.find(book => book.id === bookId) || library[0];
  const all = useMemo(() => threadEntries(sessions, recalls, moments), [sessions, recalls, moments]);
  const entries = all.filter(entry => entry.documentId === document.id);
  const anchor = all.find(entry => entry.id === anchorId) || entries.find(entry => entry.thought || entry.question || entry.note || entry.answer);
  const related = relatedIds ? relatedIds.map(id => all.find(entry => entry.id === id)).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry)) : [];
  const saved = bookmarks[document.id];
  const pageList = document.chapters?.length ? document.chapters.map(chapter => ({ title: chapter.title, page: chapter.startPage })) : document.pages?.length ? document.pages.map((page, index) => ({ title: page.split(/\n\s*\n/)[0]?.trim().slice(0, 72) || `${t("page")} ${index + 1}`, page: index })) : [];

  function download() {
    const markdown = exportThreadMarkdown(document, all);
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${document.title.replace(/[^\p{L}\p{N} -]/gu, "").trim().slice(0, 50) || "panna"}-thread.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function relatedText(entry: typeof all[number]): string {
    return [entry.thought, entry.question, entry.answer, entry.reflection, entry.note].filter(Boolean).join(" ").trim().slice(0, 1600) || entry.source?.slice(0, 1600) || "";
  }

  async function findRelated(id: string) {
    const source = all.find(entry => entry.id === id);
    if (!source) return;
    const requestId = ++relatedRequest.current;
    setAnchorId(id); setRelatedIds(null); setRelatedError(false); setRelatedBusy(true);
    const candidates = all.filter(entry => entry.id !== id && relatedText(entry));
    if (!candidates.length) { setRelatedIds([]); setRelatedBusy(false); return; }
    try {
      const [query] = await semanticEmbeddings("query", [relatedText(source)]);
      const vectors = await semanticEmbeddings("passage", candidates.map(relatedText));
      if (requestId !== relatedRequest.current) return;
      const matches = candidates.map((entry, index) => ({ id: entry.id, score: cosineSimilarity(query, vectors[index]) }))
        .filter(item => item.score >= 0.35).sort((a, b) => b.score - a.score).slice(0, 4);
      setRelatedIds(matches.map(item => item.id));
    } catch {
      if (requestId !== relatedRequest.current) return;
      setRelatedError(true);
      setRelatedIds(relatedThreadEntries(source, candidates).map(item => item.entry.id));
    } finally { if (requestId === relatedRequest.current) setRelatedBusy(false); }
  }

  return <main className={s.page} lang={language.split("-")[0]}>
    <header className={s.header}><Brand className={s.brand} /><nav><a href="/read">← {t("backToReading")}</a><a href="/profile">{t("readingProfile")}</a></nav></header>
    <div className={s.layout}>
      <div className={s.intro}><small>{t("readingThread")}</small><h1>{t("threadHeading")}</h1><p>{t("threadIntro")}</p></div>
      <label className={s.bookPicker}>{t("threadBook")}<select value={document.id} onChange={event => { relatedRequest.current++; setBookId(event.target.value); setAnchorId(null); setRelatedIds(null); setRelatedError(false); setRelatedBusy(false); }}>{library.map(book => <option key={book.id} value={book.id}>{book.title}</option>)}</select></label>
      <div className={s.columns}>
        <div className={s.mainColumn}>
          {saved?.curiosity && <section className={s.handoff}><small>{t("threadQuestionHandoff")}</small><p>{saved.curiosity}</p><a href={sourceHref(document, saved.page || 0, saved.paragraph)}>{t("continueReading")} →</a></section>}
          <section className={s.card}><div className={s.sectionHeader}><div><small>{t("readingThread")}</small><h2>{document.title}</h2></div><button type="button" onClick={download} disabled={!entries.length}>{t("exportThread")}</button></div>
            {!entries.length && <p className={s.empty}>{t("threadEmpty")}</p>}
            {entries.map(entry => <article className={s.entry} key={entry.id}><div className={s.entryMeta}><span>{entry.kind === "language" ? t("languageMoment") : entry.kind === "recall" ? t("recallResult") : t("readingSession")}</span><time dateTime={new Date(entry.at).toISOString()}>{new Date(entry.at).toLocaleDateString()}</time></div>
              <p className={s.entryPlace}>{document.kind === "paper" ? `${t("page")} ${entry.page}` : `${document.pages?.length || document.chapters?.length ? `${t("page")} ${entry.page + 1} · ` : ""}${t("dailyParagraph")} ${entry.paragraph + 1}`}</p>
              {entry.source && <blockquote>{entry.source.slice(0, 600)}</blockquote>}
              {entry.kind === "recall" && <div className={s.compare}><div><small>{t("youRemembered")}</small><p>{entry.answer}</p></div><div><small>{t("youSaved")}</small><p>{entry.thought || t("noEarlierThought")}</p></div></div>}
              {entry.kind !== "recall" && entry.thought && <p><strong>{t("whatStayed")}</strong> {entry.thought}</p>}
              {entry.question && <p><strong>{t("yourQuestion")}</strong> {entry.question}</p>}
              {entry.kind !== "recall" && entry.answer && <p><strong>{t("youAnswered")}</strong> {entry.answer}</p>}
              {entry.translation && <p><strong>{t("bilingualTranslation")}</strong> {entry.translation}</p>}
              {entry.note && <p><strong>{t("languageNote")}</strong> {entry.note}</p>}
              {entry.reflection && <p><strong>{t("yourReflection")}</strong> {entry.reflection}</p>}
              <div className={s.entryActions}><a href={sourceHref(document, entry.page, entry.paragraph)}>{t("returnToSource")} →</a><button type="button" onClick={() => void findRelated(entry.id)}>{t("findRelated")}</button></div>
            </article>)}
          </section>
        </div>
        <aside className={s.sideColumn}>
          <section className={s.card}><small>{t("bookMap")}</small><h2>{document.kind === "paper" ? t("paperTracker") : document.chapters?.length ? t("chapters") : t("yourPlace")}</h2>
            {document.kind === "paper" && <p>{t("currentPageLabel")}: <b>{paperProgress[document.id] || 1}</b>{document.paperTotalPages ? ` / ${document.paperTotalPages}` : ""}</p>}
            {saved && <a className={s.currentPlace} href={sourceHref(document, document.kind === "paper" ? paperProgress[document.id] || 1 : saved.page || 0, saved.paragraph)}>{t("continueReading")} →</a>}
            {pageList.length > 0 && <ol className={s.mapList}>{pageList.map(item => <li key={item.page}><a href={sourceHref(document, item.page, 0)}><span>{document.chapters?.length ? item.title : `${t("page")} ${item.page + 1}`}</span><small>{document.chapters?.length ? `${t("page")} ${item.page + 1}` : item.title}</small></a></li>)}</ol>}
            {!pageList.length && document.kind === "paper" && <p>{t("paperMapTip")}</p>}
            {!pageList.length && document.kind !== "paper" && !saved && <a href={sourceHref(document, 0, 0)}>{t("openBook")} →</a>}
          </section>
          <section className={s.card}><small>{t("ideaConnections")}</small><h2>{t("relatedIdeas")}</h2>{anchorId && anchor && <p className={s.relatedFrom}>{t("relatedTo")}: {anchor.thought || anchor.note || anchor.question || anchor.answer || anchor.source?.slice(0, 90)}</p>}{relatedBusy && <p className={s.empty} role="status">{t("findingRelated")}</p>}{relatedError && <p className={s.empty}>{t("relatedSearchError")} {related.length > 0 && t("sharedWords")}</p>}{!relatedBusy && !related.length && <p className={s.empty}>{anchorId ? t("noRelatedIdeas") : t("chooseRelatedNote")}</p>}{related.map(entry => { const book = library.find(item => item.id === entry.documentId); return book && <a className={s.relatedEntry} key={entry.id} href={sourceHref(book, entry.page, entry.paragraph)}><strong>{book.title}</strong><span>{entry.thought || entry.note || entry.answer || entry.source?.slice(0, 110)}</span><small>{relatedError ? t("sharedWords") : t("relatedByMeaning")}</small></a>; })}</section>
        </aside>
      </div>
    </div>
  </main>;
}
