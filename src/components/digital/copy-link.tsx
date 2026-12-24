"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

/** "Copy link" (guide page 19). */
export function CopyLink({ link, className }: { link: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(link);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this link:", link);
        }
      }}
    >
      {copied ? "Copied ✓" : "Copy link"}
    </Button>
  );
}
