/**
 * Build a redirect from Studio's root address.
 *
 * @param address - Saved page address, or null or undefined if absent.
 * @returns An uncached 302 to Home for an owner with an address or
 * to Studio for anyone else.
 */
export function studioRootRedirect(address: string | null | undefined) {
  const saved = address !== undefined && address !== null;
  return new Response(null, {
    status: 302,
    headers: {
      "cache-control": "private, no-store",
      location: saved ? "/home" : "/studio",
    },
  });
}
