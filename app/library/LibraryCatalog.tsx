"use client";

import { useMemo, useState } from "react";
import Brand from "../Brand";
import { freeBooks, genres, sourceUrl, type Genre } from "./books";
import s from "./library.module.css";

export default function LibraryCatalog() {
  const [genre, setGenre] = useState<"All" | Genre>("All");
  const [query, setQuery] = useState("");
  const visible = useMemo(() => freeBooks.filter(book => {
    const matchesGenre = genre === "All" || book.genres.includes(genre);
    const search = query.trim().toLocaleLowerCase();
    return matchesGenre && (!search || `${book.title} ${book.author} ${book.genres.join(" ")}`.toLocaleLowerCase().includes(search));
  }), [genre, query]);

  return <div className={s.page}>
    <header className={s.header}>
      <Brand className={s.brand} />
      <nav aria-label="Library navigation"><a href="/">Home</a><a href="/read">My shelf</a></nav>
    </header>
    <main className={s.main}>
      <section className={s.intro}>
        <span className={s.eyebrow}>A place to begin</span>
        <h1>Find your next<br/><em>first page.</em></h1>
        <p>Explore a small collection of free classics by genre. Pick a short read to build a habit, or choose a longer book to settle into.</p>
        <div className={s.starter}><span>Not sure where to start?</span><a href="#books" onClick={() => { setGenre("Short reads"); setQuery(""); }}>Show me short reads ↓</a></div>
      </section>

      <section className={s.catalog} id="books" aria-label="Free book catalog">
        <div className={s.catalogHeading}><div><span className={s.eyebrow}>The open shelf</span><h2>Browse free books</h2></div><label className={s.search}>Search titles or authors<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try Austen or mystery" /></label></div>
        <div className={s.filters} aria-label="Filter by genre">{genres.map(item => <button key={item} type="button" aria-pressed={genre === item} onClick={() => setGenre(item)}>{item}</button>)}</div>
        <p className={s.count} role="status">{visible.length} {visible.length === 1 ? "book" : "books"}</p>
        {visible.length ? <div className={s.grid}>{visible.map((book, index) => <article className={s.book} key={book.id}>
          <div className={s.bookTop}><span className={s.number}>{String(index + 1).padStart(2, "0")}</span><span className={s.length}>{book.length} read</span></div>
          <div><h3>{book.title}</h3><p className={s.author}>by {book.author}</p><p className={s.invitation}>{book.invitation}</p></div>
          <div className={s.bookBottom}><div className={s.tags}>{book.genres.map(tag => <span key={tag}>{tag}</span>)}</div><a href={sourceUrl(book.id)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${book.title} at Project Gutenberg`}>Read free at Project Gutenberg ↗</a></div>
        </article>)}</div> : <div className={s.empty}>No books match yet. Try another genre or search.</div>}
      </section>

      <section className={s.how} aria-label="How to read with Panna"><div><span className={s.eyebrow}>Make it yours</span><h2>Bring a book into Panna</h2><p>Open its Project Gutenberg page, download the free EPUB, then add that file to your Panna shelf. You can save your place and return to it here.</p><a href="/read?add=upload">Add an EPUB to my shelf →</a></div><ol><li>Choose a book above.</li><li>Download its EPUB from Project Gutenberg.</li><li>Upload the EPUB in Panna and start reading.</li></ol></section>
      <p className={s.sourceNote}>Books link to their original <a href="https://www.gutenberg.org/" target="_blank" rel="noopener noreferrer">Project Gutenberg</a> records, where reading and downloads are free. These older original works are selected for public domain status in the United States. If you are outside the US, <a href="https://www.gutenberg.org/policy/terms_of_use" target="_blank" rel="noopener noreferrer">check your local copyright rules</a> before downloading. Panna does not host these editions.</p>
    </main>
  </div>;
}
