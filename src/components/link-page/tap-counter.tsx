"use client";

import { useEffect } from "react";

/**
 * Counts taps on the page's buttons and on a menu's dishes. The buttons are ordinary links, straight to their app or
 * website, so phones open them the normal way and they work even if this never runs; the count is sent alongside.
 */
export function TapCounter({ code }: { code: string }) {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const id = (e.target as Element | null)?.closest?.("[data-link]")?.getAttribute("data-link");
      if (id) navigator.sendBeacon(`/p/${code}/tap`, id);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [code]);
  return null;
}
