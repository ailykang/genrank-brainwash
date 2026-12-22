import { topics } from "@/lib/quiz";
import { lookupCustomChoice } from "@/lib/data";

const MAX_BODY_BYTES = 1024;

function allowedOrigins(req: Request) {
  const origins = new Set<string>();
  try {
    origins.add(new URL(req.url).origin);
  } catch {}
  const host = (
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();
  if (host && /^[a-z0-9.-]+(?::\d+)?$/i.test(host)) {
    const proto = (req.headers.get("x-forwarded-proto") || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    if (proto === "http" || proto === "https") {
      origins.add(proto + "://" + host);
    } else {
      origins.add("https://" + host);
      origins.add("http://" + host);
    }
  }
  return origins;
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ct = (req.headers.get("content-type") || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!origin || !allowedOrigins(req).has(origin) || ct !== "application/json") {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  if (!process.env.GENRANK_API_KEY?.trim()) {
    return Response.json({ error: "configuration" }, { status: 503 });
  }

  const cl = req.headers.get("content-length");
  if (cl !== null && (!/^\d+$/.test(cl.trim()) || Number(cl) > MAX_BODY_BYTES)) {
    return Response.json({ error: "too_large" }, { status: 413 });
  }

  const raw = await req.text().catch(() => null);
  if (raw === null) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json({ error: "too_large" }, { status: 413 });
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(raw);
  } catch {
    body = null;
  }

  const category = typeof body?.category === "string" ? body.category : "";
  const query = typeof body?.query === "string" ? body.query.trim() : "";

  if (
    !topics.some(([key]) => key === category) ||
    !query ||
    query.length > 60 ||
    /[\x00-\x1f]/.test(query)
  ) {
    return Response.json({ error: "invalid_input" }, { status: 400 });
  }

  try {
    const result = await lookupCustomChoice(category, query);
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "provider";
    const status = msg === "quota" ? 429 : 502;
    return Response.json({ error: msg }, { status });
  }
}
