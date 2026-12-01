export type KeroWebImage = {
  url: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
};

type CommonsPage = {
  title?: string;
  imageinfo?: Array<{
    url?: string;
    descriptionurl?: string;
    extmetadata?: Record<string, { value?: string }>;
  }>;
};

function plainText(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  return value.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim() || fallback;
}

/** Search Wikimedia Commons and keep only files with an explicit open/public-domain license. */
export async function searchKeroWebImages(query: string): Promise<KeroWebImage[]> {
  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: query + " filetype:bitmap",
    gsrlimit: "6",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    format: "json",
    origin: "*",
  });
  try {
    const response = await fetch("https://commons.wikimedia.org/w/api.php?" + params.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) return [];
    const payload = await response.json() as { query?: { pages?: Record<string, CommonsPage> } };
    return Object.values(payload.query?.pages ?? []).flatMap((page) => {
      const info = page.imageinfo?.[0];
      const metadata = info?.extmetadata;
      const url = info?.url;
      const sourceUrl = info?.descriptionurl;
      if (!url || !sourceUrl || !/^https:\/\//i.test(url) || !/^https:\/\//i.test(sourceUrl)) return [];
      const license = plainText(metadata?.LicenseShortName?.value, "");
      const licenseUrl = metadata?.LicenseUrl?.value ?? "";
      const normalized = license.toLowerCase();
      const openlyLicensed = /creative commons|cc0|public domain|pdm|public-domain/.test(normalized);
      if (!openlyLicensed || !/^https:\/\//i.test(licenseUrl) && !/public domain|pdm/.test(normalized)) return [];
      return [{
        url,
        title: plainText(page.title?.replace(/^File:/, ""), "Imagen de Wikimedia Commons"),
        author: plainText(metadata?.Artist?.value, "Autor no indicado"),
        license: license || "Dominio público",
        licenseUrl: /^https:\/\//i.test(licenseUrl) ? licenseUrl : "https://creativecommons.org/publicdomain/mark/1.0/",
        sourceUrl,
      }];
    }).slice(0, 6);
  } catch (error) {
    console.warn("Kero Wikimedia Commons image search unavailable", error);
    return [];
  }
}
