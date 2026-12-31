"use client";

import { useActionState, useRef, useState } from "react";
import { fitInside, PICTURE_TYPES } from "@/components/link-page/image-tools";
import { keepFields } from "@/components/keep-fields";
import { Alert, Button, Field, Input } from "@/components/ui";
import { addPlatformAction, setIconAction, type PlatformState } from "./actions";

/** The browser draws the chosen icon (SVG too) as a 192 × 192 picture, so only pixels are sent. */
function IconInput({ onReady }: { onReady: (b: Blob | null) => void }) {
  const [error, setError] = useState("");
  return (
    <>
      <input
        type="file"
        accept={PICTURE_TYPES}
        className="block w-full text-sm file:mr-3 file:h-9 file:cursor-pointer file:rounded-lg file:border-0 file:bg-muted file:px-3"
        onChange={async (e) => {
          setError("");
          const f = e.target.files?.[0];
          if (!f) return onReady(null);
          try {
            onReady(await fitInside(f, 192, 192));
          } catch {
            setError("That file could not be opened.");
            onReady(null);
          }
        }}
      />
      {error && <p className="text-sm text-danger">{error}</p>}
    </>
  );
}

/** Sends the drawn icon with the form. Once it is saved the form is empty again; after an error it stays as it is. */
function useIconForm(save: (prev: PlatformState, form: FormData) => Promise<PlatformState>, onSaved?: () => void) {
  const formRef = useRef<HTMLFormElement>(null);
  const iconRef = useRef<Blob | null>(null);
  const [state, action, pending] = useActionState(async (prev: PlatformState, form: FormData) => {
    if (iconRef.current) form.set("icon", iconRef.current, "icon.png");
    const result = await save(prev, form);
    if (result?.message) {
      formRef.current?.reset();
      iconRef.current = null;
      onSaved?.();
    }
    return result;
  }, undefined);
  const setIcon = (b: Blob | null) => {
    iconRef.current = b;
  };
  return { formRef, setIcon, state, action, pending };
}

export function ReplaceIconForm({ id, custom }: { id: string; custom: boolean }) {
  const [ready, setReady] = useState(false);
  const { formRef, setIcon, state, action, pending } = useIconForm(setIconAction, () => setReady(false));
  return (
    <div className="space-y-2">
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <form ref={formRef} onSubmit={keepFields(action)} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <div className="min-w-0 flex-1">
          <IconInput
            onReady={(b) => {
              setIcon(b);
              setReady(!!b);
            }}
          />
        </div>
        <Button type="submit" variant="secondary" className="h-9 px-3" disabled={pending || !ready}>
          {pending ? "Saving…" : "Use this icon"}
        </Button>
      </form>
      {custom && (
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="reset" value="1" />
          <button type="submit" className="cursor-pointer text-xs text-muted-foreground underline" disabled={pending}>
            Go back to the built-in icon
          </button>
        </form>
      )}
    </div>
  );
}

export function AddPlatformForm() {
  const { formRef, setIcon, state, action, pending } = useIconForm(addPlatformAction);
  return (
    <form ref={formRef} onSubmit={keepFields(action)} className="space-y-4">
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      <Field label="Name">
        <Input name="name" required maxLength={30} placeholder="Pinterest" />
      </Field>
      <Field label="Link format" hint="Where {value} is, the owner's username or ID goes in.">
        <Input name="urlFormat" required maxLength={300} placeholder="https://www.pinterest.com/{value}" inputMode="url" />
      </Field>
      <Field label="Icon file (the platform's official icon)">
        <IconInput onReady={setIcon} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add platform"}
      </Button>
    </form>
  );
}
