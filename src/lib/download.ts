const PIECE = 256 * 1024;

/** When no print file can be made: the reason, in words the admin can act on. */
export const pdfProblem = (reason: string) => new Response(reason, { status: 422, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" } });

/**
 * A PDF download sent in pieces. Vercel refuses a reply over 4.5 MB unless it is streamed, and the print file of a
 * big batch (a few hundred cards with a logo in the QR) is larger than that.
 */
export function pdfDownload(pdf: Uint8Array, filename: string) {
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= pdf.length) return controller.close();
      controller.enqueue(pdf.subarray(sent, sent + PIECE));
      sent += PIECE;
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" },
  });
}
