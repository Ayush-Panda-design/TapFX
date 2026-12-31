"use client";

import { useState } from "react";
import { shrinkLogo } from "@/components/link-page/image-tools";
import { Input } from "@/components/ui";
import { MAX_LOGO_BYTES } from "@/lib/qr/style";

/**
 * A logo picture for a form. A phone picture of a few MB is made small in the browser first: a form over 1 MB is
 * refused by the server as a whole, and everything typed in it would be lost. The limit is the one of a logo in the
 * centre of a QR, so the preview can always draw it.
 */
export function LogoInput({ name, required, onPicked }: { name: string; required?: boolean; onPicked?: (file: File | undefined) => void }) {
  const [error, setError] = useState("");
  return (
    <>
      <Input
        type="file"
        name={name}
        required={required}
        accept="image/png,image/jpeg,image/webp"
        className="py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-1"
        onChange={async (e) => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          setError("");
          input.setCustomValidity("");
          if (file && file.size > MAX_LOGO_BYTES) {
            input.setCustomValidity("Your picture is being made smaller. Please try again in a moment.");
            const small = await shrinkLogo(file, MAX_LOGO_BYTES).catch(() => null);
            if (input.files?.[0] !== file) return; // another picture was chosen meanwhile
            input.setCustomValidity("");
            if (small) {
              const list = new DataTransfer();
              list.items.add(small);
              input.files = list.files;
            } else {
              input.value = "";
              setError("That picture could not be used. Choose a PNG, JPG or WebP file.");
            }
          }
          onPicked?.(input.files?.[0]);
        }}
      />
      {error && (
        <span role="alert" className="block text-sm text-danger">
          {error}
        </span>
      )}
    </>
  );
}
