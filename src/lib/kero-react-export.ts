import { buildPreviewDoc, type KeroFile } from "./kero-preview";

/** A React-compatible, isolated view of the generated site, not a native React rewrite. */
export function prepareReactExport(files: KeroFile[], title: string, iconDataUrl: string | null): KeroFile[] {
  const document = buildPreviewDoc(files, { iconDataUrl, secrets: {} });
  if (!document) return files;
  const component: KeroFile = {
    path: "react/KeroSite.jsx",
    content: `import React from "react";

const document = ${JSON.stringify(document)};

export default function KeroSite() {
  return (
    <iframe
      title={${JSON.stringify(title)}}
      srcDoc={document}
      sandbox="allow-scripts allow-forms allow-popups allow-modals"
      style={{ width: "100%", height: "100dvh", border: 0 }}
    />
  );
}
`,
  };
  return [...files.filter((file) => file.path !== component.path), component];
}