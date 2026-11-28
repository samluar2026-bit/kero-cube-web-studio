export type KeroIllustration = {
  title: string;
  dataUrl: string;
};

const subjects: Array<{ match: RegExp; title: string; emoji: string; art: string }> = [
  {
    match: /perr|perrito|canino|dog/i,
    title: "Perro",
    emoji: "🐶",
    art: `<ellipse cx="360" cy="330" rx="150" ry="24" fill="#cbd5e1"/><path d="M455 235 Q535 205 520 150" fill="none" stroke="#9a5b32" stroke-width="24" stroke-linecap="round"/><ellipse cx="355" cy="250" rx="112" ry="88" fill="#c98b52"/><path d="M286 286 L275 365 Q270 382 295 382 L320 382 L330 300 M400 295 L405 365 Q405 382 430 382 L450 382 L445 280" fill="#a9673b" stroke="#8b552f" stroke-width="8" stroke-linejoin="round"/><circle cx="360" cy="160" r="86" fill="#d99a5c"/><path d="M295 120 Q235 55 250 170 Q258 222 310 205" fill="#8b552f"/><path d="M425 120 Q485 55 470 170 Q462 222 410 205" fill="#8b552f"/><ellipse cx="360" cy="192" rx="47" ry="35" fill="#f6d8b5"/><circle cx="330" cy="155" r="9" fill="#242424"/><circle cx="390" cy="155" r="9" fill="#242424"/><ellipse cx="360" cy="181" rx="13" ry="10" fill="#242424"/><path d="M360 190 Q345 215 330 198 M360 190 Q375 215 390 198" fill="none" stroke="#6b3f2a" stroke-width="5" stroke-linecap="round"/><path d="M278 235 Q360 270 442 235" fill="none" stroke="#e34d59" stroke-width="18"/><circle cx="360" cy="260" r="10" fill="#facc15"/>`,
  },
  {
    match: /gato|gatito|cat|felino/i,
    title: "Gato",
    emoji: "🐱",
    art: `<ellipse cx="360" cy="335" rx="135" ry="22" fill="#cbd5e1"/><path d="M430 270 Q520 280 490 180" fill="none" stroke="#64748b" stroke-width="22" stroke-linecap="round"/><ellipse cx="360" cy="255" rx="105" ry="90" fill="#94a3b8"/><circle cx="360" cy="160" r="82" fill="#a8b4c5"/><path d="M290 115 L280 45 L340 95 M380 95 L440 45 L430 125" fill="#94a3b8" stroke="#64748b" stroke-width="8" stroke-linejoin="round"/><path d="M296 110 L290 70 L326 98 M394 98 L430 70 L424 112" fill="#f9a8d4"/><ellipse cx="360" cy="190" rx="42" ry="30" fill="#e2e8f0"/><circle cx="330" cy="150" r="10" fill="#1e293b"/><circle cx="390" cy="150" r="10" fill="#1e293b"/><path d="M350 183 L370 183 L360 195 Z" fill="#ec4899"/><path d="M360 195 Q345 215 330 202 M360 195 Q375 215 390 202" fill="none" stroke="#475569" stroke-width="4" stroke-linecap="round"/><path d="M310 190 L245 180 M310 205 L240 215 M410 190 L475 180 M410 205 L480 215" stroke="#475569" stroke-width="4" stroke-linecap="round"/>`,
  },
  {
    match: /conejo|conejito|rabbit/i,
    title: "Conejo",
    emoji: "🐰",
    art: `<ellipse cx="360" cy="340" rx="125" ry="22" fill="#cbd5e1"/><ellipse cx="360" cy="260" rx="100" ry="82" fill="#f1e8dc"/><ellipse cx="315" cy="75" rx="28" ry="100" fill="#f1e8dc" transform="rotate(-12 315 75)"/><ellipse cx="405" cy="75" rx="28" ry="100" fill="#f1e8dc" transform="rotate(12 405 75)"/><ellipse cx="315" cy="75" rx="12" ry="70" fill="#f9a8d4"/><ellipse cx="405" cy="75" rx="12" ry="70" fill="#f9a8d4"/><circle cx="360" cy="165" r="82" fill="#fff7ed"/><circle cx="330" cy="155" r="9" fill="#292524"/><circle cx="390" cy="155" r="9" fill="#292524"/><ellipse cx="360" cy="185" rx="12" ry="9" fill="#fb7185"/><path d="M360 193 Q345 210 332 198 M360 193 Q375 210 388 198" fill="none" stroke="#78716c" stroke-width="4" stroke-linecap="round"/>`,
  },
  {
    match: /p[aá]jaro|ave|bird/i,
    title: "Pájaro",
    emoji: "🐦",
    art: `<path d="M180 330 Q360 280 540 330" fill="none" stroke="#8b5a2b" stroke-width="18" stroke-linecap="round"/><ellipse cx="355" cy="220" rx="125" ry="105" fill="#38bdf8"/><circle cx="430" cy="150" r="70" fill="#0ea5e9"/><path d="M490 155 L555 180 L490 198" fill="#f59e0b"/><circle cx="450" cy="140" r="10" fill="#0f172a"/><path d="M290 220 Q210 160 235 285 Q290 300 355 245" fill="#0284c7"/><path d="M345 320 L325 350 M395 320 L415 350" stroke="#f59e0b" stroke-width="9" stroke-linecap="round"/>`,
  },
  {
    match: /flor|flower|rosa/i,
    title: "Flor",
    emoji: "🌼",
    art: `<path d="M360 235 L360 390" stroke="#16a34a" stroke-width="20" stroke-linecap="round"/><path d="M355 320 Q275 260 255 330 Q300 375 355 345 M365 350 Q440 275 470 340 Q430 390 365 370" fill="#4ade80"/><g fill="#fbbf24"><ellipse cx="360" cy="135" rx="35" ry="70"/><ellipse cx="360" cy="135" rx="35" ry="70" transform="rotate(60 360 135)"/><ellipse cx="360" cy="135" rx="35" ry="70" transform="rotate(120 360 135)"/></g><circle cx="360" cy="135" r="42" fill="#92400e"/>`,
  },
  {
    match: /[aá]rbol|tree/i,
    title: "Árbol",
    emoji: "🌳",
    art: `<path d="M330 240 L330 385 L410 385 L410 240" fill="#9a5b32"/><circle cx="360" cy="150" r="110" fill="#22c55e"/><circle cx="285" cy="205" r="65" fill="#16a34a"/><circle cx="430" cy="205" r="65" fill="#15803d"/><circle cx="315" cy="110" r="16" fill="#86efac"/><circle cx="405" cy="95" r="20" fill="#86efac"/>`,
  },
];

