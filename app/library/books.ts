export type Genre = "Adventure" | "Fantasy" | "Mystery" | "Romance" | "Science fiction" | "Short reads";

export type FreeBook = {
  id: number;
  title: string;
  author: string;
  genres: Genre[];
  invitation: string;
  length: "Short" | "Medium" | "Long";
};

// Link to each source record so readers can choose its online edition or EPUB.
// These are original English works by authors who died more than 70 years ago.
export const freeBooks: FreeBook[] = [
  { id: 11, title: "Alice’s Adventures in Wonderland", author: "Lewis Carroll", genres: ["Fantasy", "Adventure", "Short reads"], invitation: "Follow a curious rabbit into a world that keeps changing its rules.", length: "Short" },
  { id: 1661, title: "The Adventures of Sherlock Holmes", author: "Arthur Conan Doyle", genres: ["Mystery", "Short reads"], invitation: "Begin with one self-contained case and a small clue to notice.", length: "Medium" },
  { id: 35, title: "The Time Machine", author: "H. G. Wells", genres: ["Science fiction", "Adventure", "Short reads"], invitation: "A compact journey to a distant future, full of questions to bring back.", length: "Short" },
  { id: 46, title: "A Christmas Carol", author: "Charles Dickens", genres: ["Fantasy", "Short reads"], invitation: "A brief ghost story about what it takes to change.", length: "Short" },
  { id: 1342, title: "Pride and Prejudice", author: "Jane Austen", genres: ["Romance"], invitation: "Meet Elizabeth Bennet and begin with a conversation full of first impressions.", length: "Long" },
  { id: 84, title: "Frankenstein", author: "Mary Shelley", genres: ["Science fiction", "Fantasy"], invitation: "A creator’s ambition opens a story about responsibility and belonging.", length: "Medium" },
  { id: 174, title: "The Picture of Dorian Gray", author: "Oscar Wilde", genres: ["Fantasy", "Mystery"], invitation: "A portrait and a wish set a dark question in motion.", length: "Medium" },
  { id: 2701, title: "Moby Dick", author: "Herman Melville", genres: ["Adventure"], invitation: "Board the Pequod with Ishmael for a long voyage at sea.", length: "Long" },
];

export const genres: Array<"All" | Genre> = ["All", "Short reads", "Adventure", "Fantasy", "Mystery", "Romance", "Science fiction"];

export function sourceUrl(id: number) { return `https://www.gutenberg.org/ebooks/${id}`; }
