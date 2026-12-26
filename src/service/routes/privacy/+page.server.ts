import { env } from "cloudflare:workers";

export const load = () => ({
  contact: env.CONTACT_EMAIL,
});
