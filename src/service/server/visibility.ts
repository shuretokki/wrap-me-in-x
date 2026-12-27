interface Setup {
  TEST_VERSION: string;
  INDEX_PAGES: string;
  PAGES_ORIGIN: string;
}

/**
 * Decide whether search engines must skip an answer.
 *
 * @param origin - Origin that a visitor asked.
 * @param setup - Settings of this setup.
 * @returns True on a test version, except for people's pages once its
 * owner opens them to search engines.
 */
export function isHidden(origin: string, setup: Setup) {
  const open =
    setup.INDEX_PAGES === "on" && origin === setup.PAGES_ORIGIN;
  return setup.TEST_VERSION === "on" && !open;
}
