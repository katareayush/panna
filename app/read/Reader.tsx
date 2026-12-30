"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import SarvamCredit from "../SarvamCredit";
import { accent } from "../fonts";
import Brand from "../Brand";
import LanguagePicker from "../LanguagePicker";
import PdfPage from "./PdfPage";
import ReadingThread from "./ReadingThread";
import s from "./reader.module.css";
import { samples } from "../../lib/samples";
import { deleteOriginal, loadOriginal, saveOriginal } from "../../lib/local-files";
import { clearLocalShelf, loadLocalShelf, saveLocalShelf } from "../../lib/local-shelf";
import { parseKindleClippings } from "../../lib/kindle";
import { allReachedExcerpts, bestExcerpts } from "../../lib/semantic-search";
import { semanticEmbeddings } from "../../lib/semantic-embeddings";
import { adjacentReadableParagraph, audioChunks, dailyReadingTarget, daysSinceReading, localReadingDay, qualifiesReadingDay, readingMinutes, readingPagesFromText, readingStreak, segmentReadingText, verifiedReadingDays, weeklyReadingReport } from "../../lib/daily-reading";
import { suggestedReminderHour } from "../../lib/reminders";
import { productLanguages, uiCopy, uiCopyVersion, type UiKey } from "../../lib/ui-copy";
import { authClient } from "../../lib/auth/client";
import { dailyPick } from "../../lib/daily-pick";
import { reconcileShelf } from "../../lib/reconcile-shelf";
import { advanceAudioBookmark } from "../../lib/reading-progress";
import type { ChatMessage, LanguageMoment, ReaderComfort, ReadingCue, ReadingBookmark, ReadingDocument, ReadingReminder, ReadingSession, RecallAttempt, ReviewCard } from "../../lib/types";

