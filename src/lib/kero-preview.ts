export type KeroFile = { path: string; content: string };

/** Marker the generated site uses wherever the user's own icon goes. */
export const ICON_MARKER = "{{KERO_ICON}}";

/** Plain cube icon used when the user did not upload their own. */
export const DEFAULT_ICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#2f55d4"/><path d="M32 14 48 23v18L32 50 16 41V23z" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/><path d="M16 23l16 9 16-9M32 32v18" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/></svg>',
  );

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function insertBefore(doc: string, tag: string, content: string, fallback: "start" | "end") {
  const index = doc.toLowerCase().lastIndexOf(tag);
  if (index === -1) return fallback === "start" ? content + doc : doc + content;
  return doc.slice(0, index) + content + doc.slice(index);
}

function insertAfterHeadOpen(doc: string, content: string) {
  const match = /<head[^>]*>/i.exec(doc);
  if (!match) return content + doc;
  const end = match.index + match[0].length;
  return doc.slice(0, end) + content + doc.slice(end);
}

function safeScript(code: string) {
  return code.replace(/<\/script/gi, "<\\/script");
}

/**
 * Turn the files Kero wrote into one HTML document for the preview frame:
 * local CSS/JS files are inlined, the icon marker is replaced and the user's
 * secrets are exposed as window.KERO_SECRETS.
 */
export function buildPreviewDoc(
  files: KeroFile[],
  options: { iconDataUrl?: string | null; secrets?: Record<string, string> } = {},
): string {
  const page = files.find((f) => f.path === "index.html") ?? files.find((f) => f.path.endsWith(".html"));
  if (!page) return "";

  let doc = page.content;
  const pendingCss: KeroFile[] = [];
  const pendingJs: KeroFile[] = [];

  for (const file of files) {
    const path = escapeRegex(file.path);
    if (file.path.endsWith(".css")) {
      const pattern = `<link[^>]*href=["'](?:\\./)?${path}["'][^>]*>`;
      if (new RegExp(pattern, "i").test(doc)) {
        doc = doc.replace(new RegExp(pattern, "gi"), () => `<style>\n${file.content}\n</style>`);
      } else {
        pendingCss.push(file);
      }
    } else if (file.path.endsWith(".js")) {
      const pattern = `<script[^>]*src=["'](?:\\./)?${path}["'][^>]*>\\s*</script>`;
      if (new RegExp(pattern, "i").test(doc)) {
        doc = doc.replace(new RegExp(pattern, "gi"), () => `<script>\n${safeScript(file.content)}\n</script>`);
      } else {
        pendingJs.push(file);
      }
    }
  }

  if (pendingCss.length) {
    doc = insertBefore(doc, "</head>", pendingCss.map((f) => `<style>\n${f.content}\n</style>`).join("\n"), "start");
  }
  if (pendingJs.length) {
    doc = insertBefore(
      doc,
      "</body>",
      pendingJs.map((f) => `<script>\n${safeScript(f.content)}\n</script>`).join("\n"),
      "end",
    );
  }

  doc = doc.split(ICON_MARKER).join(options.iconDataUrl || DEFAULT_ICON);

  const secrets = JSON.stringify(options.secrets ?? {}).replace(/</g, "\\u003c");
  doc = insertAfterHeadOpen(doc, `<script>window.KERO_SECRETS=${secrets};</script>`);

  return doc;
}
