/**
 * The folder the site is served from: "" at the root of its own address, or for
 * example "/bans" as part of another site. Set at build time with BASE_PATH.
 * next/link, the router and redirect() add it themselves; fetch(), plain <a>,
 * <img> and <form> don't, so those go through withBase().
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const withBase = (path: string): string => `${BASE_PATH}${path}`;