export function isIllustrationRequest(prompt: string): boolean {
  const asksForImage = /\b(imagen|ilustraci[oó]n|dibujo|dibujar|dibuja|p[oó]ster|sticker)\b/i.test(prompt);
  const asksToCreate = /\b(haz|hacer|crea|crear|genera|generar|dibuja|diseña|quiero)\b/i.test(prompt);
  return asksForImage && asksToCreate;
}


export function isIllustrationEditRequest(prompt: string): boolean {
  return /\\b(añade|anade|agrega|ponle|pon|quítale|quitale|quita|cambia|modifica|modifícal[oa]|modifical[oa]|haz que tenga|hazlo|hazla)\\b/i.test(prompt);
}

export function editKeroIllustration(current: KeroIllustration, prompt: string): KeroIllustration | null {
  const decoded = decodeURIComponent(current.dataUrl.split(",").slice(1).join(","));
  let svg = decoded;
  const wantsBones = /huesos|esqueleto|huesitos/i.test(prompt);
  const removesBones = /quita|quítale|elimina|saca/i.test(prompt) && wantsBones;
  if (wantsBones && removesBones) {
    if (!svg.includes('id="kero-edit-bones"')) return null;
    svg = svg.replace(/<g id="kero-edit-bones">[\\s\\S]*?<\\/g>/, "");
  } else if (wantsBones) {
    if (svg.includes('id="kero-edit-bones"')) return null;
    svg = svg.replace("</svg>", '<g id="kero-edit-bones" fill="none" stroke="#f8fafc" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M315 245 L315 315 M360 245 L360 315 M405 245 L405 315 M315 280 L405 280"/><circle cx="315" cy="240" r="10" fill="#f8fafc"/><circle cx="405" cy="240" r="10" fill="#f8fafc"/><path d="M305 315 l20 0 M350 315 l20 0 M395 315 l20 0"/></g></svg>');
  } else if (/sombrero|gorra/i.test(prompt)) {
    if (svg.includes('id="kero-edit-hat"')) return null;
    svg = svg.replace("</svg>", '<g id="kero-edit-hat"><path d="M285 95 Q360 20 435 95 L425 112 L295 112 Z" fill="#2563eb" stroke="#1e40af" stroke-width="7"/><path d="M275 112 Q360 92 445 112 Q430 135 290 130 Z" fill="#1d4ed8"/></g></svg>');
  } else if (/gafas|lentes|anteojos/i.test(prompt)) {
    if (svg.includes('id="kero-edit-glasses"')) return null;
    svg = svg.replace("</svg>", '<g id="kero-edit-glasses" fill="none" stroke="#1e293b" stroke-width="8"><circle cx="330" cy="150" r="25"/><circle cx="390" cy="150" r="25"/><path d="M355 150 L365 150"/></g></svg>');
  } else {
    return null;
  }
  return { title: current.title + " (editado)", dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
}

export function createKeroIllustration(prompt: string): KeroIllustration {
  const subject = subjects.find((item) => item.match.test(prompt));
  const title = subject?.title ?? "Ilustración";
  const emoji = subject?.emoji ?? "🎨";
  const art = subject?.art ?? `<circle cx="360" cy="210" r="120" fill="#bfdbfe"/><text x="360" y="270" font-size="180" text-anchor="middle" font-family="sans-serif">${emoji}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480" viewBox="0 0 720 480"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eff6ff"/><stop offset="1" stop-color="#dbeafe"/></linearGradient></defs><rect width="720" height="480" rx="34" fill="url(#bg)"/><circle cx="90" cy="75" r="26" fill="#fff" opacity=".75"/><circle cx="625" cy="105" r="18" fill="#fff" opacity=".7"/><path d="M0 390 Q180 340 360 390 T720 390 V480 H0Z" fill="#bbf7d0"/>${art}<text x="360" y="445" font-size="25" font-weight="700" text-anchor="middle" fill="#334155" font-family="Arial,sans-serif">${title}</text></svg>`;
  return { title, dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
}
