"use client";

import { useState } from "react";

/** UPI links do not open on every phone, so the ID is always shown with "Copy" (guide page 29). */
export function CopyUpi({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 text-xs">
      <span className="break-all select-all">{id}</span>
      <button
        type="button"
        className="cursor-pointer font-semibold underline underline-offset-2"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(id);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            // No clipboard access: the ID can still be selected by hand.
          }
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </p>
  );
}
