import { crawlRules, sitemap } from "#lib/content/crawl.ts";
import { changingFile } from "#service/server/visitors.ts";

const PAGES = ["/", "/privacy"];

/**
 * Answer search engines that ask about our own pages.
 *
 * @param url - Address on our studio origin.
 * @param method - HTTP method of this request.
 * @returns Rules or a page list, or undefined for any other request.
 */
export function frontCrawl(url: URL, method: string) {
  const { origin, pathname } = url;
  if (method !== "GET" && method !== "HEAD") {
    return undefined;
  }
  const answer = (text: string, type: string) =>
    changingFile(
      method === "HEAD" ? null : text,
      `${type}; charset=utf-8`,
    );
  if (pathname === "/robots.txt") {
    return answer(crawlRules(origin, "front"), "text/plain");
  }
  return pathname === "/sitemap.xml"
    ? answer(sitemap(origin, PAGES), "application/xml")
    : undefined;
}
