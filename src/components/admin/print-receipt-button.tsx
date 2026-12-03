"use client";

import { useEffect } from "react";

/** Opens the print dialog once when the receipt loads; the button prints again. Hidden on paper. */
export function PrintReceiptButton() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="mb-6 flex justify-end gap-2 print:hidden">
      <button type="button" onClick={() => window.close()} className="rounded-lg border border-neutral-300 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-100">Close</button>
      <button type="button" onClick={() => window.print()} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700">Print receipt</button>
    </div>
  );
}
