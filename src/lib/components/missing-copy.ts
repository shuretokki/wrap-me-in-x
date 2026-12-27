export const missingCopy = {
  title: "Nothing in here.",
  message: "This address is empty. It may have moved.",
  action: "Go home",
};

const serverErrorCopy = {
  retry: true,
  title: "Something broke on our side.",
  message: undefined,
  action: "Try again",
};

/**
 * Select copy and an action for a Studio error.
 *
 * @param status - HTTP error status.
 * @returns Error copy, with retry enabled for HTTP 500 and higher.
 */
export function studioErrorCopy(status: number) {
  return status >= 500
    ? serverErrorCopy
    : { ...missingCopy, retry: false };
}

export const pagesMissingCopy = {
  title: "Nobody is here.",
  message: "This address has no page.",
  action: "Make your page",
};
