import type { KeroFile } from "./kero-preview";

export type TouchKind = "search" | "code" | "read" | "browse";
export type KeroTouch = { kind: TouchKind; name: string; detail: string };
export type TouchNames = Record<TouchKind, string>;

/** Final-touch steps, taken only from what the generated files really contain. */
export function deriveTouches(files: KeroFile[], names: Partial<TouchNames> = {}): KeroTouch[] {
  const n: TouchNames = {
    search: names.search?.trim() || "Buscar",
    code: names.code?.trim() || "Editar",
    read: names.read?.trim() || "Leer",
    browse: names.browse?.trim() || "Navegar",
  };
  const all = files.map((f) => f.content).join("\n");
  const touches: KeroTouch[] = [{ kind: "read", name: n.read, detail: "Revisó el plan y las instrucciones de la web" }];

  const photos = [...new Set([...all.matchAll(/loremflickr\.com\/\d+\/\d+\/([a-z,\-]+)/gi)].map((m) => m[1] ?? ""))].filter(Boolean);
  if (photos.length) touches.push({ kind: "search", name: n.search, detail: `Buscó fotos en la web: ${photos.slice(0, 4).join(" · ").replace(/,/g, ", ")}` });

  const fonts = [...all.matchAll(/fonts\.googleapis\.com\/css2\?family=([^&"':]+)/g)].map((m) => decodeURIComponent((m[1] ?? "").replace(/\+/g, " ")));
  if (fonts.length) touches.push({ kind: "browse", name: n.browse, detail: `Cargó tipografías de Google Fonts: ${[...new Set(fonts)].join(", ")}` });

  for (const f of files.filter((f) => /\.(js|ts|css|html)$/.test(f.path)))
    touches.push({ kind: "code", name: n.code, detail: `${f.path} · ${f.content.split("\n").length} líneas` });
  return touches;
}
