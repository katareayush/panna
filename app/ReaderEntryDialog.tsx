"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { UiKey } from "../lib/ui-copy";
import s from "./reader-entry-dialog.module.css";

export default function ReaderEntryDialog({ open, onClose, onSignIn, t }: {
  open: boolean;
  onClose: () => void;
  onSignIn?: () => void;
  t: (key: UiKey) => string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return <dialog ref={dialog} onClose={onClose} aria-labelledby="reader-entry-title" className={s.dialog}>
    <button type="button" className={s.close} aria-label={t("close")} onClick={onClose}>×</button>
    <span className={s.eyebrow}>{t("homeOpen")}</span>
    <h2 id="reader-entry-title">{t("readerChoiceTitle")}</h2>
    <p>{t("readerChoiceTip")}</p>
    <div className={s.choices}>
      {onSignIn
        ? <button type="button" className={s.signIn} onClick={() => { onClose(); onSignIn(); }}>{t("authSignIn")}</button>
        : <Link href="/auth" className={s.signIn}>{t("authSignIn")}</Link>}
      <Link href="/read" className={s.guest}>{t("readerChoiceGuest")}</Link>
    </div>
  </dialog>;
}
