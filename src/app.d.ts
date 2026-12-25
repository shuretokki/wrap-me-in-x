import type { Site } from "./lib/content/schema";
import type { SiteDocuments } from "./lib/content/site";

declare global {
  type SiteContent =
    | { docs: SiteDocuments; site: Site }
    | { error: string };
  namespace App {
    interface Locals {
      /** Who signed in, on our server with accounts. */
      user?: { id: string; name: string } | undefined;
    }
    interface PageData {}
    interface PageState {
      /** Whether settings cover part of a narrow studio. */
      sheet?: boolean;
    }
    interface Platform {}
  }
}
