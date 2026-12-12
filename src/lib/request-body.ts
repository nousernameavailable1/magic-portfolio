// Bound the actual stream as well as Content-Length, which may be absent.
export async function readObject(
  request: Request,
  limit = 4096,
): Promise<Record<string, unknown> | Response> {
  const invalid = () =>
    Response.json({ message: "Invalid request.", error: "Invalid request." }, { status: 400 });
  const tooLarge = () =>
    Response.json({ message: "Request too large.", error: "Request too large." }, { status: 413 });
  if (Number(request.headers.get("content-length")) > limit) return tooLarge();
  if (
    !request.body ||
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
  )
    return invalid();
  const reader = request.body.getReader();
  try {
    const bytes = new Uint8Array(limit);
    let length = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (length + value.length > limit) {
        await reader.cancel();
        return tooLarge();
      }
      bytes.set(value, length);
      length += value.length;
    }
    const body = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length)),
    );
    return body && typeof body === "object" && !Array.isArray(body) ? body : invalid();
  } catch {
    return invalid();
  } finally {
    reader.releaseLock();
  }
}