const dirtyKey = "panna:reader:pending-sync";
const day = 24 * 60 * 60 * 1000;
type TranslationScript = "native" | "roman";
type PageTranslation = { paragraphs: string[]; translation: string };
type StoredShelf = { custom?: ReadingDocument[]; selectedId?: string; cards?: ReviewCard[]; messagesByDoc?: Record<string, ChatMessage[]>; completedIds?: string[]; bookmarks?: Record<string, ReadingBookmark>; readingDays?: string[]; readingDayVersion?: number; readingSessions?: ReadingSession[]; pageByDoc?: Record<string, number>; readingGoals?: Record<string, number>; reminder?: ReadingReminder; habitObstacle?: string; recallAttempts?: RecallAttempt[]; uiLanguage?: string; interests?: string; readingCue?: ReadingCue; comfort?: ReaderComfort; paperProgress?: Record<string, number>; languageMoments?: LanguageMoment[]; audioSpeed?: number };
const defaultComfort: ReaderComfort = { fontSize: 0, lineSpacing: 1.8, width: "wide", theme: "paper", font: "serif" };
const languages = [
  ["indic", "Auto detect"], ["hi-IN", "Hindi"], ["en-IN", "English"], ["ta-IN", "Tamil"],
  ["te-IN", "Telugu"], ["bn-IN", "Bengali"], ["mr-IN", "Marathi"], ["gu-IN", "Gujarati"],
  ["kn-IN", "Kannada"], ["ml-IN", "Malayalam"], ["pa-IN", "Punjabi"], ["od-IN", "Odia"],
  ["as-IN", "Assamese"], ["brx-IN", "Bodo"], ["doi-IN", "Dogri"], ["ks-IN", "Kashmiri"],
  ["kok-IN", "Konkani"], ["mai-IN", "Maithili"], ["mni-IN", "Manipuri"], ["ne-IN", "Nepali"],
  ["sa-IN", "Sanskrit"], ["sat-IN", "Santali"], ["sd-IN", "Sindhi"], ["ur-IN", "Urdu"],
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
  back: "m15 18-6-6 6-6",
  forward: "m9 18 6-6-6-6",
  skipBack: "M19 19 9 12l10-7v14ZM5 19V5",
  skipForward: "M5 5l10 7-10 7V5Zm14 0v14",
  replay: "M3 11a9 9 0 1 1 2.6 6.4M3 5v6h6",
  play: "m8 5 11 7-11 7V5Z",
  pause: "M9 5v14m6-14v14",
  stop: "M6 6h12v12H6z",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill={name === "skipBack" || name === "skipForward" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export default function Reader({ view = "read" }: { view?: "read" | "profile" | "thread" }) {
  const [custom, setCustom] = useState<ReadingDocument[]>([]);
  const [selectedId, setSelectedId] = useState(samples[0].id);
  const [cards, setCards] = useState<ReviewCard[]>([]);
  const [messagesByDoc, setMessagesByDoc] = useState<Record<string, ChatMessage[]>>({});
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [bookmarks, setBookmarks] = useState<Record<string, ReadingBookmark>>({});
  const [readingDays, setReadingDays] = useState<string[]>([]);
  const [readingSessions, setReadingSessions] = useState<ReadingSession[]>([]);
  const [languageMoments, setLanguageMoments] = useState<LanguageMoment[]>([]);
  const [readingGoals, setReadingGoals] = useState<Record<string, number>>({});
  const [reminder, setReminder] = useState<ReadingReminder | undefined>();
  const [browserTimeZone, setBrowserTimeZone] = useState("UTC");
  const [remindersAvailable, setRemindersAvailable] = useState(false);
  const [habitObstacle, setHabitObstacle] = useState("");
  const [feedbackCategory, setFeedbackCategory] = useState("stuck");
  const [feedbackStage, setFeedbackStage] = useState("daily");
  const [feedbackNote, setFeedbackNote] = useState("");
  const [feedbackContact, setFeedbackContact] = useState(false);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState("");
  const [interests, setInterests] = useState("");
  const [readingCue, setReadingCue] = useState<ReadingCue>({ routine: "", minutes: 5 });
  const [comfort, setComfort] = useState<ReaderComfort>(defaultComfort);
  const [paperProgress, setPaperProgress] = useState<Record<string, number>>({});
  const [paperPageDraft, setPaperPageDraft] = useState("");
  const [paperThoughtDraft, setPaperThoughtDraft] = useState("");
  const [help, setHelp] = useState<{ source: string; reply: string } | null>(null);
  const [helpBusy, setHelpBusy] = useState(false);
  const [readAlongPosition, setReadAlongPosition] = useState<{ page: number; paragraph: number } | null>(null);
  const [syncRevision, setSyncRevision] = useState(0);
  const [coachAdvice, setCoachAdvice] = useState<{ message: string; nextAction: string; goalMinutes: number } | null>(null);
  const [coachBusy, setCoachBusy] = useState(false);
  const [recallAttempts, setRecallAttempts] = useState<RecallAttempt[]>([]);
  const [recallOpen, setRecallOpen] = useState(false);
  const [resumedBookmarkAt, setResumedBookmarkAt] = useState<number | null>(null);
  const [recallAnswer, setRecallAnswer] = useState("");
  const [reflectionDraft, setReflectionDraft] = useState("");
  const [showStop, setShowStop] = useState(false);
  const [thought, setThought] = useState("");
  const [curiosity, setCuriosity] = useState("");
  const [questionAnswer, setQuestionAnswer] = useState("");
  const [practiceAnswer, setPracticeAnswer] = useState("");
  const [practiceBusy, setPracticeBusy] = useState(false);
  const [kindleLocation, setKindleLocation] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [recordingTarget, setRecordingTarget] = useState<"prompt" | "thought" | "curiosity" | "questionAnswer" | "recall" | "practice" | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [readingAudio, setReadingAudio] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioPaused, setAudioPaused] = useState(false);
  const [audioSpeed, setAudioSpeed] = useState(1);
  const [selectedText, setSelectedText] = useState("");
  const [translationTarget, setTranslationTarget] = useState("hi-IN");
  const [translationScript, setTranslationScript] = useState<TranslationScript>("native");
  const [translation, setTranslation] = useState("");
  const [translationNote, setTranslationNote] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<{ page: number; paragraph: number } | null>(null);
  const [translationBusy, setTranslationBusy] = useState(false);
  const [pageByDoc, setPageByDoc] = useState<Record<string, number>>({});
  const [showOriginal, setShowOriginal] = useState(false);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [epubImageUrls, setEpubImageUrls] = useState<Record<string, string>>({});
  const [epubImagesUnavailable, setEpubImagesUnavailable] = useState(false);
  const [originalStatus, setOriginalStatus] = useState<"loading" | "ready" | "missing">("loading");
  const [uiLanguage, setUiLanguage] = useState("en-IN");
  const [localizedCopy, setLocalizedCopy] = useState<Partial<Record<UiKey, string>>>({});
  const [cardTranslations, setCardTranslations] = useState<Record<string, { question: string; answer: string }>>({});
  const [translatedPages, setTranslatedPages] = useState<Record<string, PageTranslation>>({});
  const [pageScript, setPageScript] = useState<TranslationScript>("native");
  const [readTranslated, setReadTranslated] = useState(false);
  const [dailyMode, setDailyMode] = useState(false);
  const [activeDailyMinutes, setActiveDailyMinutes] = useState<number | null>(null);
  const [translatingPage, setTranslatingPage] = useState(false);
  const [ready, setReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"loading" | "saving" | "saved" | "error">("loading");
  const [account, setAccount] = useState<{ name: string; email: string } | null>(null);
  const [guestShelf, setGuestShelf] = useState<{ books: number; cards: number; savedPlaces: number; progress: number; conversations: number } | null>(null);
  const [mergeBusy, setMergeBusy] = useState(false);
  const [mergeError, setMergeError] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [panel, setPanel] = useState("discuss");
  const [showAdd, setShowAdd] = useState(false);
  const [addTab, setAddTab] = useState("paste");
  const [title, setTitle] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState("indic");
  const [importStatus, setImportStatus] = useState("");
  const [paperTargetId, setPaperTargetId] = useState<string | null>(null);
  const [paperPageNumber, setPaperPageNumber] = useState("");
  const [paperTotalPages, setPaperTotalPages] = useState("");
  const [returnBrief, setReturnBrief] = useState<{ recap: string; returnQuestion: string; nextStep: string } | null>(null);
  const [returnBusy, setReturnBusy] = useState(false);
  const [trailQuery, setTrailQuery] = useState("");
  const [trailResult, setTrailResult] = useState<{ answer: string; references: number[] } | null>(null);
  const [trailBusy, setTrailBusy] = useState(false);
  const [trailIndexProgress, setTrailIndexProgress] = useState<{ done: number; total: number } | null>(null);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [error, setError] = useState("");
  const [revealedCard, setRevealedCard] = useState<string | null>(null);

  const shelf = useRef<HTMLDialogElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const stopDialog = useRef<HTMLDialogElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const recordingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playingAudio = useRef<HTMLAudioElement | null>(null);
  const playingAudioUrl = useRef<string | null>(null);
  const audioProgress = useRef<{ documentId: string; startPage: number; startParagraph: number; page: number; paragraph: number; listenedMs: number } | null>(null);
  const audioStartGate = useRef<((start: boolean) => void) | null>(null);
  const continuousAudio = useRef(false);
  const audioToken = useRef(0);
  const lastAudioParagraph = useRef<{ page: number; paragraph: number } | null>(null);
  const thread = useRef<HTMLDivElement>(null);
  const pendingSource = useRef<{ page: number; paragraph: number } | null>(null);
  const openedThreadSource = useRef(false);
  const cloudReady = useRef(false);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const localSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveVersion = useRef(0);
  const openedAt = useRef(Date.now());
  const activeSession = useRef<{ documentId: string; startedAt: number; page: number; paragraph: number } | null>(null);
  const lastReadingPosition = useRef<Record<string, { page: number; paragraph: number }>>({});

  const library = useMemo(() => [...samples, ...custom], [custom]);
  const selected = library.find(item => item.id === selectedId) || library[0];
  const messages = messagesByDoc[selected?.id] || [];
  const selectedCards = cards.filter(card => card.documentId === selected?.id);
  const dueCards = selectedCards.filter(card => card.dueAt <= Date.now());
  const bookmark = bookmarks[selected.id];
  const sessionsForBook = readingSessions.filter(session => session.documentId === selected.id);
  const lastSession = sessionsForBook.at(-1);
  const recentSession = lastSession && lastSession.endedAt >= openedAt.current ? lastSession : null;
  const returningToBookmark = Boolean(bookmark && bookmark.savedAt < openedAt.current && resumedBookmarkAt !== bookmark.savedAt);
  const recallsForBook = recallAttempts.filter(attempt => attempt.documentId === selected.id);
  const latestRecall = bookmark && recallsForBook.filter(attempt => attempt.bookmarkSavedAt === bookmark.savedAt).slice(-1)[0];
  const comparisonSource = bookmark && (bookmark.sourceExcerpt || (selected.pages?.[bookmark.thoughtPage ?? bookmark.page ?? 0] || selected.text).split(/\n\s*\n/)[bookmark.thoughtParagraph ?? bookmark.paragraph]?.trim().slice(0, 320));
  const currentPage = Math.min(pageByDoc[selected.id] ?? bookmark?.page ?? 0, (selected.pageCount || selected.pages?.length || 1) - 1);
  const pageCount = selected.pageCount || selected.pages?.length || 1;
  const pageText = selected.pages ? selected.pages[currentPage] || "" : selected.text;
  const epubImagesByParagraph = new Map((selected.epubImages || []).filter(image => image.page === currentPage).map(image => [image.paragraph, image]));
  const pageLocation = selected.locations?.[currentPage];
  const originalFileId = selected.kind === "paper" ? `${selected.id}:page:${currentPage}` : selected.id;
  const translatedPageKey = `${selected.id}:${currentPage}:${uiLanguage}:${pageScript}`;
  const pageTranslation = readTranslated ? translatedPages[translatedPageKey] : undefined;
  const currentPassage = pageText.trim().length >= 80 ? pageText.slice(0, 16000) : pageText.trim() ? (selected.pages || [selected.text]).slice(Math.max(0, currentPage - 1), currentPage + 2).join("\n\n").slice(0, 16000) : "";
  const paragraphs = pageText.split(/\n\s*\n/);
  const today = new Date();
  const todayKey = localReadingDay(today);
  const streak = readingStreak(readingDays, today);
  const weeklyReport = weeklyReadingReport(readingDays, readingSessions, today);
  const reminderZone = reminder?.timeZone || browserTimeZone;
  const reminderSuggestion = suggestedReminderHour(readingSessions, reminderZone);
  const daysThisWeek = weeklyReport.days;
  const comeback = (daysSinceReading(readingDays, today) || 0) >= 3;
  const goalMinutes = readingGoals[selected.id] || 5;
  const dailyMinutes = activeDailyMinutes ?? (comeback ? 5 : readingCue.routine.trim() ? readingCue.minutes : goalMinutes);
  const dailyTarget = dailyReadingTarget(selected, bookmark?.page ?? currentPage, bookmark?.paragraph ?? 0, dailyMinutes);
  const suggestedBook = dailyPick(library, interests, completedIds, bookmarks, todayKey);
  const monthTrail = Array.from({ length: 28 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 27 + index);
    return { key: localReadingDay(date), label: date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) };
  });
  const t = (key: UiKey) => localizedCopy[key] || uiCopy[key];
  const languageName = new Intl.DisplayNames(["en"], { type: "language" }).of(uiLanguage.split("-")[0]) || "English";

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      let stored: StoredShelf = {};
      try { stored = JSON.parse(await loadLocalShelf() || "{}"); } catch { /* Start with samples. */ }
      try {
        const response = await fetch("/api/library", { cache: "no-store" });
        if (!response.ok) throw new Error("Library unavailable");
        const remote = await response.json() as { state?: StoredShelf | null; account?: { name: string; email: string } | null; allowLocalMigration?: boolean; remindersAvailable?: boolean; guestShelf?: { books: number; cards: number; savedPlaces: number; progress: number; conversations: number } | null };
        if (remote.account) setAccount(remote.account);
        setRemindersAvailable(Boolean(remote.remindersAvailable));
        if (remote.guestShelf) setGuestShelf(remote.guestShelf);
        if (remote.state && Array.isArray(remote.state.custom)) stored = localStorage.getItem(dirtyKey) === "1" ? reconcileShelf(remote.state, stored) : remote.state;
        else if (remote.account && !remote.allowLocalMigration) stored = {};
        cloudReady.current = true;
        setSyncStatus("saved");
      } catch { setSyncStatus("error"); }
      if (cancelled) return;
      if (Array.isArray(stored.custom)) setCustom(stored.custom);
      if (typeof stored.selectedId === "string") setSelectedId(stored.selectedId);
      if (Array.isArray(stored.cards)) setCards(stored.cards);
      if (stored.messagesByDoc && typeof stored.messagesByDoc === "object") setMessagesByDoc(stored.messagesByDoc);
      if (Array.isArray(stored.completedIds)) setCompletedIds(stored.completedIds);
      if (stored.bookmarks && typeof stored.bookmarks === "object") setBookmarks(stored.bookmarks);
      setReadingDays(verifiedReadingDays(Array.isArray(stored.readingDays) ? stored.readingDays : [], Array.isArray(stored.readingSessions) ? stored.readingSessions : [], stored.readingDayVersion));
      if (Array.isArray(stored.readingSessions)) setReadingSessions(stored.readingSessions.filter((session): session is ReadingSession => Boolean(session && typeof session.documentId === "string" && typeof session.startedAt === "number" && typeof session.endedAt === "number" && typeof session.startPage === "number" && typeof session.endPage === "number")));
      if (Array.isArray(stored.languageMoments)) setLanguageMoments(stored.languageMoments.filter((moment): moment is LanguageMoment => Boolean(moment && typeof moment.id === "string" && typeof moment.documentId === "string" && typeof moment.source === "string" && typeof moment.translation === "string")));
      if (stored.readingGoals && typeof stored.readingGoals === "object") setReadingGoals(stored.readingGoals);
      if (stored.reminder && typeof stored.reminder === "object") setReminder(stored.reminder);
      if (typeof stored.habitObstacle === "string") setHabitObstacle(stored.habitObstacle);
      if (typeof stored.interests === "string") setInterests(stored.interests);
      if (stored.readingCue && typeof stored.readingCue.routine === "string" && [5, 10, 15].includes(stored.readingCue.minutes)) setReadingCue(stored.readingCue);
      if (stored.comfort && typeof stored.comfort === "object") setComfort({ ...defaultComfort, ...stored.comfort });
      if (stored.paperProgress && typeof stored.paperProgress === "object") setPaperProgress(stored.paperProgress);
      if ([0.75, 1, 1.25, 1.5].includes(Number(stored.audioSpeed))) setAudioSpeed(Number(stored.audioSpeed));
      if (Array.isArray(stored.recallAttempts)) setRecallAttempts(stored.recallAttempts.filter((attempt): attempt is RecallAttempt => Boolean(attempt && typeof attempt.documentId === "string" && typeof attempt.bookmarkSavedAt === "number" && typeof attempt.answeredAt === "number" && typeof attempt.answer === "string")));
      if (stored.pageByDoc && typeof stored.pageByDoc === "object") setPageByDoc(stored.pageByDoc);
      const preferred = localStorage.getItem("panna:language") || stored.uiLanguage;
      if (preferred && productLanguages.some(item => item[0] === preferred)) setUiLanguage(preferred);
      setReady(true);
    }
    void hydrate();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { setBrowserTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"); }, []);

  useEffect(() => {
    if (!ready) return;
    const snapshot = { custom, selectedId, cards, messagesByDoc, completedIds, bookmarks, readingDays, readingDayVersion: 2, readingSessions, languageMoments, pageByDoc, readingGoals, reminder, habitObstacle, recallAttempts, uiLanguage, interests, readingCue, comfort, paperProgress, audioSpeed };
    const serialized = JSON.stringify(snapshot);
    localStorage.setItem(dirtyKey, "1");
    localStorage.setItem("panna:language", uiLanguage);
    localSaveQueue.current = localSaveQueue.current.catch(() => {}).then(() => saveLocalShelf(serialized)).catch(() => { setError("This browser could not save your reading. Try a smaller passage."); });
    if (!cloudReady.current) return;
    const version = ++saveVersion.current;
    setSyncStatus("saving");
    const timer = setTimeout(() => {
      if (version !== saveVersion.current) return;
      saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
        if (version !== saveVersion.current) return;
        const response = await fetch("/api/library", { method: "PUT", headers: { "Content-Type": "application/json" }, body: serialized });
        if (!response.ok) throw new Error("Library save failed");
        if (version === saveVersion.current) { localStorage.removeItem(dirtyKey); setSyncStatus("saved"); }
      }).catch(() => { setSyncStatus("error"); });
    }, 600);
    return () => clearTimeout(timer);
  }, [ready, custom, selectedId, cards, messagesByDoc, completedIds, bookmarks, readingDays, readingSessions, languageMoments, pageByDoc, readingGoals, reminder, habitObstacle, recallAttempts, uiLanguage, interests, readingCue, comfort, paperProgress, audioSpeed, syncRevision]);

  useEffect(() => {
    if (!ready) return;
    let reconnecting = false;
    const reconnect = async () => {
      if (reconnecting) return;
      reconnecting = true;
      ++saveVersion.current;
      try {
        const response = await fetch("/api/library", { cache: "no-store" });
        if (!response.ok) throw new Error("Library unavailable");
        const remote = await response.json() as { state?: StoredShelf | null };
        if (localStorage.getItem(dirtyKey) === "1" && remote.state) {
          await localSaveQueue.current;
          const local = JSON.parse(await loadLocalShelf() || "{}") as StoredShelf;
          const merged = reconcileShelf(remote.state, local);
          if (merged.custom) setCustom(merged.custom);
          if (merged.selectedId) setSelectedId(merged.selectedId);
          if (merged.cards) setCards(merged.cards);
          if (merged.messagesByDoc) setMessagesByDoc(merged.messagesByDoc);
          if (merged.completedIds) setCompletedIds(merged.completedIds);
          if (merged.bookmarks) setBookmarks(merged.bookmarks);
          if (merged.readingDays) setReadingDays(merged.readingDays);
          if (merged.readingSessions) setReadingSessions(merged.readingSessions);
          if (merged.languageMoments) setLanguageMoments(merged.languageMoments);
          if (merged.pageByDoc) setPageByDoc(merged.pageByDoc);
          if (merged.readingGoals) setReadingGoals(merged.readingGoals);
          if (merged.reminder) setReminder(merged.reminder);
          if (merged.habitObstacle) setHabitObstacle(merged.habitObstacle);
          if (merged.interests) setInterests(merged.interests);
          if (merged.readingCue) setReadingCue(merged.readingCue);
          if (merged.comfort) setComfort(merged.comfort);
          if (merged.paperProgress) setPaperProgress(merged.paperProgress);
          if (merged.audioSpeed) setAudioSpeed(merged.audioSpeed);
          if (merged.recallAttempts) setRecallAttempts(merged.recallAttempts);
        }
        cloudReady.current = true;
        setSyncRevision(version => version + 1);
      } catch { setSyncStatus("error"); }
      finally { reconnecting = false; }
    };
    window.addEventListener("online", reconnect);
    window.addEventListener("focus", reconnect);
    const retry = window.setInterval(() => { if (localStorage.getItem(dirtyKey) === "1" && navigator.onLine) void reconnect(); }, 30_000);
    return () => { window.removeEventListener("online", reconnect); window.removeEventListener("focus", reconnect); window.clearInterval(retry); };
  }, [ready]);

  useEffect(() => {
    if (!ready || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/reader-sw.js", { scope: "/" }).then(() => navigator.serviceWorker.ready).then(registration => {
      const assets = performance.getEntriesByType("resource").map(entry => entry.name).filter(url => url.startsWith(`${location.origin}/_next/static/`));
      registration.active?.postMessage({ type: "CACHE_READER", assets });
    }).catch(() => {});
  }, [ready]);

  useEffect(() => {
    if (uiLanguage === "en-IN") { setLocalizedCopy({}); return; }
    setLocalizedCopy({});
    const cacheKey = `panna:ui:${uiLanguage}:v${uiCopyVersion}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) { setLocalizedCopy(JSON.parse(cached)); return; }
    } catch { /* Fetch a fresh translation. */ }
    let cancelled = false;
    fetch("/api/localize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: uiLanguage }) })
      .then(async response => { if (!response.ok) throw new Error(); return response.json() as Promise<{ copy: Partial<Record<UiKey, string>> }>; })
      .then(result => { if (!cancelled) { setLocalizedCopy(result.copy); try { localStorage.setItem(cacheKey, JSON.stringify(result.copy)); } catch { /* Keep it for this session. */ } } })
      .catch(() => { if (!cancelled) setLocalizedCopy({}); });
    return () => { cancelled = true; };
  }, [uiLanguage]);

  useEffect(() => { setTranslationTarget(uiLanguage); }, [uiLanguage]);
  useEffect(() => { setReadTranslated(false); setTrailResult(null); setReturnBrief(null); }, [uiLanguage]);
  useEffect(() => { setReflectionDraft(latestRecall?.reflection || ""); }, [selected.id, bookmark?.savedAt, latestRecall?.answeredAt, latestRecall?.reflection]);

  useEffect(() => {
    if (!ready || showOriginal) return;
    const capturePosition = () => {
      const copy = document.getElementById("reading-copy");
      if (!copy) return;
      const bounds = copy.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
      const elements = [...copy.querySelectorAll<HTMLElement>("[data-reading-paragraph]")];
      const readingLine = Math.max(bounds.top + 1, Math.min(window.innerHeight * 0.45, bounds.bottom - 1));
      const paragraph = elements.findIndex(element => element.getBoundingClientRect().bottom > readingLine);
      lastReadingPosition.current[selected.id] = { page: currentPage, paragraph: paragraph < 0 ? Math.max(0, elements.length - 1) : paragraph };
    };
    window.addEventListener("scroll", capturePosition, { passive: true });
    capturePosition();
    return () => window.removeEventListener("scroll", capturePosition);
  }, [ready, selected.id, currentPage, readTranslated, showOriginal]);

  useEffect(() => {
    const toTranslate = cards.filter(card => card.documentId === selected.id && card.languageCode !== uiLanguage && !cardTranslations[`${uiLanguage}:${card.id}`]);
    if (!toTranslate.length) return;
    let cancelled = false;
    async function translateCards() {
      for (let index = 0; index < toTranslate.length; index += 10) {
        try {
          const response = await fetch("/api/card-language", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: uiLanguage, cards: toTranslate.slice(index, index + 10).map(card => ({ id: card.id, question: card.question, answer: card.answer })) }) });
          if (!response.ok) break;
          const result = await response.json() as { cards?: Array<{ id: string; question: string; answer: string }> };
          if (cancelled) return;
          setCardTranslations(previous => ({ ...previous, ...Object.fromEntries((result.cards || []).map(card => [`${uiLanguage}:${card.id}`, { question: card.question, answer: card.answer }])) }));
        } catch { break; }
      }
    }
    void translateCards();
    return () => { cancelled = true; };
  }, [cards, selected.id, uiLanguage]);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    if (selected.originalType) {
      setOriginalUrl(null);
      setOriginalStatus("loading");
      setShowOriginal(true);
      (async () => {
        try {
          const response = await fetch(`/api/original?id=${encodeURIComponent(originalFileId)}`, { cache: "no-store" });
          if (response.ok) return await response.blob();
        } catch { /* An older local original may still be available. */ }
        const local = await loadOriginal(originalFileId);
        if (local) void uploadOriginal(originalFileId, new File([local], `${originalFileId}.${local.type === "application/pdf" ? "pdf" : local.type === "image/png" ? "png" : "jpg"}`, { type: local.type })).catch(() => {});
        return local;
      })().then(blob => {
        if (!cancelled && blob) { url = URL.createObjectURL(blob); setOriginalUrl(url); setOriginalStatus("ready"); }
        else if (!cancelled) { setOriginalUrl(null); setOriginalStatus("missing"); setShowOriginal(false); }
      }).catch(() => { if (!cancelled) { setOriginalUrl(null); setOriginalStatus("missing"); setShowOriginal(false); } });
    }
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [originalFileId, selected.originalType]);

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    const images = selected.epubImages?.filter(image => image.page === currentPage) || [];
    setEpubImageUrls({});
    setEpubImagesUnavailable(false);
    if (images.length) void (async () => {
      let original = await loadOriginal(selected.id).catch(() => undefined);
      if (!original) {
        const response = await fetch(`/api/original?id=${encodeURIComponent(selected.id)}`, { cache: "no-store" });
        if (!response.ok) { if (!cancelled) setEpubImagesUnavailable(true); return; }
        original = await response.blob();
        void saveOriginal(selected.id, new File([original], `${selected.id}.epub`, { type: "application/epub+zip" })).catch(() => {});
      }
      const JSZip = (await import("jszip")).default;
      const zip = await JSZip.loadAsync(original);
      const loaded: Record<string, string> = {};
      for (const image of images) {
        if (loaded[image.path] || !/\.(?:png|jpe?g|webp|gif)$/i.test(image.path)) continue;
        const entry = zip.file(image.path);
        if (!entry || ((entry as typeof entry & { _data?: { uncompressedSize?: number } })._data?.uncompressedSize || 0) > 5_000_000) continue;
        const bytes = await entry.async("uint8array");
        if (bytes.byteLength > 5_000_000) continue;
        const type = /\.png$/i.test(image.path) ? "image/png" : /\.webp$/i.test(image.path) ? "image/webp" : /\.gif$/i.test(image.path) ? "image/gif" : "image/jpeg";
        const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }));
        urls.push(url);
        loaded[image.path] = url;
      }
      if (!cancelled) { setEpubImageUrls(loaded); setEpubImagesUnavailable(images.some(image => !loaded[image.path])); }
    })().catch(() => { if (!cancelled) setEpubImagesUnavailable(true); });
    return () => { cancelled = true; for (const url of urls) URL.revokeObjectURL(url); };
  }, [selected.id, selected.epubImages, currentPage]);

  async function uploadOriginal(id: string, original: File) {
    const form = new FormData(); form.set("id", id); form.set("file", original);
    const response = await fetch("/api/original", { method: "POST", body: form });
    if (!response.ok) throw new Error("The original file could not sync to Neon.");
  }

  async function storeOriginal(id: string, original: File) {
    let cached = false;
    try { await saveOriginal(id, original); cached = true; } catch { /* Cloud copy remains primary. */ }
    try { await uploadOriginal(id, original); }
    catch (error) { if (!cached) throw error; setSyncStatus("error"); }
  }

  async function signOut() {
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message || t("authFailed"));
      await localSaveQueue.current;
      await clearLocalShelf();
      localStorage.removeItem(dirtyKey);
      window.location.assign("/read");
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("authFailed")); shelf.current?.close(); }
  }

  async function mergeGuestShelf() {
    setMergeBusy(true); setMergeError("");
    try {
      const response = await fetch("/api/library/merge", { method: "POST" });
      const result = await response.json() as { code?: string };
      if (!response.ok) {
        const messages: Record<string, UiKey> = { books_limit: "mergeBooksLimit", cards_limit: "mergeCardsLimit", size_limit: "mergeSizeLimit", files_conflict: "mergeFilesConflict", empty_guest: "mergeNothing", no_guest: "mergeNothing", linked_guest: "mergeFailed" };
        throw new Error(t(messages[result.code || ""] || "mergeFailed"));
      }
      await localSaveQueue.current;
      await clearLocalShelf();
      localStorage.removeItem(dirtyKey);
      window.location.reload();
    } catch (cause) { setMergeError(cause instanceof Error ? cause.message : t("mergeFailed")); setMergeBusy(false); }
  }

  async function removeDocument(id: string) {
    const document = custom.find(item => item.id === id);
    if (!document) return;
    setRemoveBusy(true); setError("");
    try {
      saveVersion.current += 1;
      await saveQueue.current.catch(() => {});
      const response = await fetch(`/api/original?documentId=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(t("removeFailed"));
      if (document.originalType || document.epubImages?.length) {
        const ids = document.kind === "paper" ? Array.from({ length: document.pageCount || document.pages?.length || 1 }, (_, page) => `${id}:page:${page}`) : [id];
        await Promise.all(ids.map(fileId => deleteOriginal(fileId).catch(() => {})));
      }
      setCustom(previous => previous.filter(item => item.id !== id));
      setCards(previous => previous.filter(card => card.documentId !== id));
      setMessagesByDoc(previous => { const next = { ...previous }; delete next[id]; return next; });
      setBookmarks(previous => { const next = { ...previous }; delete next[id]; return next; });
      setRecallAttempts(previous => previous.filter(attempt => attempt.documentId !== id));
      setReadingSessions(previous => previous.filter(session => session.documentId !== id));
      setLanguageMoments(previous => previous.filter(moment => moment.documentId !== id));
      setPageByDoc(previous => { const next = { ...previous }; delete next[id]; return next; });
      setPaperProgress(previous => { const next = { ...previous }; delete next[id]; return next; });
      setReadingGoals(previous => { const next = { ...previous }; delete next[id]; return next; });
      setCompletedIds(previous => previous.filter(item => item !== id));
      if (selectedId === id) setSelectedId(samples[0].id);
      setRemovingId(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("removeFailed")); setSyncStatus("error"); shelf.current?.close(); }
    finally { setRemoveBusy(false); }
  }

  useEffect(() => {
    if (showAdd) dialog.current?.showModal();
    else dialog.current?.close();
  }, [showAdd]);

  useEffect(() => {
    if (ready && view === "read" && new URLSearchParams(window.location.search).get("add") === "upload") {
      setAddTab("upload");
      setShowAdd(true);
      window.history.replaceState(null, "", "/read");
    }
  }, [ready, view]);

  useEffect(() => {
    if (showStop) stopDialog.current?.showModal();
    else stopDialog.current?.close();
  }, [showStop]);

  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [messages.length, selected.id, panel, busy]);

  useEffect(() => {
    const target = pendingSource.current;
    if (!target || currentPage !== target.page || showOriginal) return;
    pendingSource.current = null;
    requestAnimationFrame(() => document.getElementById(`reading-paragraph-${target.paragraph}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }, [currentPage, showOriginal, selected.id]);

  useEffect(() => {
    if (!ready || view !== "read" || openedThreadSource.current) return;
    openedThreadSource.current = true;
    const params = new URLSearchParams(window.location.search);
    const book = library.find(item => item.id === params.get("book"));
    if (!book) return;
    const page = Math.max(0, Math.min(Number(params.get("page")) || 0, (book.pages?.length || 1) - 1));
    const paragraph = Math.max(0, Number(params.get("paragraph")) || 0);
    setSelectedId(book.id);
    setShowOriginal(false);
    setPageByDoc(previous => ({ ...previous, [book.id]: page }));
    if (params.has("paperPage")) { setPaperPageDraft(params.get("paperPage") || ""); requestAnimationFrame(() => document.getElementById("paper-tracker")?.scrollIntoView({ behavior: "smooth", block: "center" })); }
    else {
      pendingSource.current = { page, paragraph };
      if (book.id === selected.id && currentPage === page && !showOriginal) {
        requestAnimationFrame(() => {
          pendingSource.current = null;
          document.getElementById(`reading-paragraph-${paragraph}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      }
    }
    if (params.get("recall") === "1") setRecallOpen(true);
    window.history.replaceState(null, "", "/read");
  }, [ready, view, library, selected.id, currentPage, showOriginal]);

  useEffect(() => () => {
    audioToken.current++;
    audioStartGate.current?.(false);
    audioStartGate.current = null;
    if (recordingTimer.current) clearTimeout(recordingTimer.current);
    if (recorder.current?.state === "recording") { recorder.current.onstop = null; recorder.current.stop(); }
    recorder.current?.stream.getTracks().forEach(track => track.stop());
    playingAudio.current?.pause();
    if (playingAudioUrl.current) URL.revokeObjectURL(playingAudioUrl.current);
  }, []);

  function selectReading(id: string) {
    stopAudio();
    activeSession.current = null;
    setDailyMode(false);
    setActiveDailyMinutes(null);
    setThought(""); setCuriosity(""); setQuestionAnswer("");
    setPracticeAnswer("");
    setSelectedId(id);
    setPrompt("");
    setSelectedText("");
    setTranslation("");
    setReadTranslated(false);
    setShowOriginal(Boolean(library.find(item => item.id === id)?.originalType));
    setError("");
    setSavedNotice("");
    setReturnBrief(null);
    setRecallOpen(false); setRecallAnswer("");
    setTrailResult(null); setTrailQuery("");
    setPanel("discuss");
    setHelp(null);
    setPaperPageDraft("");
    window.scrollTo(0, 0);
  }

  function continueReading() {
    if (bookmark) setResumedBookmarkAt(bookmark.savedAt);
    if (activeSession.current?.documentId !== selected.id) activeSession.current = { documentId: selected.id, startedAt: Date.now(), page: bookmark?.page ?? currentPage, paragraph: bookmark?.paragraph ?? 0 };
    if (selected.kind === "paper" && !selected.text.trim()) {
      requestAnimationFrame(() => document.getElementById("paper-tracker")?.scrollIntoView({ behavior: "smooth", block: "center" }));
    } else if (!showOriginal) {
      openSource(bookmark?.page ?? currentPage, bookmark?.paragraph ?? 0);
    } else {
      if (bookmark?.page !== undefined) setPageByDoc(previous => ({ ...previous, [selected.id]: bookmark.page! }));
      requestAnimationFrame(() => document.getElementById("reading-source")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  function startDailyReading(minutes = dailyMinutes) {
    setActiveDailyMinutes(minutes);
    setDailyMode(true);
    continueReading();
  }

  async function sendPilotFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (feedbackBusy || feedbackNote.trim().length < 5) return;
    setFeedbackBusy(true); setFeedbackStatus("");
    try {
      const response = await fetch("/api/pilot-feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category: feedbackCategory, stage: feedbackStage, note: feedbackNote.trim(), contactAllowed: feedbackContact }) });
      const result = await response.json() as { saved?: boolean; error?: string };
      if (!response.ok || !result.saved) throw new Error(result.error || t("pilotFeedbackError"));
      setFeedbackNote(""); setFeedbackContact(false); setFeedbackStatus(t("pilotFeedbackSaved"));
    } catch (cause) { setFeedbackStatus(cause instanceof Error ? cause.message : t("pilotFeedbackError")); }
    finally { setFeedbackBusy(false); }
  }

  async function askHabitCoach() {
    if (!habitObstacle || coachBusy) return;
    setCoachBusy(true);
    setCoachAdvice(null);
    setError("");
    try {
      const response = await fetch("/api/habit-coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ obstacle: habitObstacle, goalMinutes, daysThisWeek: weeklyReport.days, previousDays: weeklyReport.previousDays, bookTitle: selected.title, language: uiLanguage }) });
      const result = await response.json() as { message?: string; nextAction?: string; goalMinutes?: number; error?: string };
      if (!response.ok || !result.message || !result.nextAction || !result.goalMinutes) throw new Error(result.error || t("coachUnavailable"));
      setCoachAdvice({ message: result.message, nextAction: result.nextAction, goalMinutes: result.goalMinutes });
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("coachUnavailable")); }
    finally { setCoachBusy(false); }
  }

  function openSource(page: number | undefined, paragraph: number | undefined) {
    const targetPage = Math.max(0, Math.min(page ?? 0, pageCount - 1));
    pendingSource.current = { page: targetPage, paragraph: Math.max(0, paragraph ?? 0) };
    setReadTranslated(false);
    setShowOriginal(false);
    setPageByDoc(previous => ({ ...previous, [selected.id]: targetPage }));
    requestAnimationFrame(() => {
      const target = pendingSource.current;
      if (target && currentPage === target.page && !showOriginal) {
        pendingSource.current = null;
        document.getElementById(`reading-paragraph-${target.paragraph}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }

  function saveRecall(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answer = recallAnswer.trim().slice(0, 500);
    if (!bookmark || !answer) return;
    setRecallAttempts(previous => [...previous.filter(attempt => attempt.documentId !== selected.id || attempt.bookmarkSavedAt !== bookmark.savedAt), { documentId: selected.id, bookmarkSavedAt: bookmark.savedAt, answeredAt: Date.now(), answer, savedThought: bookmark.thought, sourcePage: bookmark.thoughtPage ?? bookmark.page, sourceParagraph: bookmark.thoughtParagraph ?? bookmark.paragraph, sourceExcerpt: bookmark.sourceExcerpt, sourceLocation: bookmark.externalLocation }].slice(-120));
    setRecallOpen(false);
    setRecallAnswer("");
  }

  function saveReflection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reflection = reflectionDraft.trim().slice(0, 500);
    if (!latestRecall || !reflection || reflection === latestRecall.reflection) return;
    setRecallAttempts(previous => previous.map(attempt => attempt.documentId === latestRecall.documentId && attempt.bookmarkSavedAt === latestRecall.bookmarkSavedAt && attempt.answeredAt === latestRecall.answeredAt ? { ...attempt, reflection, reflectedAt: Date.now() } : attempt));
    setReflectionDraft(reflection);
  }

  async function prepareReturn() {
    if (returnBusy) return;
    const savedPage = Math.max(0, Math.min(bookmark?.page ?? currentPage, (selected.pages?.length || 1) - 1));
    const source = selected.pages?.[savedPage] || selected.text;
    const excerpt = source.trim().length >= 20 ? source.slice(0, 6000) : selected.text.slice(0, 6000);
    if (excerpt.trim().length < 20) { setError("There is not enough saved text to prepare a return brief."); return; }
    setReturnBusy(true); setError(""); setReturnBrief(null);
    try {
      const response = await fetch("/api/reentry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: selected.title, excerpt, thought: bookmark?.thought || "", language: uiLanguage }) });
      const result = await response.json() as { recap?: string; returnQuestion?: string; nextStep?: string; error?: string };
      if (!response.ok || !result.recap || !result.returnQuestion || !result.nextStep) throw new Error(result.error || "Could not prepare a return brief.");
      setReturnBrief({ recap: result.recap, returnQuestion: result.returnQuestion, nextStep: result.nextStep });
    } catch (error) { setError(error instanceof Error ? error.message : "Could not prepare a return brief."); }
    finally { setReturnBusy(false); }
  }

  function openAdd(tab: "paste" | "upload" | "kindle" | "paper", targetId: string | null = null) {
    setAddTab(tab); setPaperTargetId(targetId); setFile(null); setError(""); setImportStatus(""); setShowAdd(true);
  }

  function changePage(page: number) {
    setPageByDoc(previous => ({ ...previous, [selected.id]: Math.max(0, Math.min(page, pageCount - 1)) }));
    setSelectedText(""); setTranslation("");
    setReadTranslated(false);
    setReturnBrief(null);
  }

  async function traceIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trailBusy || !trailQuery.trim()) return;
    const allPages = allReachedExcerpts(selected.pages || [selected.text], currentPage);
    if (!allPages.length) { setError("There is no readable text to search yet."); return; }
    setTrailBusy(true); setTrailResult(null); setError("");
    try {
      const vectors = await semanticEmbeddings("passage", allPages.map(item => item.text), (done, total) => setTrailIndexProgress({ done, total }));
      const [queryVector] = await semanticEmbeddings("query", [trailQuery.trim()]);
      const sourcePages = bestExcerpts(queryVector, allPages, vectors);
      const response = await fetch("/api/trail", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: trailQuery.trim(), pages: sourcePages, language: uiLanguage, ranked: true }) });
      const result = await response.json() as { answer?: string; references?: number[]; error?: string };
      if (!response.ok || !result.answer) throw new Error(result.error || "Could not trace that idea.");
      setTrailResult({ answer: result.answer, references: result.references || [] });
    } catch (error) { setError(error instanceof Error ? error.message : "Could not trace that idea."); }
    finally { setTrailBusy(false); setTrailIndexProgress(null); }
  }

  function currentParagraph() {
    if (showOriginal) return 0;
    const copy = document.getElementById("reading-copy");
    const elements = [...(copy?.querySelectorAll<HTMLElement>("[data-reading-paragraph]") || [])];
    const bounds = copy?.getBoundingClientRect();
    if (!bounds || bounds.bottom <= 0 || bounds.top >= window.innerHeight) return lastReadingPosition.current[selected.id]?.page === currentPage ? lastReadingPosition.current[selected.id].paragraph : bookmark?.paragraph ?? 0;
    const readingLine = window.innerHeight * 0.45;
    const visible = elements.findIndex(element => element.getBoundingClientRect().bottom > readingLine);
    return visible < 0 ? Math.max(0, elements.length - 1) : visible;
  }

  async function recordVoice(target: "prompt" | "thought" | "curiosity" | "questionAnswer" | "recall" | "practice") {
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is unavailable in this browser. You can type instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm", "audio/mp4", "audio/ogg"].find(type => MediaRecorder.isTypeSupported(type));
      const active = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: BlobPart[] = [];
      active.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      active.onstop = async () => {
        if (recordingTimer.current) clearTimeout(recordingTimer.current);
        stream.getTracks().forEach(track => track.stop());
        setRecordingTarget(null);
        if (!chunks.length) return;
        setVoiceBusy(true);
        try {
          const type = active.mimeType.split(";")[0] || "audio/webm";
          const form = new FormData();
          form.set("audio", new File(chunks, `voice.${type === "audio/mp4" ? "m4a" : type.split("/")[1]}`, { type }));
          if (target !== "prompt") form.set("title", selected.title);
          const response = await fetch(target === "prompt" ? "/api/transcribe" : "/api/dictate", { method: "POST", body: form });
          const result = await response.json() as { transcript?: string; text?: string; error?: string };
          const words = target === "prompt" ? result.transcript : result.text;
          if (!response.ok || !words) throw new Error(result.error || "Could not understand the recording.");
          if (target === "thought") setThought(words.slice(0, 500));
          else if (target === "curiosity") setCuriosity(words.slice(0, 240));
          else if (target === "questionAnswer") setQuestionAnswer(words.slice(0, 500));
          else if (target === "recall") setRecallAnswer(words.slice(0, 500));
          else if (target === "practice") setPracticeAnswer(words.slice(0, 800));
          else setPrompt(words.slice(0, 1000));
        } catch (error) { setError(error instanceof Error ? error.message : "Could not understand the recording."); }
        finally { setVoiceBusy(false); }
      };
      recorder.current = active;
      active.start();
      setRecordingTarget(target);
      setError("");
      recordingTimer.current = setTimeout(() => { if (active.state === "recording") active.stop(); }, 25000);
    } catch { setError("Microphone access was unavailable. You can type instead."); }
  }

  function stopAudio(reason?: "switch") {
    const progress = audioProgress.current;
    if (progress) {
      const partialMs = playingAudio.current && Number.isFinite(playingAudio.current.currentTime) ? playingAudio.current.currentTime * 1000 / Math.max(0.75, playingAudio.current.playbackRate) : 0;
      const listenedMs = progress.listenedMs + partialMs;
      const reached = partialMs > 0 && readAlongPosition ? readAlongPosition : { page: progress.page, paragraph: progress.paragraph };
      const endedAt = Date.now();
      if (listenedMs > 0) {
        const session: ReadingSession = { documentId: progress.documentId, dayKey: localReadingDay(new Date(endedAt)), startedAt: endedAt - listenedMs, endedAt, startPage: progress.startPage, startParagraph: progress.startParagraph, endPage: reached.page, endParagraph: reached.paragraph };
        setReadingSessions(previous => [...previous, session].slice(-240));
        if (qualifiesReadingDay(session)) setReadingDays(previous => [...new Set([...previous, session.dayKey!])].sort().slice(-365));
        setBookmarks(previous => ({ ...previous, [progress.documentId]: advanceAudioBookmark(previous[progress.documentId], reached.page, reached.paragraph, endedAt) }));
        setPageByDoc(previous => ({ ...previous, [progress.documentId]: reached.page }));
        if (reason !== "switch") setSavedNotice(t("audioStoppedSaved"));
      }
      audioProgress.current = null;
    }
    audioToken.current++;
    continuousAudio.current = false;
    audioStartGate.current?.(false);
    audioStartGate.current = null;
    playingAudio.current?.pause();
    playingAudio.current = null;
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = "none";
      navigator.mediaSession.metadata = null;
      for (const action of ["play", "pause", "stop", "nexttrack", "previoustrack"] as MediaSessionAction[]) {
        try { navigator.mediaSession.setActionHandler(action, null); } catch { /* The browser may not support every action. */ }
      }
    }
    if (playingAudioUrl.current) URL.revokeObjectURL(playingAudioUrl.current);
    playingAudioUrl.current = null;
    setSpeakingIndex(null);
    setReadingAudio(false);
    setAudioReady(false);
    setAudioPlaying(false);
    setAudioPaused(false);
    setReadAlongPosition(null);
    lastAudioParagraph.current = null;
  }

  function playPreparedAudio() {
    const start = audioStartGate.current;
    audioStartGate.current = null;
    if (start) { continuousAudio.current = Boolean(audioProgress.current); setAudioReady(false); start(true); }
  }

  function pauseOrResumeAudio() {
    const player = playingAudio.current;
    if (!player || audioReady) return;
    if (player.paused) { void player.play().then(() => { setAudioPaused(false); setAudioPlaying(true); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing"; }).catch(() => setError(t("audioUnavailable"))); }
    else { player.pause(); setAudioPaused(true); setAudioPlaying(false); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused"; }
  }

  function jumpAudio(offset: number) {
    const current = lastAudioParagraph.current || { page: audioProgress.current?.page ?? currentPage, paragraph: audioProgress.current?.paragraph ?? 0 };
    const { page, paragraph } = adjacentReadableParagraph(selected, current.page, current.paragraph, offset);
    void listenDaily(dailyReadingTarget(selected, page, paragraph, dailyMinutes), true);
  }

  async function waitForAudioStart(token: number) {
    setAudioReady(true);
    const started = await new Promise<boolean>((resolve, reject) => {
      audioStartGate.current = start => {
        if (!start || token !== audioToken.current || !playingAudio.current) { resolve(false); return; }
        playingAudio.current.play().then(() => resolve(true), reject);
      };
    });
    if (token !== audioToken.current) return false;
    setAudioReady(false);
    setAudioPlaying(started);
    return started;
  }

  async function speakReply(content: string, index: number) {
    stopAudio("switch");
    const token = audioToken.current;
    setSpeakingIndex(index);
    try {
      const response = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: content.slice(0, 2500) }) });
      if (!response.ok) throw new Error("Could not play this reply.");
      const url = URL.createObjectURL(await response.blob());
      if (token !== audioToken.current) { URL.revokeObjectURL(url); return; }
      playingAudioUrl.current = url;
      const player = new Audio(url);
      player.playbackRate = audioSpeed;
      playingAudio.current = player;
      player.onplay = () => setAudioPaused(false);
      player.onended = () => { if (token === audioToken.current) stopAudio(); };
      player.onerror = () => { if (token === audioToken.current) stopAudio(); };
      try { await player.play(); setAudioPlaying(true); }
      catch { if (!await waitForAudioStart(token)) return; }
    } catch { if (token === audioToken.current) { stopAudio(); setError("Could not play this reply right now."); } }
  }

  async function listenDaily(targetOverride?: ReturnType<typeof dailyReadingTarget>, continuePlaying = true) {
    if (readingAudio && !targetOverride) { stopAudio(); return; }
    const target = targetOverride || dailyTarget;
    const sourcePages = selected.pages?.length ? selected.pages : [selected.text];
    const chunks: Array<{ text: string; page: number; paragraph: number }> = [];
    for (let page = target.startPage; page <= target.endPage; page++) {
      const parts = (sourcePages[page] || "").split(/\n\s*\n/);
      for (let paragraph = page === target.startPage ? target.startParagraph : 0; paragraph <= (page === target.endPage ? target.endParagraph : parts.length - 1); paragraph++) {
        if (/^\[\[panna-image-\d+\]\]$/.test((parts[paragraph] || "").trim())) continue;
        chunks.push(...audioChunks(parts[paragraph] || "").map(text => ({ text, page, paragraph })));
      }
    }
    if (!chunks.length) { setError(t("audioUnavailable")); return; }
    stopAudio("switch");
    continuousAudio.current = continuePlaying;
    const token = audioToken.current;
    const documentId = selected.id;
    audioProgress.current = { documentId, startPage: target.startPage, startParagraph: target.startParagraph, page: target.startPage, paragraph: target.startParagraph, listenedMs: 0 };
    setReadingAudio(true);
    if ("mediaSession" in navigator && "MediaMetadata" in window) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: selected.title, artist: selected.author || "Panna", album: "Panna read-along" });
      navigator.mediaSession.playbackState = "paused";
      const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
        ["play", () => { if (audioStartGate.current) playPreparedAudio(); else if (playingAudio.current?.paused) void playingAudio.current.play().then(() => { setAudioPaused(false); setAudioPlaying(true); navigator.mediaSession.playbackState = "playing"; }).catch(() => setError(t("audioUnavailable"))); }],
        ["pause", () => { if (playingAudio.current && !playingAudio.current.paused) { playingAudio.current.pause(); setAudioPaused(true); setAudioPlaying(false); navigator.mediaSession.playbackState = "paused"; } }],
        ["stop", () => stopAudio()],
        ["nexttrack", () => jumpAudio(1)],
        ["previoustrack", () => jumpAudio(-1)],
      ];
      for (const [action, handler] of actions) {
        try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* The browser may not support every action. */ }
      }
    }
    setShowOriginal(false);
    setSavedNotice("");
    setError("");
    let listenedMs = 0;
    try {
      const loadChunk = async (index: number): Promise<{ url?: string; error?: unknown }> => {
        try {
          const response = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: chunks[index].text }) });
          if (!response.ok) throw new Error("Could not read this passage aloud.");
          return { url: URL.createObjectURL(await response.blob()) };
        } catch (error) { return { error }; }
      };
      let prepared = loadChunk(0);
      for (let index = 0; index < chunks.length; index++) {
        const chunk = chunks[index];
        const next = await prepared;
        if (next.error || !next.url) throw next.error || new Error("Could not read this passage aloud.");
        const url = next.url;
        if (token !== audioToken.current) { URL.revokeObjectURL(url); return; }
        playingAudioUrl.current = url;
        const player = new Audio(url);
        player.playbackRate = audioSpeed;
        playingAudio.current = player;
        const playback = new Promise<void>((resolve, reject) => {
          player.onplay = () => { setAudioPaused(false); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing"; };
          player.onended = () => {
            const duration = player.currentTime * 1000 / Math.max(0.75, player.playbackRate);
            listenedMs += duration;
            if (audioProgress.current?.documentId === documentId) audioProgress.current = { ...audioProgress.current, page: chunk.page, paragraph: chunk.paragraph, listenedMs };
            resolve();
          };
          player.onpause = () => { if (token !== audioToken.current) resolve(); else if (!player.ended) { setAudioPaused(true); setAudioPlaying(false); } };
          player.onerror = () => reject(new Error("Audio playback failed."));
        });
        void playback.catch(() => {});
        if (continuousAudio.current) {
          try { await player.play(); setAudioPlaying(true); }
          catch { continuousAudio.current = false; if (!await waitForAudioStart(token)) return; }
        } else if (!await waitForAudioStart(token)) return;
        if (index + 1 < chunks.length) prepared = loadChunk(index + 1);
        lastAudioParagraph.current = { page: chunk.page, paragraph: chunk.paragraph };
        setReadAlongPosition({ page: chunk.page, paragraph: chunk.paragraph });
        setPageByDoc(previous => ({ ...previous, [documentId]: chunk.page }));
        try { await playback; }
        catch (error) {
          if (index + 1 < chunks.length) void prepared.then(next => { if (next.url) URL.revokeObjectURL(next.url); });
          throw error;
        }
        if (token !== audioToken.current) {
          if (index + 1 < chunks.length) void prepared.then(next => { if (next.url) URL.revokeObjectURL(next.url); });
          return;
        }
        URL.revokeObjectURL(url);
        playingAudioUrl.current = null;
        playingAudio.current = null;
        setAudioPlaying(false);
      }
      if (token !== audioToken.current) return;
      const endedAt = Date.now();
      const session: ReadingSession = { documentId, dayKey: localReadingDay(new Date(endedAt)), startedAt: endedAt - listenedMs, endedAt, startPage: target.startPage, startParagraph: target.startParagraph, endPage: target.endPage, endParagraph: target.endParagraph };
      setReadingSessions(previous => [...previous, session].slice(-240));
      setBookmarks(previous => ({ ...previous, [documentId]: advanceAudioBookmark(previous[documentId], target.endPage, target.endParagraph, endedAt) }));
      setPageByDoc(previous => ({ ...previous, [documentId]: target.endPage }));
      if (qualifiesReadingDay(session)) setReadingDays(previous => [...new Set([...previous, localReadingDay(new Date(endedAt))])].sort().slice(-365));
      activeSession.current = null;
      setDailyMode(false);
      setActiveDailyMinutes(null);
      setSavedNotice(t("audioSaved"));
      audioProgress.current = null;
      stopAudio();
    } catch { if (token === audioToken.current) { stopAudio(); setError(t("audioUnavailable")); } }
  }

  useEffect(() => {
    if (!readAlongPosition || currentPage !== readAlongPosition.page) return;
    requestAnimationFrame(() => document.getElementById(`reading-paragraph-${readAlongPosition.paragraph}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }, [readAlongPosition, currentPage]);

  function captureSelection() {
    const chosen = window.getSelection()?.toString().trim() || "";
    if (chosen) {
      const parent = window.getSelection()?.anchorNode?.parentElement?.closest<HTMLElement>("[data-reading-paragraph]");
      setSelectedLocation({ page: currentPage, paragraph: parent ? Number(parent.id.replace("reading-paragraph-", "")) || 0 : currentParagraph() });
      setSelectedText(chosen.slice(0, 1000)); setTranslation(""); setTranslationNote("");
    }
  }

  function saveLanguageMoment() {
    if (!selectedText || !translation) return;
    const position = selectedLocation || { page: currentPage, paragraph: currentParagraph() };
    setLanguageMoments(previous => [...previous, { id: crypto.randomUUID(), documentId: selected.id, page: position.page, paragraph: position.paragraph, source: selectedText.slice(0, 1000), translation: translation.slice(0, 2000), note: translationNote.trim().slice(0, 500), createdAt: Date.now() }].slice(-240));
    setTranslationNote("");
    setSavedNotice(t("languageMomentSaved"));
  }

  async function explainInline(source: string) {
    if (helpBusy || currentPassage.trim().length < 80) { setError("There is not enough text on this page to explain it."); return; }
    setHelpBusy(true); setHelp({ source, reply: "" }); setError("");
    try {
      const response = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passage: currentPassage, message: `Explain this word or passage simply in the context of the page. If the page does not support an explanation, say so: ${source.slice(0, 800)}`, history: [], language: uiLanguage }) });
      const result = await response.json() as { reply?: string; error?: string };
      if (!response.ok || !result.reply) throw new Error(result.error || "Could not explain this passage.");
      setHelp({ source, reply: result.reply });
    } catch (cause) { setHelp(null); setError(cause instanceof Error ? cause.message : "Could not explain this passage."); }
    finally { setHelpBusy(false); }
  }

  function savePaperProgress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const page = Number(paperPageDraft);
    if (!Number.isInteger(page) || page < 1 || page > (selected.paperTotalPages || 10000)) { setError("Enter a valid page number."); return; }
    const prior = paperProgress[selected.id] || 1;
    const endedAt = Date.now();
    const startedAt = activeSession.current?.documentId === selected.id ? activeSession.current.startedAt : endedAt;
    const note = paperThoughtDraft.trim().slice(0, 500);
    const session: ReadingSession = { documentId: selected.id, dayKey: localReadingDay(new Date(endedAt)), startedAt, endedAt, startPage: prior, startParagraph: 0, endPage: page, endParagraph: 0, thought: note || undefined, sourceExcerpt: selected.pages?.[Math.min(selected.pages.length - 1, currentPage)]?.slice(0, 500) };
    setPaperProgress(previous => ({ ...previous, [selected.id]: page }));
    setBookmarks(previous => ({ ...previous, [selected.id]: { page: currentPage, externalLocation: `${t("page")} ${page}`, paragraph: 0, thought: note, savedAt: endedAt } }));
    setReadingSessions(previous => [...previous, session].slice(-240));
    if (qualifiesReadingDay(session)) setReadingDays(previous => [...new Set([...previous, session.dayKey!])].sort().slice(-365));
    activeSession.current = null;
    setPaperPageDraft("");
    setPaperThoughtDraft("");
    setSavedNotice(`Saved page ${page}. Next time, continue from here.`);
  }

  async function translateSelection() {
    if (!selectedText || translationBusy) return;
    setTranslationBusy(true); setError("");
    try {
      const response = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: selectedText, target: translationTarget, script: translationTarget === "en-IN" ? "native" : translationScript }) });
      const result = await response.json() as { translation?: string; error?: string };
      if (!response.ok || !result.translation) throw new Error(result.error || "Could not translate this selection.");
      setTranslation(result.translation);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not translate this selection."); }
    finally { setTranslationBusy(false); }
  }

  async function translateCurrentPage(script: TranslationScript = pageScript) {
    const key = `${selected.id}:${currentPage}:${uiLanguage}:${script}`;
    if (translatedPages[key]) { setPageScript(script); setReadTranslated(true); setShowOriginal(false); return; }
    if (translatingPage) return;
    setTranslatingPage(true); setError("");
    try {
      const response = await fetch("/api/translate-page", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: pageText.slice(0, 16000), language: uiLanguage, script: uiLanguage === "en-IN" ? "native" : script }) });
      const result = await response.json() as { translation?: string; paragraphs?: string[]; error?: string };
      if (!response.ok || !result.translation || !Array.isArray(result.paragraphs)) throw new Error(result.error || "Could not translate this page.");
      setTranslatedPages(previous => ({ ...previous, [key]: { translation: result.translation!, paragraphs: result.paragraphs! } }));
      setPageScript(script);
      setReadTranslated(true);
      setShowOriginal(false);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not translate this page."); }
    finally { setTranslatingPage(false); }
  }

  async function saveBookmark(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const documentId = selected.id;
    const paragraph = currentParagraph();
    const note = thought.trim().slice(0, 500);
    const nextQuestion = curiosity.trim().slice(0, 240);
    const answerToLastQuestion = questionAnswer.trim().slice(0, 500);
    const finishedAt = Date.now();
    const started = activeSession.current?.documentId === documentId ? activeSession.current : { documentId, startedAt: finishedAt, page: currentPage, paragraph };
    const nearbyPassage = paragraphs.slice(Math.max(0, paragraph - 1), paragraph + 2).join("\n\n");
    setBookmarks(previous => ({ ...previous, [documentId]: { page: currentPage, externalLocation: selected.kind === "kindle" ? kindleLocation.trim().slice(0, 40) || pageLocation : undefined, paragraph, thought: note, curiosity: nextQuestion, sourceExcerpt: paragraphs[paragraph]?.trim().slice(0, 320), savedAt: finishedAt } }));
    const session: ReadingSession = { documentId, dayKey: localReadingDay(new Date(finishedAt)), startedAt: started.startedAt, endedAt: finishedAt, startPage: started.page, startParagraph: started.paragraph, endPage: currentPage, endParagraph: paragraph, thought: note, curiosity: nextQuestion, answeredQuestion: answerToLastQuestion ? bookmark?.curiosity : undefined, questionAnswer: answerToLastQuestion || undefined, sourceExcerpt: (nearbyPassage.length >= 80 ? nearbyPassage : currentPassage).slice(0, 4000) };
    setReadingSessions(previous => [...previous, session].slice(-240));
    if (activeSession.current?.documentId === documentId && qualifiesReadingDay(session)) setReadingDays(previous => [...new Set([...previous, localReadingDay(new Date(finishedAt))])].sort().slice(-365));
    activeSession.current = null;
    setRecallOpen(false); setReturnBrief(null);
    setShowStop(false);
    setDailyMode(false);
    setActiveDailyMinutes(null);
    setThought(""); setCuriosity(""); setQuestionAnswer(""); setKindleLocation("");
    setSavedNotice(nextQuestion ? t("threadSaved") : t("sessionSaved"));
    if (!note) return;
    try {
      const response = await fetch("/api/cards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passage: nearbyPassage.length >= 80 ? nearbyPassage.slice(0, 16000) : currentPassage, language: languageName, existingQuestions: selectedCards.slice(0, 20).map(card => card.question), readerThought: note }) });
      const result = await response.json() as { card?: { question: string; answer: string } };
      if (response.ok && result.card?.question && result.card.answer) {
        setCards(previous => [{ ...result.card!, id: crypto.randomUUID(), documentId, page: currentPage, languageCode: uiLanguage, dueAt: Date.now() + day, streak: 0 }, ...previous].slice(0, 60));
      }
    } catch { /* The bookmark is saved even when a return question cannot be made. */ }
  }

  async function startPractice(session: ReadingSession) {
    if (practiceBusy || !session.sourceExcerpt || session.sourceExcerpt.length < 80) return;
    setPracticeBusy(true); setError("");
    try {
      const response = await fetch("/api/reading-thread", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "question", excerpt: session.sourceExcerpt, thought: session.thought || "", curiosity: session.curiosity || "", language: uiLanguage }) });
      const result = await response.json() as { question?: string; error?: string };
      if (!response.ok || !result.question) throw new Error(result.error || "Could not prepare a question.");
      setReadingSessions(previous => previous.map(item => item.documentId === session.documentId && item.endedAt === session.endedAt ? { ...item, practiceQuestion: result.question } : item));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not prepare a question."); }
    finally { setPracticeBusy(false); }
  }

  async function finishPractice(event: FormEvent<HTMLFormElement>, session: ReadingSession) {
    event.preventDefault();
    const answer = practiceAnswer.trim().slice(0, 800);
    if (practiceBusy || !session.sourceExcerpt || !session.practiceQuestion || !answer) return;
    setPracticeBusy(true); setError("");
    try {
      const response = await fetch("/api/reading-thread", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "feedback", excerpt: session.sourceExcerpt, thought: session.thought || "", curiosity: session.curiosity || "", question: session.practiceQuestion, answer, language: uiLanguage }) });
      const result = await response.json() as { feedback?: string; error?: string };
      if (!response.ok || !result.feedback) throw new Error(result.error || "Could not respond to your answer.");
      setReadingSessions(previous => previous.map(item => item.documentId === session.documentId && item.endedAt === session.endedAt ? { ...item, practiceAnswer: answer, practiceFeedback: result.feedback } : item));
      setPracticeAnswer("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not respond to your answer."); }
    finally { setPracticeBusy(false); }
  }

  function addDocument(document: ReadingDocument) {
    setCustom(previous => [...previous, document].slice(-60));
    selectReading(document.id);
    setShowAdd(false);
    setTitle(""); setPastedText(""); setFile(null); setImportStatus(""); setError("");
    setPanel("discuss");
  }

  async function importKindle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true); setError("");
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Choose a My Clippings.txt file under 5 MB.");
      const highlights = parseKindleClippings(await file.text());
      if (!highlights.length) throw new Error(t("kindleEmpty"));
      const grouped = new Map<string, typeof highlights>();
      for (const highlight of highlights) {
        const key = `${highlight.title}\0${highlight.author}`;
        grouped.set(key, [...(grouped.get(key) || []), highlight]);
      }
      const books = [...grouped.values()].slice(0, 20).map(items => {
        const kept = items.slice(0, 120).map(item => ({ ...item, text: item.text.slice(0, 700) }));
        const match = custom.find(item => item.kind === "kindle" && item.title === kept[0].title && item.author === (kept[0].author || "Kindle"));
        return { id: match?.id || crypto.randomUUID(), title: kept[0].title, author: kept[0].author || "Kindle", language: "Your highlights", source: "Kindle highlights", kind: "kindle" as const, text: kept.map(item => item.text).join("\n\n"), pages: kept.map(item => item.text), pageCount: kept.length, locations: kept.map(item => item.location) };
      });
      setCustom(previous => [...previous.filter(item => !books.some(book => book.id === item.id)), ...books].slice(-60));
      selectReading(books[0].id);
      setShowAdd(false); setFile(null); setTitle("");
      setSavedNotice(`${books.length} ${t("kindleAdded")}`);
    } catch (error) { setError(error instanceof Error ? error.message : t("kindleEmpty")); }
    finally { setBusy(false); }
  }

  function addPasted(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = pastedText.trim();
    if (text.length < 80 || text.length > 16000 || !title.trim()) { setError("Add a title and 80–16,000 characters of text."); return; }
    addDocument({ id: crypto.randomUUID(), title: title.trim().slice(0, 100), author: "From your shelf", language: "Your text", source: "Pasted", text: segmentReadingText(text) });
  }

  async function importFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (addTab === "paper" && !file && !paperTargetId && title.trim()) {
      const total = Number(paperTotalPages);
      if (paperTotalPages && (!Number.isInteger(total) || total < 1 || total > 10000)) { setError("Enter a total between 1 and 10,000 pages."); return; }
      const id = crypto.randomUUID();
      addDocument({ id, title: title.trim().slice(0, 100), author: "Your paper book", language: "Your book", source: "Paper book", kind: "paper", text: "", paperTotalPages: total || undefined });
      setPaperProgress(previous => ({ ...previous, [id]: 1 }));
      setPaperTotalPages("");
      return;
    }
    if (!file) return;
    if (addTab === "paper" && !paperTargetId && !title.trim()) { setError("Add the paper book’s title."); return; }
    if (addTab === "paper" && paperTargetId && (custom.find(item => item.id === paperTargetId)?.pages?.length || 0) >= 20) { setError("This paper book has reached the 20-page photo limit."); return; }
    setBusy(true); setError(""); setImportStatus("Sending page to Sarvam Vision…");
    try {
      if (addTab === "upload" && /\.epub$/i.test(file.name)) {
        setImportStatus("Reading EPUB chapters…");
        const form = new FormData(); form.set("file", file);
        const response = await fetch("/api/epub", { method: "POST", body: form });
        const result = await response.json() as { pages?: string[]; chapterTitles?: string[]; images?: { marker: string; path: string; alt: string }[]; title?: string; author?: string; error?: string };
        if (!response.ok || !result.pages?.length) throw new Error(result.error || "Could not read this EPUB.");
        const pages: string[] = [];
        const chapters = result.pages.map((chapter, index) => {
          const startPage = pages.length;
          pages.push(...readingPagesFromText(chapter));
          return { title: result.chapterTitles?.[index] || `Chapter ${index + 1}`, startPage };
        });
        const imageLookup = new Map((result.images || []).map(image => [image.marker, image]));
        const epubImages = pages.flatMap((page, pageIndex) => page.split(/\n\s*\n/).flatMap((paragraph, paragraphIndex) => {
          const image = imageLookup.get(paragraph);
          return image ? [{ page: pageIndex, paragraph: paragraphIndex, path: image.path, alt: image.alt }] : [];
        }));
        const id = crypto.randomUUID();
        const book: ReadingDocument = { id, title: (title.trim() || result.title || file.name.replace(/\.[^.]+$/, "")).slice(0, 100), author: result.author || "From your shelf", language: "Your text", source: "EPUB", text: pages[0] || "", pages, chapters, epubImages, pageCount: pages.length };
        if (JSON.stringify([...custom, book]).length > 7_000_000) throw new Error("Your shelf is full. Remove an imported book before adding this EPUB.");
        if (epubImages.length) await storeOriginal(id, new File([file], file.name, { type: "application/epub+zip" }));
        addDocument(book);
        return;
      }
      if (addTab === "upload" && (file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt"))) {
        if (file.size > 500_000) throw new Error(t("textFileLimit"));
        const text = (await file.text()).trim();
        if (text.length < 80 || text.length > 120_000) throw new Error(t("textFileLimit"));
        const pages = readingPagesFromText(text);
        addDocument({ id: crypto.randomUUID(), title: (title.trim() || file.name.replace(/\.[^.]+$/, "")).slice(0, 100), author: "From your shelf", language: "Your text", source: "Text file", text: pages.join("\n\n"), pages, pageCount: pages.length });
        return;
      }
      const form = new FormData(); form.set("file", file); form.set("language", language);
      const started = await fetch("/api/import", { method: "POST", body: form });
      const start = await started.json() as { token?: string; error?: string };
      if (!started.ok || !start.token) throw new Error(start.error || "Could not start import.");
      for (let attempt = 0; attempt < 30; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        const response = await fetch(`/api/import?token=${encodeURIComponent(start.token)}`);
        const result = await response.json() as { status?: string; error?: string; text?: string; pageTexts?: string[]; pages?: number; truncated?: boolean };
        if (!response.ok || result.error) throw new Error(result.error || "Could not read this page.");
        if (result.status === "completed" || result.status === "partially_completed") {
          if (typeof result.text !== "string") throw new Error("No readable text was returned.");
          const id = paperTargetId || crypto.randomUUID();
          if (addTab === "paper") {
            const existing = custom.find(item => item.id === paperTargetId);
            const pageIndex = existing?.pages?.length || 0;
            const scannedText = segmentReadingText(result.text.slice(0, 16000));
            try { await storeOriginal(`${id}:page:${pageIndex}`, file); }
            catch { setError("The photo could not be saved. The extracted text is still available."); }
            const location = paperPageNumber.trim() ? `${t("page")} ${paperPageNumber.trim()}` : `${t("page")} ${pageIndex + 1}`;
            const physicalPage = Number(paperPageNumber);
            if (Number.isInteger(physicalPage) && physicalPage > 0) setPaperProgress(previous => ({ ...previous, [id]: physicalPage }));
            if (existing) {
              setCustom(previous => previous.map(item => item.id === id ? { ...item, pages: [...(item.pages || (item.text ? [item.text] : [])), scannedText], locations: [...(item.locations || []), location], text: `${item.text}\n\n${scannedText}`.trim().slice(0, 120000), pageCount: pageIndex + 1, originalType: "image" } : item));
              setPageByDoc(previous => ({ ...previous, [id]: pageIndex }));
              setSavedNotice(`${t("photoPage")} · ${location}`);
              setShowAdd(false); setFile(null); setImportStatus(""); setPaperPageNumber(""); setPaperTargetId(null);
            } else {
              addDocument({ id, title: title.trim().slice(0, 100), author: "Your paper book", language: languages.find(item => item[0] === language)?.[1] || "Your text", source: "Paper book · Sarvam Vision", kind: "paper", text: scannedText, pages: [scannedText], pageCount: 1, locations: [location], originalType: "image" });
              setShowOriginal(true); setPaperPageNumber(""); setPaperTargetId(null);
            }
            return;
          }
          let originalType: "pdf" | "image" | undefined;
          try { await storeOriginal(id, file); originalType = file.type === "application/pdf" ? "pdf" : "image"; }
          catch { setError("The original file could not be saved. The extracted text is still available."); }
          const pages = result.pageTexts?.map(page => segmentReadingText(page));
          addDocument({ id, title: (title.trim() || file.name.replace(/\.[^.]+$/, "")).slice(0, 100), author: "From your shelf", language: languages.find(item => item[0] === language)?.[1] || "Your text", source: `Sarvam Vision · ${result.pages || 1} page${result.pages === 1 ? "" : "s"}`, text: pages?.join("\n\n") || segmentReadingText(result.text), pages, pageCount: result.pages, originalType });
          setShowOriginal(Boolean(originalType));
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
    if (!message || busy || !selected || currentPassage.trim().length < 80) { if (currentPassage.trim().length < 80) setError("Sarvam Vision found too little text on this page for discussion."); return; }
    setBusy(true); setError(""); setPrompt(""); setPanel("discuss");
    if (window.innerWidth <= 900) requestAnimationFrame(() => document.getElementById("companion")?.scrollIntoView({ behavior: "auto", block: "start" }));
    const history = messages.slice(-10);
    setMessagesByDoc(previous => ({ ...previous, [selected.id]: [...history, { role: "user" as const, content: message }] }));
    try {
      const response = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passage: currentPassage, message, history, language: uiLanguage }) });
      const result = await response.json() as { reply?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Panna could not respond.");
      if (!result.reply) throw new Error("Panna returned an empty reply.");
      setMessagesByDoc(previous => ({ ...previous, [selected.id]: [...history, { role: "user" as const, content: message }, { role: "assistant" as const, content: result.reply! }] }));
    } catch (error) { setError(error instanceof Error ? error.message : "Panna could not respond."); setMessagesByDoc(previous => ({ ...previous, [selected.id]: history })); }
    finally { setBusy(false); }
  }

  async function makeCard() {
    if (!selected || cardBusy || currentPassage.trim().length < 80) { if (currentPassage.trim().length < 80) setError("Sarvam Vision found too little text on this page for a card."); return; }
    setCardBusy(true); setError("");
    try {
      const response = await fetch("/api/cards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passage: currentPassage, language: languageName, existingQuestions: selectedCards.slice(0, 20).map(card => card.question) }) });
      const result = await response.json() as { card?: { question: string; answer: string }; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not make a card.");
      if (!result.card?.question || !result.card.answer) throw new Error("No review card was returned.");
      const card = result.card;
      setCards(previous => [{ question: card.question, answer: card.answer, id: crypto.randomUUID(), documentId: selected.id, page: currentPage, languageCode: uiLanguage, dueAt: Date.now(), streak: 0 }, ...previous].slice(0, 60));
      setPanel("review");
      if (window.innerWidth <= 900) requestAnimationFrame(() => document.getElementById("companion")?.scrollIntoView({ behavior: "smooth", block: "start" }));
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
    <Icon name="plus" />{cardBusy ? t("makingCard") : t("newCard")}
  </button>;

  if (view === "thread" && !ready) return <main className={s.room}><header className={s.header}><Brand className={s.brand} /><a className={s.profileLink} href="/read">{t("backToReading")}</a></header><div className={s.profileLayout}><p>{t("openingShelf")}</p></div></main>;
  if (view === "thread") return <ReadingThread library={library} selectedId={selected.id} sessions={readingSessions} recalls={recallAttempts} moments={languageMoments} bookmarks={bookmarks} paperProgress={paperProgress} language={uiLanguage} t={t} />;

  if (view === "profile" && !ready) return <main className={s.room} lang={uiLanguage.split("-")[0]}><header className={s.header}><Brand className={s.brand} /><a className={s.profileLink} href="/read">{t("backToReading")}</a></header><div className={s.profileLayout}><p>{t("openingShelf")}</p></div></main>;

  if (view === "profile") return <main className={s.room} lang={uiLanguage.split("-")[0]}>
    <header className={s.header}><Brand className={s.brand} /><a className={s.profileLink} href="/read">{t("backToReading")}</a><LanguagePicker value={uiLanguage} onChange={setUiLanguage} label={t("languageLabel")} />{account ? <span className={s.profileAccount}>{account.name}</span> : <a className={s.accountLink} href="/auth">{t("authSignIn")}</a>}</header>
    <div className={s.profileLayout}>
      <div className={s.profileIntro}><small>{t("readingProfile")}</small><h1>{t("yourReadingHabit")}</h1><p>{t("profileIntro")}</p><a className={s.profileShortcut} href="/thread">{t("readingThread")}</a></div>
      <div className={s.profileGrid}>
        <section className={s.profileCard}><h2>{t("weeklyReport")}</h2><div className={s.profileNumbers}><span><b>{daysThisWeek}/7</b>{t("readingDays")}</span><span><b>{streak}</b>{t("dailyStreak")}</span><span><b>{weeklyReport.sessions}</b>{t("weeklySessions")}</span></div><p>{t("weeklyPrevious")}: {weeklyReport.previousDays}/7 · {t("weeklyBooks")}: {weeklyReport.books}</p><div className={s.dailyCalendar}><strong>{t("dailyCalendar")}</strong><div>{monthTrail.map(item => <span key={item.key} className={readingDays.includes(item.key) ? s.activeCalendarDay : undefined} title={item.label} aria-label={`${item.label}: ${readingDays.includes(item.key) ? "read" : "not recorded"}`}>{Number(item.key.slice(-2))}</span>)}</div><p>{t("dailyCountNote")}</p></div></section>
        <section className={s.profileCard}><h2>{t("setSessionGoal")}</h2><p>{selected.title}</p><label className={s.goalPicker}>{t("nextSession")}<select value={goalMinutes} onChange={event => setReadingGoals(previous => ({ ...previous, [selected.id]: Number(event.target.value) }))} aria-label={t("nextSession")}>{[...readingMinutes, ...(goalMinutes === 20 ? [20] : [])].map(minutes => <option key={minutes} value={minutes}>{minutes} {t("minutes")}</option>)}</select></label><div className={s.readingCue}><strong>{t("cueTitle")}</strong><label>{t("cueAfter")} <input value={readingCue.routine} onChange={event => setReadingCue(previous => ({ ...previous, routine: event.target.value.slice(0, 80) }))} placeholder={t("cuePlaceholder")} maxLength={80} /></label><label>{t("cueReadFor")} <select value={readingCue.minutes} onChange={event => setReadingCue(previous => ({ ...previous, minutes: Number(event.target.value) }))}>{[5, 10, 15].map(minutes => <option key={minutes} value={minutes}>{minutes} {t("minutes")}</option>)}</select></label>{readingCue.routine.trim() && <p>{t("cueAfter")} {readingCue.routine.trim()}, {t("cueReadFor")} {readingCue.minutes} {t("minutes")}.</p>}</div></section>
        <section className={s.profileCard}><h2>{t("dailyInterests")}</h2><label className={s.interestSetting}><input value={interests} onChange={event => setInterests(event.target.value.slice(0, 120))} placeholder={t("dailyInterestsPlaceholder")} aria-label={t("dailyInterests")} maxLength={120} /></label>{suggestedBook && <p>{t("dailyPick")}: <b>{suggestedBook.title}</b></p>}</section>
        <section className={s.profileCard}><h2>{t("reminderSettings")}</h2><div className={s.reminderSettings}>{account ? <><label><input type="checkbox" checked={Boolean(reminder?.enabled)} onChange={event => setReminder({ enabled: event.target.checked, timeZone: browserTimeZone, hour: reminder?.hour ?? null })} />{t("reminderOptIn")}</label>{reminder?.enabled && <label>{t("reminderTime")}<select value={reminder.hour ?? "auto"} onChange={event => setReminder(previous => ({ enabled: true, timeZone: previous?.timeZone || browserTimeZone, hour: event.target.value === "auto" ? null : Number(event.target.value) }))}><option value="auto">{t("reminderSuggested")} · {new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(new Date(2020, 0, 1, reminderSuggestion))}</option>{Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(new Date(2020, 0, 1, hour))}</option>)}</select><small>{reminderZone}</small></label>}{!remindersAvailable && <p>{t("reminderSetupPending")}</p>}</> : <p>{t("reminderSignIn")} <a href="/auth">{t("accountAction")}</a></p>}</div></section>
        <section className={s.profileCard}><h2>{t("habitCoach")}</h2><div className={s.habitCoach}><label>{t("habitObstacle")}<select value={habitObstacle} onChange={event => { setHabitObstacle(event.target.value); setCoachAdvice(null); }}><option value="">{t("habitChoose")}</option><option value="forget">{t("habitForget")}</option><option value="time">{t("habitTime")}</option><option value="overwhelmed">{t("habitOverwhelmed")}</option><option value="interest">{t("habitInterest")}</option></select></label><button type="button" className={s.secondary} disabled={!habitObstacle || coachBusy} onClick={() => void askHabitCoach()}>{coachBusy ? t("thinking") : t("habitAsk")}</button>{coachAdvice && <div><p>{coachAdvice.message}</p><p><b>{t("habitNext")}</b> {coachAdvice.nextAction}</p><button type="button" className={s.secondary} onClick={() => { setReadingGoals(previous => ({ ...previous, [selected.id]: coachAdvice.goalMinutes })); setCoachAdvice(null); }}>{t("habitUseGoal")} · {coachAdvice.goalMinutes} {t("minutes")}</button></div>}</div></section>
        <section className={s.profileCard}><h2>{t("pilotFeedbackTitle")}</h2><div className={s.pilotFeedback}><form onSubmit={event => void sendPilotFeedback(event)}><label>{t("pilotFeedbackKind")}<select value={feedbackCategory} onChange={event => setFeedbackCategory(event.target.value)}><option value="stuck">{t("pilotFeedbackStuck")}</option><option value="worked">{t("pilotFeedbackWorked")}</option><option value="idea">{t("pilotFeedbackIdea")}</option></select></label><label>{t("pilotFeedbackWhere")}<select value={feedbackStage} onChange={event => setFeedbackStage(event.target.value)}><option value="getting_started">{t("pilotStageStart")}</option><option value="daily">{t("pilotStageDaily")}</option><option value="reading">{t("pilotStageReading")}</option><option value="returning">{t("pilotStageReturn")}</option><option value="reminder">{t("pilotStageReminder")}</option><option value="offline">{t("pilotStageOffline")}</option><option value="other">{t("pilotStageOther")}</option></select></label><label>{t("pilotFeedbackPrompt")}<textarea value={feedbackNote} onChange={event => setFeedbackNote(event.target.value.slice(0, 1000))} minLength={5} maxLength={1000} rows={3} required /></label>{account && <label className={s.pilotContact}><input type="checkbox" checked={feedbackContact} onChange={event => setFeedbackContact(event.target.checked)} />{t("pilotFeedbackContact")}</label>}<button type="submit" className={s.secondary} disabled={feedbackBusy || feedbackNote.trim().length < 5}>{feedbackBusy ? t("pilotFeedbackSending") : t("pilotFeedbackSend")}</button>{feedbackStatus && <p role="status">{feedbackStatus}</p>}</form></div></section>
      </div>
    </div>
  </main>;

  return <main className={s.room} lang={uiLanguage.split("-")[0]}>
    <header className={s.header}>
      <Brand className={s.brand} />
      <button className={s.library} onClick={() => shelf.current?.showModal()}><Icon name="shelf" />{t("shelf")}</button>
      <a className={s.freeLibrary} href="/library">{t("freeLibrary")}</a>
      <button className={s.savePlace} onClick={() => { setShowStop(true); setSavedNotice(""); setError(""); }}><Icon name="book" />{t("savePlace")}</button>
      <LanguagePicker value={uiLanguage} onChange={setUiLanguage} label={t("languageLabel")} />
      {account ? <button className={s.accountLink} onClick={() => shelf.current?.showModal()}>{t("accountMenu")}</button> : <a className={s.accountLink} href="/auth">{t("authSignIn")}</a>}
      <a href="#companion" className={s.jump} aria-label={t("companion")}><Icon name="chat" /></a>
      <button className={s.primary} disabled={busy} onClick={() => openAdd("paste")}>
        <Icon name="plus" />{t("add")}
      </button>
    </header>

    {(readingAudio || speakingIndex !== null) && <div className={`${s.audioBar} ${readingAudio ? s.audioReadAlong : ""}`}>
      <div className={s.audioSummary}><strong>{readingAudio ? t("readAlong") : audioPlaying ? t("speaking") : t("listen")}</strong><span role="status" aria-live="polite">{audioReady ? t("audioReady") : audioPaused ? t("audioPaused") : !audioPlaying ? t("audioPreparing") : readingAudio && readAlongPosition ? `${selected.pages ? `${t("page")} ${readAlongPosition.page + 1} · ` : ""}${t("dailyParagraph")} ${readAlongPosition.paragraph + 1}` : selected.title}</span></div>
      <div className={s.audioBarActions}>
        {readingAudio && <><button type="button" className={s.audioIconButton} onClick={() => jumpAudio(-1)} aria-label={t("previousParagraph")} title={t("previousParagraph")}><Icon name="skipBack" /></button><button type="button" className={s.audioIconButton} onClick={() => jumpAudio(0)} aria-label={t("replayParagraph")} title={t("replayParagraph")}><Icon name="replay" /></button><button type="button" className={s.audioIconButton} onClick={() => jumpAudio(1)} aria-label={t("nextParagraph")} title={t("nextParagraph")}><Icon name="skipForward" /></button><select value={audioSpeed} aria-label={t("audioSpeed")} onChange={event => { const speed = Number(event.target.value); setAudioSpeed(speed); if (playingAudio.current) playingAudio.current.playbackRate = speed; }}>{[0.75, 1, 1.25, 1.5].map(speed => <option key={speed} value={speed}>{speed}×</option>)}</select></>}
        {audioReady ? <button type="button" className={s.audioMainButton} onClick={playPreparedAudio}><Icon name="play" />{t("playAudio")}</button> : audioPlaying || audioPaused ? <button type="button" className={s.audioMainButton} onClick={pauseOrResumeAudio}><Icon name={audioPaused ? "play" : "pause"} />{audioPaused ? t("resumeAudio") : t("pauseAudio")}</button> : null}
        <button type="button" className={s.audioStopButton} onClick={() => stopAudio()}><Icon name="stop" />{t("stopAudio")}</button>
      </div>
    </div>}

    <dialog ref={shelf} className={`${s.dialog} ${s.shelf}`} aria-label="My shelf">
      <header><h2>{t("shelf")}</h2><button aria-label={t("close")} onClick={() => shelf.current?.close()}>×</button></header>
      <div>
        {library.map(item => <div key={item.id} className={s.bookEntry}>
          <div className={s.bookRow}>
            <button className={s.bookSelect} onClick={() => { shelf.current?.close(); selectReading(item.id); }} aria-current={selected.id === item.id}>
              {item.source === "Panna original"
                ? <span className={s.cover} style={{ backgroundPosition: item.language === "Hindi" ? "50%" : "7%" }} />
                : <span className={s.cover}><Icon name="book" /></span>}
              <span><strong>{item.title}</strong><small>{item.language} · {completedIds.includes(item.id) ? t("finished") : t("toRead")}</small></span>
            </button>
            {custom.some(doc => doc.id === item.id) && <button className={s.bookDelete} aria-label={`${t("removeBook")}: ${item.title}`} onClick={() => setRemovingId(item.id)}>×</button>}
          </div>
          {removingId === item.id && <div className={s.removeConfirm}><span>{t("removeConfirm")}</span><button disabled={removeBusy} onClick={() => void removeDocument(item.id)}>{removeBusy ? t("removingBook") : t("removeBook")}</button><button disabled={removeBusy} onClick={() => setRemovingId(null)}>{t("close")}</button></div>}
        </div>)}
      </div>
      <a className={s.shelfBrowse} href="/library">{t("freeLibrary")}</a>
      <p>{completedIds.length} {t("finished")} · {daysThisWeek} {t("readingDays")} · {t(`sync${syncStatus[0].toUpperCase()}${syncStatus.slice(1)}` as UiKey)}</p>
      <div className={s.shelfAccount}>{account ? <><span>{account.email}</span><button onClick={() => void signOut()}>{t("signOut")}</button></> : <><span>{t("accountShelfTip")}</span><a href="/auth">{t("accountAction")}</a></>}</div>
      {guestShelf && <div className={s.mergeNotice}>
        <strong>{t("mergeHeading")}</strong>
        <p>{[[guestShelf.books, "mergeBooks"], [guestShelf.cards, "mergeCards"], [guestShelf.savedPlaces, "mergePlaces"], [guestShelf.progress, "mergeProgress"], [guestShelf.conversations, "mergeConversations"]].filter(([count]) => Number(count) > 0).map(([count, key]) => `${count} ${t(key as UiKey)}`).join(" · ")}. {t("mergeTip")}</p>
        {mergeError && <p role="alert">{mergeError}</p>}
        <div><button disabled={mergeBusy} onClick={() => void mergeGuestShelf()}>{mergeBusy ? t("mergeWorking") : t("mergeAction")}</button><button disabled={mergeBusy} onClick={() => setGuestShelf(null)}>{t("mergeKeepSeparate")}</button></div>
      </div>}
      <details className={s.storageNote}><summary>{t("storageSummary")}</summary><p>{t("storageDetail")}</p></details>
    </dialog>

    <div className={s.layout}>
      <article className={s.paper}>
        <section className={s.bookmarkBar} aria-label="Reading habit">
          {ready ? <>
          <div className={`${s.dailyPanel} ${dailyMode ? s.dailyPanelReading : ""}`}>
            <div className={s.dailyHeading}><small>{t("pannaDaily")}</small><strong>{selected.title}</strong>{(readingDays.includes(todayKey) || comeback || bookmark) && <span>{readingDays.includes(todayKey) ? t("dailyDone") : comeback ? t("comebackTitle") : t("readyWhenYouAre")}</span>}</div>
            {comeback && <p>{t("comebackHint")}</p>}
            {selected.kind === "paper" && !selected.text ? <p>{t("paperDailyPrompt")}</p> : <p><b>{dailyMinutes} {t("minutes")}</b> · {t("dailyThrough")} {selected.pages ? `${selected.kind === "kindle" ? t("highlight") : t("page")} ${dailyTarget.endPage + 1}, ` : ""}{t("dailyParagraph")} {dailyTarget.endParagraph + 1}</p>}
            {selected.kind === "paper" && !selected.text ? <button type="button" className={s.primary} onClick={continueReading}>{t("paperStart")}</button> : <div className={s.dailyActions}><button type="button" className={s.primary} onClick={() => startDailyReading()}>{bookmark ? t("continueReading") : t("dailyStart")}</button>{dailyMinutes !== 5 && <button type="button" className={s.secondary} onClick={() => startDailyReading(5)}>{t("fiveMinuteMode")}</button>}{!readingAudio && <button type="button" className={s.secondary} onClick={() => void listenDaily()}>{t("readAlong")}</button>}</div>}
            <nav className={s.readerLinks}><a className={s.profileShortcut} href="/thread" onClick={() => stopAudio()}>{t("readingThread")}</a><a className={s.profileShortcut} href="/profile" onClick={() => stopAudio()}>{t("readingProfile")}</a></nav>
            {returningToBookmark && bookmark && !latestRecall && <button type="button" className={s.profileShortcut} onClick={() => { setRecallOpen(true); setReturnBrief(null); setError(""); }}>{t("recallFirst")}</button>}
            {bookmark && latestRecall && <button type="button" className={s.profileShortcut} disabled={returnBusy} onClick={prepareReturn}>{returnBusy ? t("preparingReturn") : t("returnBrief")}</button>}
            {dailyMode && <button type="button" className={s.readingPause} onClick={() => { setShowStop(true); setSavedNotice(""); setError(""); }}><Icon name="book" />{t("savePlace")}</button>}
          </div>
          {returningToBookmark && bookmark?.curiosity && <div className={s.readingThread}><small>{t("yourQuestion")}</small><p>{bookmark.curiosity}</p><button type="button" onClick={() => speakReply(bookmark.curiosity!, -1)} disabled={speakingIndex === -1}>{speakingIndex === -1 ? t("speaking") : t("listen")}</button></div>}
          {sessionsForBook.some(session => session.thought || session.curiosity || session.questionAnswer || session.practiceAnswer) && <details className={s.threadHistory}><summary>{t("threadHistory")} ({sessionsForBook.length})</summary>{sessionsForBook.filter(session => session.thought || session.curiosity || session.questionAnswer || session.practiceAnswer).slice(-5).reverse().map(session => <div key={session.endedAt}><small>{new Date(session.endedAt).toLocaleDateString()}</small>{session.thought && <p>{session.thought}</p>}{session.curiosity && <p><strong>{t("yourQuestion")}</strong> {session.curiosity}</p>}{session.answeredQuestion && <p><strong>{t("youAnswered")}</strong> {session.answeredQuestion}</p>}{session.questionAnswer && <p>{session.questionAnswer}</p>}{session.practiceQuestion && <p><strong>{t("practiceQuestion")}</strong> {session.practiceQuestion}</p>}{session.practiceAnswer && <p><strong>{t("youExplained")}</strong> {session.practiceAnswer}</p>}{session.practiceFeedback && <p><strong>{t("pannaNoticed")}</strong> {session.practiceFeedback}</p>}<button type="button" onClick={() => openSource(session.endPage, session.endParagraph)}>{t("returnToSource")}</button></div>)}</details>}
          </> : <p className={s.loadingRitual}>{t("openingShelf")}</p>}
        </section>
        {recallOpen && bookmark && !latestRecall && <form className={s.recallPrompt} onSubmit={saveRecall}>
          <small>{t("recallEyebrow")}</small>
          <h2>{t("recallPrompt")}</h2>
          <p>{t("recallHint")}</p>
          <textarea value={recallAnswer} onChange={event => setRecallAnswer(event.target.value)} rows={3} maxLength={500} aria-label={t("recallPrompt")} placeholder={t("recallPlaceholder")} />
          <button type="button" className={s.voiceThought} disabled={voiceBusy} onClick={() => recordVoice("recall")}>{recordingTarget === "recall" ? t("stopRecording") : voiceBusy ? t("transcribing") : t("speakRecall")}</button>
          {error && <p role="alert">{error}</p>}
          <div><button type="button" className={s.secondary} onClick={() => setRecallOpen(false)}>{t("close")}</button><button className={s.primary} disabled={voiceBusy || !recallAnswer.trim()}>{t("saveRecall")}</button></div>
        </form>}
        {latestRecall && <section className={s.recallResult} aria-label={t("recallResult")}>
          <small>{t("recallResult")} · {recallsForBook.length} {t("returnsPracticed")}</small>
          <div className={s.comparisonGrid}><div><strong>{t("youRemembered")}</strong><p>{latestRecall.answer}</p></div><div><strong>{t("youSaved")}</strong><p>{bookmark?.thought || t("noEarlierThought")}</p></div></div>
          {comparisonSource && <blockquote className={s.sourceExcerpt}><small>{t("sourcePassage")}</small><p>{comparisonSource}</p></blockquote>}
          <button type="button" className={s.secondary} onClick={() => openSource(bookmark?.thoughtPage ?? bookmark?.page, bookmark?.thoughtParagraph ?? bookmark?.paragraph)}>{t("returnToSource")} · {bookmark?.externalLocation || (selected.pages ? `${selected.kind === "kindle" ? t("highlight") : t("page")} ${(bookmark?.thoughtPage ?? bookmark?.page ?? 0) + 1}` : `¶ ${(bookmark?.thoughtParagraph ?? bookmark?.paragraph ?? 0) + 1}`)}</button>
          <form className={s.reflectionForm} onSubmit={saveReflection}><h3>{t("compareHeading")}</h3><label htmlFor="reader-reflection">{t("comparePrompt")}</label><textarea id="reader-reflection" value={reflectionDraft} onChange={event => setReflectionDraft(event.target.value)} rows={3} maxLength={500} placeholder={t("comparePlaceholder")} /><div>{latestRecall.reflection && reflectionDraft.trim() === latestRecall.reflection && <small role="status">{t("reflectionSaved")}</small>}<button className={s.primary} disabled={!reflectionDraft.trim() || reflectionDraft.trim() === latestRecall.reflection}>{t("saveReflection")}</button></div></form>
          {recallsForBook.length > 1 && <details className={s.recallHistory}><summary>{t("earlierReturns")} ({recallsForBook.length - 1})</summary>{recallsForBook.filter(attempt => attempt !== latestRecall).slice(-5).reverse().map(attempt => <div key={`${attempt.bookmarkSavedAt}:${attempt.answeredAt}`}><small>{new Date(attempt.answeredAt).toLocaleDateString()}</small><p><strong>{t("youRemembered")}</strong> {attempt.answer}</p>{attempt.savedThought && <p><strong>{t("youSaved")}</strong> {attempt.savedThought}</p>}{attempt.reflection && <p><strong>{t("yourReflection")}</strong> {attempt.reflection}</p>}{attempt.sourceExcerpt && <blockquote className={s.sourceExcerpt}><small>{t("sourcePassage")}</small><p>{attempt.sourceExcerpt}</p></blockquote>}{(attempt.sourcePage !== undefined || attempt.sourceParagraph !== undefined) && <button type="button" className={s.secondary} onClick={() => openSource(attempt.sourcePage, attempt.sourceParagraph)}>{t("returnToSource")} · {attempt.sourceLocation || (selected.pages ? `${selected.kind === "kindle" ? t("highlight") : t("page")} ${(attempt.sourcePage ?? 0) + 1}` : `¶ ${(attempt.sourceParagraph ?? 0) + 1}`)}</button>}</div>)}</details>}
        </section>}
        {returnBrief && <section className={s.returnBrief} aria-label={t("returnBrief")}><small>SARVAM 105B · {t("returnBrief")}</small><p>{returnBrief.recap}</p><div><strong>{t("returnQuestion")}</strong><span>{returnBrief.returnQuestion}</span></div><div><strong>{t("nextSmallStep")}</strong><span>{returnBrief.nextStep}</span></div><footer><span>{t("returnSource")}</span><button className={s.primary} onClick={continueReading}>{t("continueReading")}</button></footer></section>}
        {savedNotice && <p className={s.savedNotice} role="status">{savedNotice} <a href="/thread">{t("viewThread")}</a></p>}
        {recentSession && <p className={s.nextStep}>{t("nextStepLabel")}: {selected.kind === "paper" ? `${t("continueAfterPage")} ${paperProgress[selected.id] || 1}` : `${t("continueFrom")} ${selected.pages ? `${t("page")} ${recentSession.endPage + 1}, ` : ""}${t("dailyParagraph")} ${recentSession.endParagraph + 1}`}. {recentSession.curiosity && `${t("keepQuestion")}: ${recentSession.curiosity}`}</p>}
        {selected.kind === "paper" && <form id="paper-tracker" className={s.paperTracker} onSubmit={savePaperProgress}><strong>{t("paperTracker")}</strong><p>{t("currentPageLabel")}: {paperProgress[selected.id] || 1}{selected.paperTotalPages ? ` ${t("of")} ${selected.paperTotalPages}` : ""}</p><label>{t("pageReached")} <input type="number" min={1} max={selected.paperTotalPages || 10000} value={paperPageDraft} onChange={event => setPaperPageDraft(event.target.value)} placeholder={String(paperProgress[selected.id] || 1)} required /></label><label>{t("whatStayed")} ({t("optional")})<input value={paperThoughtDraft} onChange={event => setPaperThoughtDraft(event.target.value.slice(0, 500))} maxLength={500} placeholder={t("thoughtPlaceholder")} /></label><button className={s.secondary}>{t("savePageNumber")}</button><button type="button" className={s.secondary} onClick={() => openAdd("paper", selected.id)}>{t("photographPage")}</button></form>}
        {bookmark?.curiosity && resumedBookmarkAt === bookmark.savedAt && <div className={s.activeQuestion}><small>{t("readingWithQuestion")}</small><p>{bookmark.curiosity}</p></div>}
        {recentSession?.sourceExcerpt && recentSession.sourceExcerpt.length >= 80 && <section className={s.practiceCard} aria-label={t("optionalUnderstanding")}>
          <small>{t("optionalUnderstanding")}</small>
          <h2>{t("talkThroughPage")}</h2>
          {!recentSession.practiceQuestion ? <><p>{t("practiceInvitation")}</p><button type="button" className={s.secondary} disabled={practiceBusy} onClick={() => startPractice(recentSession)}>{practiceBusy ? t("thinking") : t("askMeOneQuestion")}</button></> : <>
            <p className={s.practiceQuestion}>{recentSession.practiceQuestion}</p>
            <button type="button" className={s.listen} disabled={speakingIndex === -2} onClick={() => speakReply(recentSession.practiceQuestion!, -2)}>{speakingIndex === -2 ? t("speaking") : t("listen")}</button>
            {recentSession.practiceFeedback ? <div className={s.practiceFeedback}><strong>{t("youExplained")}</strong><p>{recentSession.practiceAnswer}</p><strong>{t("pannaNoticed")}</strong><p>{recentSession.practiceFeedback}</p><button type="button" className={s.listen} onClick={() => speakReply(recentSession.practiceFeedback!, -3)} disabled={speakingIndex === -3}>{speakingIndex === -3 ? t("speaking") : t("listen")}</button></div> : <form onSubmit={event => finishPractice(event, recentSession)}><textarea value={practiceAnswer} onChange={event => setPracticeAnswer(event.target.value)} maxLength={800} rows={3} aria-label={t("yourExplanation")} placeholder={t("explanationPlaceholder")} /><button type="button" className={s.voiceThought} disabled={voiceBusy} onClick={() => recordVoice("practice")}>{recordingTarget === "practice" ? t("stopRecording") : voiceBusy ? t("transcribing") : t("speakExplanation")}</button><button className={s.primary} disabled={!practiceAnswer.trim() || practiceBusy || voiceBusy}>{practiceBusy ? t("thinking") : t("shareExplanation")}</button></form>}
          </>}
          {error && <p role="alert">{error}</p>}
        </section>}
        {selected.pages && <div className={s.pageControls}>
          <div><strong>{selected.kind === "kindle" ? t("highlight") : t("page")} {currentPage + 1} {t("of")} {pageCount}</strong><span>{pageLocation || (selected.kind === "kindle" ? t("kindleHighlights") : selected.source === "EPUB" ? selected.chapters?.filter(chapter => chapter.startPage <= currentPage).at(-1)?.title || "EPUB" : `Sarvam Vision · ${selected.pages.filter(Boolean).length}`)}</span></div>
          {selected.chapters && selected.chapters.length > 1 && <label className={s.chapterPicker}>{t("chapters")}<select value={selected.chapters.filter(chapter => chapter.startPage <= currentPage).at(-1)?.startPage ?? 0} onChange={event => changePage(Number(event.target.value))}>{selected.chapters.map(chapter => <option key={chapter.startPage} value={chapter.startPage}>{chapter.title}</option>)}</select></label>}
          <div><button disabled={currentPage === 0} onClick={() => changePage(currentPage - 1)}><Icon name="back" />{t("previous")}</button><button disabled={currentPage >= pageCount - 1} onClick={() => changePage(currentPage + 1)}>{t("next")}<Icon name="forward" /></button></div>
          {selected.originalType && <div className={s.viewSwitch}><button aria-pressed={!showOriginal} onClick={() => { setShowOriginal(false); setReadTranslated(false); }}>{t("readableText")}</button><button aria-pressed={showOriginal} disabled={originalStatus === "missing"} onClick={() => setShowOriginal(true)}>{t(selected.originalType === "pdf" ? "originalPdf" : "originalImage")}</button></div>}
          <div className={s.pageActions}><button onClick={() => readTranslated ? setReadTranslated(false) : translateCurrentPage()} disabled={translatingPage}>{translatingPage ? t("translatingPage") : readTranslated ? t("showSourceText") : t("readInLanguage")}</button><button onClick={() => send(prompts.discussion)} disabled={busy}>{t("discussPage")}</button><button onClick={makeCard} disabled={cardBusy}>{t("cardForPage")}</button><button onClick={() => { setShowStop(true); setError(""); }}>{t("savePage")}</button>{selected.kind === "paper" && <button onClick={() => openAdd("paper", selected.id)}>{t("addPaperPage")}</button>}</div>
        </div>}
        {selected.originalType && originalStatus === "missing" && <p className={s.savedNotice}>{t("originalUnavailable")}</p>}
        {selected.kind === "kindle" && <p className={s.savedNotice}>{t("kindleReadTip")}</p>}
        {selected.originalType && showOriginal && <div id="reading-source" className={s.originalViewer}>
          {originalUrl ? selected.originalType === "pdf" ? <PdfPage url={originalUrl} pageNumber={currentPage + 1} title={selected.title} loading={t("loadingOriginal")} unavailable={t("originalUnavailable")} zoomIn={t("zoomIn")} zoomOut={t("zoomOut")} pageLabel={t("page")} /> : <img src={originalUrl} alt={`${selected.title}, ${t("page")} ${currentPage + 1}`} /> : <p>{t("loadingOriginal")}</p>}
          <p>{t("selectLineTip")}</p>
        </div>}
        {(!selected.originalType || !showOriginal) && <div className={s.story}>
          <div className={s.tools}>
            <span>{selected.source}</span>
            <span><Icon name="clock" />{Math.max(1, Math.ceil(pageText.split(/\s+/).length / 180))} {t("minRead")}</span>
            {!selected.pages && <button className={s.readLanguage} disabled={translatingPage} onClick={() => readTranslated ? setReadTranslated(false) : translateCurrentPage()}>{translatingPage ? t("translatingPage") : readTranslated ? t("showSourceText") : t("readInLanguage")}</button>}
            {readTranslated && uiLanguage !== "en-IN" && <fieldset className={s.scriptSwitch}><legend>{t("scriptChoice")}</legend><button type="button" aria-pressed={pageScript === "native"} disabled={translatingPage} onClick={() => translateCurrentPage("native")}>{t("nativeScript")}</button><button type="button" aria-pressed={pageScript === "roman"} disabled={translatingPage} onClick={() => translateCurrentPage("roman")}>{t("romanScript")}</button></fieldset>}
            <div>
              <button aria-label="Decrease text size" disabled={comfort.fontSize <= -2} onClick={() => setComfort(previous => ({ ...previous, fontSize: previous.fontSize - 1 }))}>A−</button>
              <button aria-label="Increase text size" disabled={comfort.fontSize >= 4} onClick={() => setComfort(previous => ({ ...previous, fontSize: previous.fontSize + 1 }))}>A+</button>
            </div>
          </div>
          <details className={s.comfortControls}><summary>{t("appearance")}</summary><div><label>{t("spacing")} <select value={comfort.lineSpacing} onChange={event => setComfort(previous => ({ ...previous, lineSpacing: Number(event.target.value) }))}><option value={1.5}>{t("compact")}</option><option value={1.8}>{t("comfortable")}</option><option value={2.1}>{t("spacious")}</option></select></label><label>{t("width")} <select value={comfort.width} onChange={event => setComfort(previous => ({ ...previous, width: event.target.value as ReaderComfort["width"] }))}><option value="narrow">{t("narrow")}</option><option value="wide">{t("wide")}</option></select></label><label>{t("font")} <select value={comfort.font} onChange={event => setComfort(previous => ({ ...previous, font: event.target.value as ReaderComfort["font"] }))}><option value="serif">{t("bookFont")}</option><option value="sans">{t("simpleFont")}</option></select></label><label>{t("background")} <select value={comfort.theme} onChange={event => setComfort(previous => ({ ...previous, theme: event.target.value as ReaderComfort["theme"] }))}><option value="paper">{t("paperTheme")}</option><option value="light">{t("lightTheme")}</option><option value="dark">{t("darkTheme")}</option></select></label></div></details>
          {selectedText && <button type="button" className={s.inlineHelpButton} onClick={() => void explainInline(selectedText)}>{t("explainSelection")}: “{selectedText.slice(0, 50)}”</button>}
          <div>
            <h1 className={hindi ? "font-deva" : selected.language === "English" ? accent.className : "font-editorial"}>{selected.title}</h1>
            <div id="reading-copy" data-language={selected.language} data-theme={comfort.theme} className={`reader-copy ${s.copy} ${pageTranslation ? s.bilingualReading : ""}`} onMouseUp={captureSelection} onTouchEnd={captureSelection} style={{fontSize: `calc(${hindi ? "1.18rem" : "1.35rem"} + ${comfort.fontSize * 2}px)`, lineHeight: comfort.lineSpacing, maxWidth: comfort.width === "narrow" ? 620 : 860, fontFamily: comfort.font === "sans" ? "system-ui, sans-serif" : undefined}}>
              {!pageText.trim() && selected.kind === "paper" && <p>{t("paperReady")}</p>}
              {pageText.split(/\n\s*\n/).map((paragraph, index) => epubImagesByParagraph.has(index) ? <figure id={`reading-paragraph-${index}`} data-reading-paragraph className={s.epubFigure} key={index}>{epubImageUrls[epubImagesByParagraph.get(index)!.path] ? <img src={epubImageUrls[epubImagesByParagraph.get(index)!.path]} alt="" /> : <div className={s.epubImageLoading}>{epubImagesUnavailable ? t("illustrationUnavailable") : t("illustrationLoading")}</div>}<figcaption>{epubImagesByParagraph.get(index)!.alt}</figcaption></figure> : pageTranslation ? <div className={s.bilingualPair} key={index}><div><small>{t("bilingualSource")}</small><p id={`reading-paragraph-${index}`} data-reading-paragraph lang={languages.find(item => item[1] === selected.language)?.[0]} className={readAlongPosition?.page === currentPage && readAlongPosition.paragraph === index ? s.readAlongActive : dailyMode && currentPage === dailyTarget.endPage && index === dailyTarget.endParagraph ? s.dailyTargetParagraph : bookmark?.paragraph === index ? s.markedParagraph : undefined}>{paragraph}</p><button type="button" className={s.paragraphHelp} disabled={helpBusy} onClick={() => void explainInline(paragraph)}>{helpBusy ? t("explaining") : t("explainParagraph")}</button><button type="button" className={s.paragraphAudio} onClick={() => void listenDaily(dailyReadingTarget(selected, currentPage, index, dailyMinutes))}>{t("listenFromHere")}</button>{dailyMode && currentPage === dailyTarget.endPage && index === dailyTarget.endParagraph && <small>{t("dailyTargetMarker")}</small>}</div><div><small>{t("bilingualTranslation")} · {productLanguages.find(([code]) => code === uiLanguage)?.[1]}</small><p lang={uiLanguage}>{pageTranslation.paragraphs[index] || ""}</p></div></div> : <div key={index}><p id={`reading-paragraph-${index}`} data-reading-paragraph lang={languages.find(item => item[1] === selected.language)?.[0]} className={readAlongPosition?.page === currentPage && readAlongPosition.paragraph === index ? s.readAlongActive : dailyMode && currentPage === dailyTarget.endPage && index === dailyTarget.endParagraph ? s.dailyTargetParagraph : bookmark?.paragraph === index ? s.markedParagraph : undefined}>{paragraph}</p><button type="button" className={s.paragraphHelp} disabled={helpBusy} onClick={() => void explainInline(paragraph)}>{helpBusy ? t("explaining") : t("explainParagraph")}</button><button type="button" className={s.paragraphAudio} onClick={() => void listenDaily(dailyReadingTarget(selected, currentPage, index, dailyMinutes))}>{t("listenFromHere")}</button>{dailyMode && currentPage === dailyTarget.endPage && index === dailyTarget.endParagraph && <small className={s.dailyTargetLabel}>{t("dailyTargetMarker")}</small>}</div>)}
            </div>
            {help && <div className={s.inlineHelp} role="status"><small>{t("helpWithPassage")}</small><strong>{help.source.slice(0, 140)}</strong><p>{help.reply || t("explaining")}</p><button type="button" onClick={() => setHelp(null)}>{t("close")}</button></div>}
          </div>
          <footer>
            <button className={finished ? s.secondary : s.primary} onClick={() => setCompletedIds(previous => previous.includes(selected.id) ? previous.filter(id => id !== selected.id) : [...previous, selected.id])}>
              <Icon name="check" />{finished ? t("markUnread") : t("markRead")}
            </button>
            <button onClick={() => send(prompts.discussion)} disabled={busy}><Icon name="chat" />{t("discuss")}</button>
            <button onClick={() => { setShowStop(true); setSavedNotice(""); setError(""); }}><Icon name="book" />{t("savePlace")}</button>
          </footer>
        </div>}
      </article>

      <aside id="companion" className={s.companion}>
        <div className={s.heading}>
          <h2><Icon name="spark" />{t("companion")}</h2>
          <SarvamCredit className={s.credit} />
        </div>
        <div className={s.tabs}>
          <button aria-pressed={panel === "discuss"} onClick={() => setPanel("discuss")}><Icon name="chat" />{t("discuss")}</button>
          <button aria-pressed={panel === "review"} onClick={() => setPanel("review")}><Icon name="cards" />{t("cards")} {selectedCards.length > 0 && `(${selectedCards.length})`}</button>
          <button aria-pressed={panel === "language"} onClick={() => setPanel("language")}><Icon name="spark" />{t("translate")}</button>
          <button aria-pressed={panel === "trail"} onClick={() => setPanel("trail")}><Icon name="book" />{t("ideaTrail")}</button>
        </div>
        {error && !showAdd && <p role="alert">{error}</p>}
        {panel === "discuss" ? <>
          <div className={s.thread} ref={thread} role="log">
            {!messages.length && <div className={s.welcome}>
              <h3><em className={accent.className}>{t("askPanna")}</em></h3>
              <button onClick={() => send(prompts.summary)} disabled={busy}>{t("summarize")}</button>
              <button onClick={() => send(prompts.quiz)} disabled={busy}>{t("quizMe")}</button>
            </div>}
            {messages.map((message, index) => <div key={index} className={message.role === "user" ? s.user : s.reply}><p>{message.role === "user" ? (shortcutLabels.get(message.content) === "Summarize" ? t("summarize") : shortcutLabels.get(message.content) === "Quiz me" ? t("quizMe") : shortcutLabels.get(message.content) === "Discuss this page" ? t("discuss") : message.content) : message.content}</p>{message.role === "assistant" && <button className={s.listen} disabled={speakingIndex === index} onClick={() => speakReply(message.content, index)}>{speakingIndex === index ? t("speaking") : `${t("listen")} ↗`}</button>}</div>)}
            {busy && <small>{t("thinking")}</small>}
          </div>
          <form className={s.compose} onSubmit={event => { event.preventDefault(); send(); }}>
            <input value={prompt} onChange={event => setPrompt(event.target.value)} placeholder={t("askAnyLanguage")} aria-label={t("askPanna")} />
            <button type="button" className={s.mic} disabled={voiceBusy || busy} onClick={() => recordVoice("prompt")} aria-label={recordingTarget === "prompt" ? t("stopRecording") : t("askByVoice")}>{recordingTarget === "prompt" ? t("stopRecording") : voiceBusy ? "…" : "Mic"}</button>
            <button aria-label="Send message" disabled={busy || !prompt.trim()} className={s.primary}><Icon name="send" /></button>
          </form>
          <p className={s.toolCredit}>{t("voiceCredit")}</p>
        </> : panel === "review" ? <>
          <div className={s.thread}>
            {!selectedCards.length ? <div className={s.welcome}>
              <h3><em className={accent.className}>{t("rememberMore")}</em></h3>
              <p>{t("createCardTip")}</p>
            </div> : <small>{dueCards.length} {t("dueNow")}</small>}
            {selectedCards.map(card => <section key={card.id} className={s.card}>
              <small>{card.dueAt <= Date.now() ? t("readyToReview") : `${t("nextReview")} ${new Date(card.dueAt).toLocaleDateString()}`}</small>
              <h3>{card.languageCode === uiLanguage ? card.question : cardTranslations[`${uiLanguage}:${card.id}`]?.question || card.question}</h3>
              {revealedCard === card.id ? <>
                <p>{card.languageCode === uiLanguage ? card.answer : cardTranslations[`${uiLanguage}:${card.id}`]?.answer || card.answer}</p>
                <button onClick={() => reviewCard(card, false)}>{t("reviewTomorrow")}</button>
                <button className={s.primary} onClick={() => reviewCard(card, true)}>{t("remembered")} <Icon name="check" /></button>
              </> : <button onClick={() => setRevealedCard(card.id)}>{t("revealAnswer")}</button>}
            </section>)}
          </div>
          {makeButton}
        </> : panel === "trail" ? <div className={s.languagePanel}>
          <h3>{t("trailHeading")}</h3><p>{t("trailTip")}</p>
          <form className={s.trailForm} onSubmit={traceIdea}><input value={trailQuery} onChange={event => setTrailQuery(event.target.value)} maxLength={200} placeholder={t("trailPlaceholder")} aria-label={t("trailPlaceholder")} /><button className={s.primary} disabled={trailBusy || !trailQuery.trim()}>{trailBusy ? t("tracingIdea") : t("traceIdea")}</button></form>
          {trailResult && <div className={s.trailResult}><p>{trailResult.answer}</p>{trailResult.references.length > 0 && <><strong>{t("seenSources")}</strong><div>{trailResult.references.map(page => <button key={page} onClick={() => { changePage(page - 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{selected.kind === "kindle" ? t("highlight") : t("page")} {page}</button>)}</div></>}</div>}
          {trailBusy && trailIndexProgress && <p className={s.trailBoundary}>{t("indexingPassages")} {trailIndexProgress.done}/{trailIndexProgress.total}</p>}
          <p className={s.trailBoundary}>{t("trailBoundary")}</p>
        </div> : <div className={s.languagePanel}>
          <h3>{t("languageHeading")}</h3>
          <p>{t("languageTip")}</p>
          <blockquote>{selectedText || t("selectText")}</blockquote>
          <label>{t("translateInto")}<select value={translationTarget} onChange={event => { setTranslationTarget(event.target.value); setTranslation(""); }}>{productLanguages.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
          {translationTarget !== "en-IN" && <label>{t("scriptChoice")}<select value={translationScript} onChange={event => { setTranslationScript(event.target.value as TranslationScript); setTranslation(""); }}><option value="native">{t("nativeScript")}</option><option value="roman">{t("romanScript")}</option></select></label>}
          <button className={s.primary} disabled={!selectedText || translationBusy} onClick={translateSelection}>{translationBusy ? t("translating") : t("translateMayura")}</button>
          {translation && <div className={s.translation}><small>SARVAM MAYURA</small><p>{translation}</p><label>{t("languageNote")}<textarea value={translationNote} onChange={event => setTranslationNote(event.target.value.slice(0, 500))} rows={2} maxLength={500} placeholder={t("languageNotePlaceholder")} /></label><button type="button" className={s.secondary} onClick={saveLanguageMoment}>{t("saveLanguageMoment")}</button></div>}
        </div>}
      </aside>
    </div>

    <dialog ref={stopDialog} className={s.dialog} aria-labelledby="stop-heading" onCancel={() => { setShowStop(false); setThought(""); setCuriosity(""); setQuestionAnswer(""); }}>
      <header><h2 id="stop-heading">{t("pauseHere")}</h2><button onClick={() => { setShowStop(false); setThought(""); setCuriosity(""); setQuestionAnswer(""); }} aria-label={t("close")}>×</button></header>
      <p>{t("pauseTip")}</p>
      <form onSubmit={saveBookmark}>
        {selected.kind === "kindle" && <label>{t("currentLocation")} ({t("optional")})<input value={kindleLocation} onChange={event => setKindleLocation(event.target.value)} maxLength={40} placeholder={pageLocation || "Location 123"} /></label>}
        <label>{t("whatStayed")} <small>{t("optional")}</small><textarea value={thought} onChange={event => setThought(event.target.value)} rows={3} maxLength={500} placeholder={t("thoughtPlaceholder")} /></label>
        <button type="button" className={s.voiceThought} disabled={voiceBusy} onClick={() => recordVoice("thought")}>{recordingTarget === "thought" ? t("stopRecording") : voiceBusy ? t("transcribing") : t("speakThought")}</button>
        {bookmark?.curiosity && <details className={s.questionDisclosure}><summary>{t("answerLastQuestion")} <small>{t("optional")}</small></summary><p>{bookmark.curiosity}</p><label>{t("youAnswered")}<textarea value={questionAnswer} onChange={event => setQuestionAnswer(event.target.value)} rows={2} maxLength={500} placeholder={t("answerPlaceholder")} /></label><button type="button" className={s.voiceThought} disabled={voiceBusy} onClick={() => recordVoice("questionAnswer")}>{recordingTarget === "questionAnswer" ? t("stopRecording") : voiceBusy ? t("transcribing") : t("speakAnswer")}</button></details>}
        <details className={s.questionDisclosure}><summary>{t("leaveQuestion")} <small>{t("optional")}</small></summary><label>{t("yourQuestion")}<textarea value={curiosity} onChange={event => setCuriosity(event.target.value)} rows={2} maxLength={240} placeholder={t("questionPlaceholder")} /></label><button type="button" className={s.voiceThought} disabled={voiceBusy} onClick={() => recordVoice("curiosity")}>{recordingTarget === "curiosity" ? t("stopRecording") : voiceBusy ? t("transcribing") : t("speakQuestion")}</button></details>
        {error && <p role="alert">{error}</p>}
        <button className={s.primary}>{t("saveNextTime")}</button>
      </form>
    </dialog>

    <dialog ref={dialog} className={s.dialog} aria-labelledby="add-heading" onCancel={event => { if (busy) event.preventDefault(); else { setShowAdd(false); setError(""); } }} onClose={() => setFile(null)}>
      <header><h2 id="add-heading">{paperTargetId ? t("addPaperPage") : t("addToShelf")}</h2><button disabled={busy} onClick={() => { setShowAdd(false); setError(""); }} aria-label={t("close")}>×</button></header>
      <div className={s.tabs}>
        <button disabled={busy || Boolean(paperTargetId)} aria-pressed={addTab === "paste"} onClick={() => {setAddTab("paste"); setError(""); setFile(null);}}>{t("pasteText")}</button>
        <button disabled={busy || Boolean(paperTargetId)} aria-pressed={addTab === "upload"} onClick={() => {setAddTab("upload"); setError(""); setFile(null);}}>{t("upload")}</button>
        <button disabled={busy || Boolean(paperTargetId)} aria-pressed={addTab === "kindle"} onClick={() => {setAddTab("kindle"); setError(""); setFile(null);}}>{t("kindleHighlights")}</button>
        <button disabled={busy} aria-pressed={addTab === "paper"} onClick={() => {setAddTab("paper"); setError(""); setFile(null);}}>{t("paperBook")}</button>
      </div>
      <form onSubmit={addTab === "paste" ? addPasted : addTab === "kindle" ? importKindle : importFile}>
        {addTab !== "kindle" && !paperTargetId && <label>{t("title")} {addTab === "upload" && `(${t("optional")})`}<input value={title} onChange={event => setTitle(event.target.value)} maxLength={100} placeholder={addTab === "upload" ? t("fileNamePlaceholder") : t("titlePlaceholder")} /></label>}
        {addTab === "paste" ? <label>{t("yourPassage")}<textarea value={pastedText} onChange={event => setPastedText(event.target.value)} rows={7} maxLength={16000} placeholder={t("passagePlaceholder")} /></label> : <>
          <label>{addTab === "kindle" ? t("kindleFile") : addTab === "paper" ? t("paperPhotoOptional") : t("uploadFormats")}<input key={`${addTab}-${String(showAdd)}`} type="file" accept={addTab === "kindle" ? ".txt,text/plain" : addTab === "paper" ? ".png,.jpg,.jpeg,image/png,image/jpeg" : ".epub,.pdf,.png,.jpg,.jpeg,.txt,application/epub+zip,application/pdf,image/png,image/jpeg,text/plain"} capture={addTab === "paper" ? "environment" : undefined} onChange={event => setFile(event.target.files?.[0] || null)} /></label>
          {addTab === "paper" && file && <label>{t("pageNumber")} ({t("optional")})<input type="text" inputMode="numeric" maxLength={12} value={paperPageNumber} onChange={event => setPaperPageNumber(event.target.value)} placeholder="42" /></label>}
          {addTab === "paper" && !paperTargetId && <label>{t("totalPages")} ({t("optional")})<input type="number" min={1} max={10000} value={paperTotalPages} onChange={event => setPaperTotalPages(event.target.value)} placeholder="300" /></label>}
          {addTab !== "kindle" && (addTab !== "paper" || file) && <label>{t("uploadLanguage")}<select value={language} onChange={event => setLanguage(event.target.value)}>{languages.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>}
          <p>{t(addTab === "kindle" ? "kindleImportTip" : addTab === "paper" ? "paperPageTip" : "uploadTip")}</p>
        </>}
        {error && showAdd && <p role="alert">{error}</p>}
        <button disabled={busy || (addTab !== "paste" && addTab !== "paper" && !file) || (addTab === "paper" && !file && (!title.trim() || Boolean(paperTargetId)))} className={s.primary}>{busy ? t("adding") : t("add")}</button>
        {importStatus && <p role="status">{importStatus}</p>}
      </form>
    </dialog>
  </main>;
}
