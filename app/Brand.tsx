import Link from "next/link";

export default function Brand({ className }: { className: string }) {
  return <Link href="/" className={className}>
    <svg width="38" height="34" viewBox="0 0 38 34" fill="currentColor" aria-hidden="true">
      <path d="M18 30C14 26 7 24 1 24V6Q10 6 18 12ZM20 30Q26 24 37 24V6Q27 6 20 12Z"/>
      <path d="M18 10Q14 7 7 5V1Q14 2 18 7ZM20 10Q24 7 31 5V1Q24 2 20 7Z"/>
    </svg>Panna
  </Link>;
}
