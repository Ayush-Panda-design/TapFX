"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, Card } from "@/components/ui";
import { BRAND } from "@/lib/brand";

/** Shown instead of a page that failed. The details stay in the server log; the person gets a way forward. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="grid flex-1 place-items-center px-4 py-16">
      <Card className="max-w-md p-8 text-center">
        <h1 className="text-2xl">Something went wrong</h1>
        <p className="mt-2 text-muted-foreground">Sorry, this page could not be shown. Check your internet connection and try again.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => retry()}>Try again</Button>
          <Link href="/" className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">
            {BRAND.name} home
          </Link>
        </div>
      </Card>
    </main>
  );
}
