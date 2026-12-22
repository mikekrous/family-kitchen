// Builds requests for Gemini's Interactions API and reads the replies. No Google calls here.

export interface GeminiAsk {
  model: string;
  text: string;
  /** JSON Schema for the answer. Free text is never accepted. */
  schema: object;
  image?: { data: string; mimeType: string };
}

export type GeminiReply =
  | { ok: true; data: unknown; tokens: { input: number; output: number; thinking: number } }
  | { ok: false; code: "NO_CREDIT" | "BUSY" | "REFUSED" | "BAD_REPLY"; retryable: boolean; detail: string };

export function buildGeminiRequest({ model, text, schema, image }: GeminiAsk) {
  return {
    model,
    // Google keeps requests for 55 days unless told not to.
    store: false as const,
    input: [
      { type: "text", text },
      ...(image ? [{ type: "image", data: image.data, mime_type: image.mimeType }] : []),
    ],
    response_format: { type: "text", mime_type: "application/json", schema },
  };
}

interface RawReply {
  status?: string;
  error?: { message?: string };
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
  usage?: { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function readGeminiReply(httpStatus: number, body: string): GeminiReply {
  const raw = parse(body) as RawReply | null | undefined;
  if (httpStatus !== 200) {
    const detail = raw?.error?.message ?? "";
    if (httpStatus === 402) return { ok: false, code: "NO_CREDIT", retryable: false, detail };
    const busy = httpStatus === 429 || httpStatus >= 500;
    return { ok: false, code: busy ? "BUSY" : "REFUSED", retryable: busy, detail };
  }
  const bad = (detail: string): GeminiReply => ({ ok: false, code: "BAD_REPLY", retryable: true, detail });
  if (raw?.status !== "completed") return bad(`status ${raw?.status}`);
  const text = (raw.steps ?? [])
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("");
  const data = parse(text);
  if (data === undefined) return bad("the answer was not JSON");
  return {
    ok: true,
    data,
    tokens: {
      input: raw.usage?.total_input_tokens ?? 0,
      output: raw.usage?.total_output_tokens ?? 0,
      thinking: raw.usage?.total_thought_tokens ?? 0,
    },
  };
}
