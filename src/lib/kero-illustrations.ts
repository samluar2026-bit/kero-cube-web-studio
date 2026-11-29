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
  if (/\b(web|website|sitio|página|pagina)\b/i.test(prompt)) return false;
  const asksForImage = /\b(imagen|ilustraci[oó]n|dibujo|dibujar|dibuja|p[oó]ster|sticker)\b/i.test(prompt);
  const asksToCreate = /\b(haz|hacer|crea|crear|genera|generar|dibuja|diseña|quiero)\b/i.test(prompt);
  return asksForImage && asksToCreate;
}


export function isIllustrationEditRequest(prompt: string): boolean {
  return /\b(añade|anade|agrega|ponle|pon|quítale|quitale|quita|cambia|modifica|modifícal[oa]|modifical[oa]|haz que tenga|hazlo|hazla)\b/i.test(prompt);
}

export function editKeroIllustration(current: KeroIllustration, prompt: string): KeroIllustration | null {
  const decoded = decodeURIComponent(current.dataUrl.split(",").slice(1).join(","));
  let svg = decoded;
  const wantsBones = /huesos|esqueleto|huesitos/i.test(prompt);
  const removesBones = /quita|quítale|elimina|saca/i.test(prompt) && wantsBones;
  if (wantsBones && removesBones) {
    if (!svg.includes('id="kero-edit-bones"')) return null;
    svg = svg.replace(/<g id="kero-edit-bones">[\s\S]*?<\/g>/, "");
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

const scenes: Array<{ match: RegExp; title: string; art: string }> = [
  { match: /caf[eé]|taza|coffee/i, title: "Taza de café", art: '<ellipse cx="360" cy="340" rx="145" ry="24" fill="#cbd5e1"/><path d="M455 175h25a50 50 0 0 1 0 100h-25" fill="none" stroke="#5c7ba2" stroke-width="20"/><path d="M245 165h215v125q0 60-105 60t-110-60z" fill="#f8fafc" stroke="#5c7ba2" stroke-width="8"/><ellipse cx="352" cy="166" rx="106" ry="28" fill="#623e2d"/><path d="M305 125q-25-20 0-45m55 45q-25-20 0-45m55 45q-25-20 0-45" stroke="#94a3b8" stroke-width="7" fill="none" stroke-linecap="round"/>' },
  { match: /monta[ñn]a|paisaje|mountain/i, title: "Montañas", art: '<path d="M90 375 275 90 460 375Z" fill="#64748b"/><path d="m220 174 55-84 60 92-55-24Z" fill="#f8fafc"/><path d="M300 375 480 145 640 375Z" fill="#3f8b7e"/><path d="m435 203 45-58 44 65-46-16Z" fill="#f8fafc"/><path d="M70 375q290-35 580 0" stroke="#328c7d" stroke-width="14" fill="none"/>' },
  { match: /casa|house/i, title: "Casa", art: '<path d="M230 210h260v175H230Z" fill="#f8fafc" stroke="#64748b" stroke-width="7"/><path d="m200 210 160-125 160 125Z" fill="#e7656c"/><path d="M320 275h75v110h-75Z" fill="#437fba"/><path d="M255 245h45v55h-45Zm165 0h45v55h-45Z" fill="#87c9dc" stroke="#437fba" stroke-width="5"/>' },
  { match: /robot/i, title: "Robot", art: '<rect x="285" y="220" width="150" height="115" rx="18" fill="#6f9faf"/><rect x="265" y="95" width="190" height="140" rx="28" fill="#b8d9dd" stroke="#447182" stroke-width="7"/><path d="M360 95V65m-110 190-30 55m250-55 30 55m-170 25v40m60-40v40" stroke="#447182" stroke-width="18" stroke-linecap="round"/><circle cx="320" cy="150" r="14" fill="#28495e"/><circle cx="400" cy="150" r="14" fill="#28495e"/><path d="M315 195h90" stroke="#447182" stroke-width="8"/><circle cx="360" cy="55" r="12" fill="#e7656c"/>' },
];

/** Pure local vector composition: supported subject, requested scenery, palette and details. */
export function createKeroIllustration(prompt: string): KeroIllustration | null {
  const subject = [...subjects, ...scenes].find((item) => item.match.test(prompt));
  if (!subject) return null;
  const night = /noche|nocturn|oscuro|night/i.test(prompt);
  const sea = /mar|playa|oc[eé]ano|sea/i.test(prompt);
  const simple = /simple|minimal|sin fondo|blanco/i.test(prompt);
  const sky = simple ? "#ffffff" : night ? "#192f47" : "#e6f1f4";
  const ground = sea ? "#80c6d3" : night ? "#38716d" : "#c3ded3";
  let art = subject.art;
  const requestedColor = /rojo|roja/i.test(prompt) ? "#d85d65" : /azul/i.test(prompt) ? "#4c88c4" : /verde/i.test(prompt) ? "#499780" : null;
  if (requestedColor) art = art.replace(/#(?:c98b52|d99a5c|94a3b8|a8b4c5|38bdf8|0ea5e9|fbbf24|22c55e|f8fafc|b8d9dd|6f9faf)/gi, requestedColor);
  const skyDetails = simple ? "" : night
    ? '<circle cx="580" cy="75" r="30" fill="#f5edbe"/><path d="m90 70 0 10m-5-5h10m75 20v10m-5-5h10m350 25v10m-5-5h10" stroke="#f5edbe" stroke-width="3"/>'
    : '<circle cx="585" cy="80" r="32" fill="#ebc873"/><path d="M55 85h95m-55-15h70" stroke="#fff" stroke-width="18" stroke-linecap="round"/>';
  const landscape = simple ? "" : `<path d="M0 390Q180 355 360 390T720 390V480H0Z" fill="${ground}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="1440" viewBox="0 0 720 480"><rect width="720" height="480" fill="${sky}"/>${skyDetails}${landscape}${art}</svg>`;
  let illustration = { title: subject.title, dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
  for (const detail of ["sombrero", "gafas", "huesos"]) {
    if (prompt.toLowerCase().includes(detail)) illustration = editKeroIllustration(illustration, detail) ?? illustration;
  }
  return illustration;
}
