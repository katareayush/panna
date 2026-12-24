import { Cormorant_Garamond } from "next/font/google";
import SarvamCredit from "./SarvamCredit";
import Brand from "./Brand";
import BookIntro from "./BookIntro";
import Link from "next/link";
import Sample from "./Sample";
import s from "./page.module.css";

const accent = Cormorant_Garamond({
  subsets: ["latin"],
  weight: "500",
  style: "italic",
  display: "swap",
});

const steps = [
  ["Bring a page", "Paste text, upload a PDF or photo, or choose a story."],
  ["Talk it through", "Ask in Hindi, English, or a mix of both."],
  ["Test your memory", "Revisit key ideas with recall cards."],
];

const questions = [
  ["Do I need an account?", "No. Open the reader and start with a story or add your own text."],
  ["What can I upload?", "You can import a short PDF, a JPG, or a PNG. You can also paste text directly into the reader."],
  ["Can I switch languages as I read?", "Yes. You can read an English passage and ask about it in Hindi, Hinglish, or another Indian language."],
  ["Where does my reading go?", "This browser saves your shelf, progress, conversations, and recall cards. Clearing site data removes them. Panna sends uploads to Sarvam AI to extract text and uses Sarvam AI to discuss passages and create cards."],
];

function Arrow() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>;
}

export default function Home() {
  return <div className={s.page}>
    <header className={s.header}>
      <Brand className={s.brand} />
      <nav aria-label="Main">
        <a href="#how">How it works</a>
        <a href="#sample">Try a sample</a>
        <a href="#faq">FAQ</a>
      </nav>
      <Link className={s.open} href="/read">Open reader <Arrow /></Link>
    </header>
    <main>
      <section className={s.hero}>
        <div>
          <h1>Read deeply.<br/><em className={accent.className}>Remember more.</em></h1>
          <p>Read a page. Ask Panna about it in your language. See what sticks.</p>
          <div className={s.actions}>
            <Link href="/read" className={s.primary}>Start reading <Arrow /></Link>
            <a href="#sample">Try a sample <span><Arrow /></span></a>
          </div>
          <SarvamCredit className={s.credit} />
        </div>
        <BookIntro />
      </section>
      <section className={s.steps} id="how" aria-label="How it works">
        {steps.map(([title, text], index) => <article key={title}>
          <div className={s.icon} style={{backgroundPosition: (index * 50) + "% center"}} />
          <h2>{title}</h2>
          <p>{text}</p>
        </article>)}
      </section>
      <Sample />
      <section id="faq" className={s.faq}>
        <h2>Common questions</h2>
        <div>{questions.map(([question, answer]) => <details key={question}>
          <summary>{question}</summary><p>{answer}</p>
        </details>)}</div>
      </section>
    </main>
    <footer className={s.footer}><Brand className={s.brand} /><Link href="/read">Start reading <Arrow /></Link></footer>
  </div>;
}
