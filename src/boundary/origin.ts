/** Live address without a path, or undefined until a build knows it. */
export const siteOrigin = URL.parse(
  process.env["WRAP_SITE_ORIGIN"] ?? "",
)?.origin;
