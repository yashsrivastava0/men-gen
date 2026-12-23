/** Saves text as a file on the person's computer. Nothing leaves the browser. */
export function saveText(name: string, text: string, type = "text/plain"): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // the browser has taken the file by the next task; Safari needs a moment longer
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** "Sunrise Yoga" is "sunrise-yoga"; letters of any script stay, everything else is a hyphen. */
export function fileName(text: string, fallback = "app"): string {
  const name = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return name || fallback;
}
