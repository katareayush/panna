"use client";

import { useEffect, useRef } from "react";
import { productLanguages } from "../lib/ui-copy";
import s from "./language-picker.module.css";

export default function LanguagePicker({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const details = useRef<HTMLDetailsElement>(null);
  const selected = productLanguages.find(([code]) => code === value)?.[1] || "English";

  useEffect(() => {
    function closeOnOutside(event: PointerEvent) {
      if (details.current && !details.current.contains(event.target as Node)) details.current.open = false;
    }
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, []);

  return <details className={s.picker} ref={details}>
    <summary aria-label={`${label}: ${selected}`}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c-3 3-3 15 0 18m0-18c3 3 3 15 0 18" /></svg>
      <span>{selected}</span><svg className={s.chevron} width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
    </summary>
    <div className={s.menu}>
      <strong>{label}</strong>
      <div className={s.grid}>{productLanguages.map(([code, name]) => <button key={code} type="button" aria-current={value === code} onClick={() => { onChange(code); details.current!.open = false; }}>
        <span>{name}</span><small>{new Intl.DisplayNames(["en"], { type: "language" }).of(code.split("-")[0])}</small>
      </button>)}</div>
    </div>
  </details>;
}
