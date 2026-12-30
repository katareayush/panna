import type { Metadata } from "next";
import LibraryCatalog from "./LibraryCatalog";

export const metadata: Metadata = {
  title: "Free books by genre | Panna",
  description: "Find a legal, free classic to start reading. Browse a small curated collection by genre and open the source at Project Gutenberg.",
};

export default function LibraryPage() { return <LibraryCatalog />; }
