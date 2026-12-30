"use client";

import { useEffect, useState } from "react";
import { accent } from "./fonts";
import SarvamCredit from "./SarvamCredit";
import Brand from "./Brand";
import BookIntro from "./BookIntro";
import LanguagePicker from "./LanguagePicker";
import ReaderEntryDialog from "./ReaderEntryDialog";
import Sample from "./Sample";
import s from "./page.module.css";
import { productLanguages, uiCopy, uiCopyVersion, type UiKey } from "../lib/ui-copy";

const steps: Array<[UiKey, UiKey]> = [["homeBring", "homeBringText"], ["homeTalk", "homeTalkText"], ["homeReturn", "homeReturnText"]];

const questions: Array<[UiKey, UiKey]> = [["faqAccountQ", "faqAccountA"], ["faqUploadQ", "faqUploadA"], ["faqLanguageQ", "faqLanguageA"], ["faqSarvamQ", "faqSarvamA"], ["faqStorageQ", "faqStorageA"]];

function Arrow() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>;
}

export default function Home() {
  const [language, setLanguage] = useState("en-IN");
  const [copy, setCopy] = useState<Partial<Record<UiKey, string>>>({});
  const [readerChoiceOpen, setReaderChoiceOpen] = useState(false);
  const t = (key: UiKey) => copy[key] || uiCopy[key];

  useEffect(() => {
    try {
      const preferred = localStorage.getItem("panna:language");
      if (productLanguages.some(item => item[0] === preferred)) setLanguage(preferred!);
    } catch { /* Start in English. */ }
  }, []);

  useEffect(() => {
    if (language === "en-IN") { setCopy({}); return; }
    setCopy({});
    const cacheKey = `panna:ui:${language}:v${uiCopyVersion}`;
    try { const cached = localStorage.getItem(cacheKey); if (cached) { setCopy(JSON.parse(cached)); return; } } catch { /* Fetch fresh copy. */ }
    let cancelled = false;
    fetch("/api/localize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language }) })
      .then(async response => { if (!response.ok) throw new Error(); return response.json() as Promise<{ copy: Partial<Record<UiKey, string>> }>; })
      .then(result => { if (!cancelled) { setCopy(result.copy); try { localStorage.setItem(cacheKey, JSON.stringify(result.copy)); } catch { /* Keep it for this session. */ } } })
      .catch(() => { if (!cancelled) setCopy({}); });
    return () => { cancelled = true; };
  }, [language]);

  function chooseLanguage(value: string) {
    setLanguage(value);
    try { localStorage.setItem("panna:language", value); } catch { /* Keep it for this session. */ }
  }

  return <div className={s.page} lang={language.split("-")[0]}>
    <header className={s.header}>
      <Brand className={s.brand} />
      <nav aria-label="Main">
        <a href="#how">{t("homeHow")}</a>
        <a href="#sample">{t("homeSample")}</a>
        <a href="/library">{t("freeLibrary")}</a>
        <a href="#faq">{t("homeFaq")}</a>
      </nav>
      <LanguagePicker value={language} onChange={chooseLanguage} label={t("languageLabel")} />
      <button type="button" className={s.open} onClick={() => setReaderChoiceOpen(true)}>{t("homeOpen")}</button>
    </header>
    <main>
      <section className={s.hero}>
        <div className={s.heroCopy}>
          <span className={s.eyebrow}><span className={s.eyebrowDot} />{t("homeHeroEyebrow")}</span>
          <h1>{t("homeReadDeeply")}<br/><em className={accent.className}>{t("homeRemember")}</em></h1>
          <p>{t("homeIntro")}</p>
          <div className={s.actions}>
            <button type="button" className={s.primary} onClick={() => setReaderChoiceOpen(true)}>{t("homeStart")} <Arrow /></button>
            <a href="/library">{t("freeLibrary")} <Arrow /></a>
            <a href="#how">{t("homeHow")} <span><Arrow /></span></a>
          </div>
          <div className={s.heroPoints}>
            <div><span>01</span><p><strong>{t("homeHeroPointRead")}</strong><small>{t("homeHeroPointReadDetail")}</small></p></div>
            <div><span>02</span><p><strong>{t("homeHeroPointSave")}</strong><small>{t("homeHeroPointSaveDetail")}</small></p></div>
            <div><span>03</span><p><strong>{t("homeHeroPointReturn")}</strong><small>{t("homeHeroPointReturnDetail")}</small></p></div>
          </div>
          <SarvamCredit className={s.credit} />
        </div>
        <div className={s.heroVisual}><BookIntro alt={t("homeHeroArtAlt")} /><div className={s.formatTag}>{t("homeHeroFormats")}</div></div>
      </section>
      <section className={s.steps} id="how" aria-label="How it works">
        {steps.map(([title, text], index) => <article key={title}>
          <div className={s.icon} style={{backgroundPosition: (index * 50) + "% center"}} />
          <h2>{t(title)}</h2>
          <p>{t(text)}</p>
        </article>)}
      </section>
      <Sample heading={t("sampleHeading")} live={t("sampleLive")} />
      <section id="faq" className={s.faq}>
        <h2>{t("homeQuestions")}</h2>
        <div>{questions.map(([question, answer]) => <details key={question}>
          <summary>{t(question)}</summary><p>{t(answer)}</p>
        </details>)}</div>
      </section>
    </main>
    <footer className={s.footer}><Brand className={s.brand} /><button type="button" className={s.footerStart} onClick={() => setReaderChoiceOpen(true)}>{t("homeStart")} <Arrow /></button></footer>
    <ReaderEntryDialog open={readerChoiceOpen} onClose={() => setReaderChoiceOpen(false)} t={t} />
  </div>;
}
