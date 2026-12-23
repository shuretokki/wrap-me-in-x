import type { Site } from "./lib/content/schema";

declare global {
  type SiteContent = { site: Site } | { error: string };
  namespace App {
    interface Locals {}
    interface PageData {}
    interface PageState {}
    interface Platform {}
  }
}
