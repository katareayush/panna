import Image from "next/image";

export default function SarvamCredit({ className }: { className: string }) {
  return <a className={className} href="https://www.sarvam.ai/" target="_blank" rel="noreferrer">
    Powered by
    <Image src="/images/sarvam-logo.svg" alt="" width={21} height={21} />
    <Image src="/images/sarvam-wordmark.svg" alt="Sarvam" width={76} height={12} />
  </a>;
}
