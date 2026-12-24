"use client";

import { useState } from "react";
import s from "./page.module.css";

const examples = [
  ["English", "What does this line mean?", "Getting lost can lead you somewhere you wouldn’t have thought to go. The girl remembers that possibility long after she forgets the ending."],
  ["हिन्दी", "इस पंक्ति का क्या मतलब है?", "कभी-कभी रास्ता भटकने पर हमें ऐसी राह मिल जाती है जिसके बारे में हमने सोचा भी नहीं था। बच्ची कहानी का अंत भूल गई, पर ये बात उसे याद रही।"],
  ["Hinglish", "Is line ka kya matlab hai?", "Kabhi kabhi raasta bhatakne se ek nayi raah mil jaati hai. Bachchi kahaani ka end bhool gayi, par ye baat usse yaad rahi."],
];

export default function Sample() {
  const [index, setIndex] = useState(0);
  const [, question, answer] = examples[index];
  return <section className={s.sample} id="sample" aria-label="Sample conversation">
    <div>
      <h2>One line, three languages.</h2>
      <blockquote>“Losing your way and finding a new path can sometimes be the same thing.”</blockquote>
      <cite>The shop after the rain · Panna original</cite>
      <figure className={s.demo}>
        <div className={s.poster} aria-hidden="true">
          <svg viewBox="0 0 32 32" width="32" height="32">
            <circle cx="16" cy="16" r="16" fill="#fffcf6" />
            <path d="M13 10v12l10-6z" fill="currentColor" />
          </svg>
        </div>
        <figcaption>Video demo<small>Coming soon</small></figcaption>
      </figure>
    </div>
    <div className={s.conversation}>
      <div className={s.languages}>{examples.map(([name], i) =>
        <button key={name} aria-pressed={index === i} onClick={() => setIndex(i)}>{name}</button>
      )}</div>
      <div key={index} aria-live="polite" lang={["en", "hi", "hi-Latn"][index]}>
        <h3>{question}</h3>
        <p>{answer}</p>
      </div>
    </div>
  </section>;
}
