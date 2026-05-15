"use client";

import Link from "next/link";

export default function HomeMenu() {
  return (
    <main className="app-shell flex-1 flex items-start justify-center px-4 py-12 md:py-14">
      <div className="surface-card w-full max-w-3xl rounded-3xl p-8 md:p-10 space-y-7 overflow-hidden relative">
        <div className="accent-strip absolute inset-x-0 top-0 h-2" />

        <div className="pt-2">
          <span className="hero-badge inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold">
            OCR Prototype voor basisschoolmateriaal
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-3">
            Home
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
            Kies een onderdeel om te starten: opdrachten scannen uit een PDF, of kloklezen-opdrachten
            maken en uitbreiden.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Link
            href="/scanner"
            className="surface-card rounded-2xl p-5 transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <p className="text-sm font-semibold text-slate-900">Opdrachtscanner</p>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Scan opdrachten uit een PDF (OCR + parsing) en genereer eventueel nieuwe opdrachten.
            </p>
            <div className="mt-4">
              <span className="primary-btn inline-flex px-4 py-2 text-xs font-semibold rounded-lg text-white">
                Open scanner
              </span>
            </div>
          </Link>

          <Link
            href="/kloklezen"
            className="surface-card rounded-2xl p-5 transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <p className="text-sm font-semibold text-slate-900">Kloklezen</p>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Gebruik opdrachten uit gescande werkbladen en laat nieuwe klok-opdrachten genereren in
              dezelfde stijl.
            </p>
            <div className="mt-4">
              <span className="primary-btn inline-flex px-4 py-2 text-xs font-semibold rounded-lg text-white">
                Open kloklezen
              </span>
            </div>
          </Link>
        </div>
      </div>
    </main>
  );
}
