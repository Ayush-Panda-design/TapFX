const PIECE = 256 * 1024;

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
