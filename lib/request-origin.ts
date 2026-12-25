export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === (process.env.PANNA_PUBLIC_ORIGIN || new URL(request.url).origin);
}
