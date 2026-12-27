export const MISSING_STYLE_PATH = "/_missing.css";

/**
 * Wrap a rendered page for addresses that hold no portfolio.
 *
 * @param title - Fixed page title. Never pass visitor text.
 * @param body - Markup rendered from our own component.
 * @returns A whole HTML document without scripts.
 */
export function missingShell(title: string, body: string) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title>
    <link rel="stylesheet" href="${MISSING_STYLE_PATH}">
  </head>
  <body class="missing-shell">${body}</body>
</html>`;
}
