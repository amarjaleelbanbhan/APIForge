/**
 * Triggers a browser download of text content. Content is checked before the
 * download starts so an empty or malformed artifact is never saved silently.
 */
export function downloadText(fileName: string, content: string, mimeType: string): { ok: true } | { ok: false; error: string } {
  if (typeof content !== "string" || content.length === 0) return { ok: false, error: "Nothing to download: the artifact is empty." };
  if (mimeType.includes("json")) {
    try {
      JSON.parse(content);
    } catch {
      return { ok: false, error: "Refusing to download: the JSON artifact is not valid JSON." };
    }
  }
  const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, "_") || "artifact.txt";
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return { ok: true };
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
