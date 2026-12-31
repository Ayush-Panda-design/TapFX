"use client";

import { startTransition, type FormEvent } from "react";

/**
 * Use as `<form action={action} onSubmit={keepFields(action)}>` on forms with choices, lists, files or typed text.
 *
 * React clears a form once its action has finished, also after an error. Choices then go back to their first value in
 * the browser while the screen can still show the person's own, and the next press sends the wrong ones. Sent this way,
 * the form stays as it was filled in; `action` is still there for a press before the page is ready.
 */
export const keepFields = (action: (form: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  startTransition(() => action(form));
};
