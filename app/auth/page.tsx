"use client";

import { useEffect, useState, type FormEvent } from "react";
import Brand from "../Brand";
import LanguagePicker from "../LanguagePicker";
import ReaderEntryDialog from "../ReaderEntryDialog";
import { authClient } from "../../lib/auth/client";
import { productLanguages, uiCopy, uiCopyVersion, type UiKey } from "../../lib/ui-copy";
import s from "./auth.module.css";

type Mode = "signIn" | "signUp" | "verify" | "recover" | "reset";

export default function AccountPage() {
  const [mode, setMode] = useState<Mode>("signIn");
  const [language, setLanguage] = useState("en-IN");
  const [copy, setCopy] = useState<Partial<Record<UiKey, string>>>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [readerChoiceOpen, setReaderChoiceOpen] = useState(false);
  const t = (key: UiKey) => copy[key] || uiCopy[key];
  const authError = (code?: string) => code === "INVALID_EMAIL_OR_PASSWORD" ? t("authInvalidCredentials") : t("authFailed");

  useEffect(() => {
    const preferred = localStorage.getItem("panna:language");
    if (preferred && productLanguages.some(item => item[0] === preferred)) setLanguage(preferred);
  }, []);

  useEffect(() => {
    if (language === "en-IN") { setCopy({}); return; }
    const key = `panna:ui:${language}:v${uiCopyVersion}`;
    try {
      const cached = localStorage.getItem(key);
      if (cached) { setCopy(JSON.parse(cached)); return; }
    } catch { /* Request a fresh translation. */ }
    let active = true;
    fetch("/api/localize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language }) })
      .then(response => response.json())
      .then(result => { if (active && result.copy) { setCopy(result.copy); localStorage.setItem(key, JSON.stringify(result.copy)); } })
      .catch(() => { if (active) setCopy({}); });
    return () => { active = false; };
  }, [language]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signUp") {
        const result = await authClient.signUp.email({ email, password, name });
        if (result.error) throw new Error(authError(result.error.code));
        setPassword(""); setMode("verify"); setNotice(t("authVerifyTip"));
      } else if (mode === "signIn") {
        const result = await authClient.signIn.email({ email, password });
        if (result.error?.code === "EMAIL_NOT_VERIFIED") { setPassword(""); setMode("verify"); setNotice(t("authVerifyTip")); return; }
        if (result.error) throw new Error(authError(result.error.code));
        window.location.assign("/read");
      } else if (mode === "verify") {
        const result = await authClient.emailOtp.verifyEmail({ email, otp: code });
        if (result.error) throw new Error(t("authInvalidCode"));
        setCode(""); setMode("signIn"); setNotice(t("authVerifyDone"));
      } else if (mode === "recover") {
        const result = await authClient.emailOtp.sendVerificationOtp({ email, type: "forget-password" });
        if (result.error) throw new Error(authError(result.error.code));
        setMode("reset"); setNotice(t("authCodeSent"));
      } else {
        const result = await authClient.emailOtp.resetPassword({ email, otp: code, password });
        if (result.error) throw new Error(authError(result.error.code));
        setPassword(""); setCode(""); setMode("signIn"); setNotice(t("authResetDone"));
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("authFailed")); }
    finally { setBusy(false); }
  }

  async function resendVerification() {
    if (!email || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
      if (result.error) throw new Error(authError(result.error.code));
      setNotice(t("authVerificationSent"));
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("authFailed")); }
    finally { setBusy(false); }
  }

  function switchMode(next: Mode) { setMode(next); setError(""); setNotice(""); setPassword(""); setCode(""); }
  function chooseLanguage(next: string) { setLanguage(next); localStorage.setItem("panna:language", next); }

  return <main className={s.page} lang={language.split("-")[0]}>
    <header className={s.header}><Brand className={s.brand} /><LanguagePicker value={language} onChange={chooseLanguage} label={t("languageLabel")} /></header>
    <section className={s.card}>
      <span className={s.eyebrow}>{t("shelf")}</span>
      <h1>{t(mode === "signIn" ? "authSignIn" : mode === "signUp" ? "authSignUp" : mode === "verify" ? "authVerify" : mode === "recover" ? "authRecover" : "authReset")}</h1>
      <p>{t(mode === "signUp" ? "authSignUpTip" : mode === "signIn" ? "authSignInTip" : mode === "verify" ? "authVerifyTip" : "authRecoverTip")}</p>
      <form onSubmit={event => void submit(event)}>
        {mode === "signUp" && <label>{t("authName")}<input value={name} onChange={event => setName(event.target.value)} autoComplete="name" required maxLength={80} /></label>}
        <label>{t("authEmail")}<input id="auth-email" type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required /></label>
        {(mode === "reset" || mode === "verify") && <label>{t("authCode")}<input value={code} onChange={event => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" required /></label>}
        {mode !== "recover" && mode !== "verify" && <label>{mode === "reset" ? t("authNewPassword") : t("authPassword")}<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === "signIn" ? "current-password" : "new-password"} minLength={8} required /></label>}
        {error && <p className={s.error} role="alert">{error}</p>}
        {notice && <p className={s.notice} role="status">{notice}</p>}
        <button className={s.submit} disabled={busy}>{busy ? t("authWorking") : t(mode === "signIn" ? "authSignIn" : mode === "signUp" ? "authSignUp" : mode === "verify" ? "authVerify" : mode === "recover" ? "authSendCode" : "authReset")}</button>
      </form>
      <nav className={s.switch} aria-label={t("authOptions")}>
        {mode !== "signIn" && <button onClick={() => switchMode("signIn")}>{t("authSignIn")}</button>}
        {mode !== "signUp" && <button onClick={() => switchMode("signUp")}>{t("authSignUp")}</button>}
        {mode === "verify" && <button disabled={busy || !email} onClick={() => void resendVerification()}>{t("authResendCode")}</button>}
        {mode === "signIn" && <button onClick={() => switchMode("recover")}>{t("authForgot")}</button>}
      </nav>
      <div className={s.readerEntryWrap}>
        <button type="button" className={s.readerEntry} onClick={() => setReaderChoiceOpen(true)}>{t("homeOpen")}</button>
      </div>
    </section>
    <ReaderEntryDialog open={readerChoiceOpen} onClose={() => setReaderChoiceOpen(false)} onSignIn={() => { switchMode("signIn"); document.getElementById("auth-email")?.focus(); }} t={t} />
  </main>;
}
