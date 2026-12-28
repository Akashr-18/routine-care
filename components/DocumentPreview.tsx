"use client";
import { useEffect, useRef, useState } from "react";

const MAX_PAGES = 10;

/** Shows a photo directly; draws PDF pages with pdf.js because phone browsers can't show PDFs inline. */
export default function DocumentPreview({ file, name }: { file: Blob; name: string }) {
  const isPdf = file.type === "application/pdf";
  const isImage = file.type.startsWith("image/");
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState(isPdf ? "Loading preview" : "");
  const pages = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isImage) {
      const next = URL.createObjectURL(file);
      setUrl(next);
      return () => URL.revokeObjectURL(next);
    }
    if (!isPdf) return;
    let cancelled = false;
    let task: { destroy: () => Promise<void> } | undefined;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
        const data = await file.arrayBuffer();
        if (cancelled) return;
        const loading = pdfjs.getDocument({ data });
        task = loading;
        const doc = await loading.promise;
        pages.current?.replaceChildren();
        for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES) && !cancelled; n++) {
          const page = await doc.getPage(n);
          // About 1200px wide: sharp on a phone without using too much memory.
          const viewport = page.getViewport({ scale: 1200 / page.getViewport({ scale: 1 }).width });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.className = "block h-auto w-full rounded-lg bg-white";
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", `Page ${n} of ${name}`);
          await page.render({ canvas, viewport }).promise;
          if (!cancelled) pages.current?.append(canvas);
          if (!cancelled) setStatus("");
        }
        if (!cancelled && doc.numPages > MAX_PAGES) setStatus(`Showing ${MAX_PAGES} of ${doc.numPages} pages. Download to see the rest.`);
      } catch (e) {
        if (!cancelled) setStatus((e as Error).name === "PasswordException"
          ? "This PDF has its own password, so it can't be previewed. Download it to open it."
          : "This PDF couldn't be previewed. It may be damaged. Try downloading it.");
      }
    })();
    return () => { cancelled = true; task?.destroy(); };
  }, [file, isPdf, isImage, name]);

  if (isPdf) return (
    <div className="mb-3">
      <div ref={pages} className="max-h-[55dvh] space-y-2 overflow-y-auto" />
      {status && <p role="status" className="py-2 text-sm text-muted">{status}</p>}
    </div>
  );
  return url ? <img src={url} alt={name} className="mb-3 w-full rounded-lg" /> : null;
}
