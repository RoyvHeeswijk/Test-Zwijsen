"use client";

interface PdfPreviewProps {
  src: string;
  fileName: string;
}

export default function PdfPreview({ src, fileName }: PdfPreviewProps) {
  return (
    <div className="surface-card w-full rounded-2xl overflow-hidden">
      <div className="px-4 py-2.5 bg-gradient-to-r from-sky-50 to-blue-50 border-b border-sky-200/70 flex items-center gap-2">
        <svg
          className="w-4 h-4 text-red-500 shrink-0"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zM6 20V4h7v5h5v11H6z" />
        </svg>
        <p className="text-sm text-slate-700 truncate">{fileName}</p>
      </div>
      <iframe
        src={src}
        title="PDF preview"
        className="w-full border-0 bg-white"
        style={{ height: "400px" }}
      />
    </div>
  );
}
