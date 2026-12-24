import { connection } from "next/server";

/** The time of this request. Waits for the request first, so the page is rendered per visit and never cached. */
export async function requestTime() {
  await connection();
  return Date.now();
}
