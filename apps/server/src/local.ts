/** The names this computer answers to. The server also listens on 127.0.0.1 only (main.ts). */
const LOCAL_NAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * There is no login on this local app, so only this computer's own pages may talk to it.
 * A page on another site can make the browser send requests here under that site's own name (DNS rebinding).
 * Origin and Host then agree with each other, so the name itself has to be a local one, for reads as well as writes.
 */
export function fromThisComputer(host: string | undefined, origin: string | undefined, checkOrigin: boolean): boolean {
  if (!host || !LOCAL_NAMES.has(URL.parse(`http://${host}`)?.hostname ?? "")) return false;
  return !(checkOrigin && origin && URL.parse(origin)?.host !== host);
}
