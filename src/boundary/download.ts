const FILE_URL_LIFETIME_MS = 60_000;

/**
 * Read one file from our server.
 *
 * @param path - Path on our server.
 * @returns Its bytes, or a rejected promise when it is missing.
 */
export const fetchFile = (path: string) =>
  fetch(path).then((res) =>
    res.ok
      ? res.arrayBuffer()
      : Promise.reject(new Error(`${path} answered ${res.status}`)),
  );

/**
 * Hand a file to a browser, which saves it for a person.
 *
 * @param file - Content to save.
 * @param name - File name with its ending.
 */
export function offerFile(file: Blob, name: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = name;
  link.click();
  // a browser starts to read this address after a click returns.
  setTimeout(() => URL.revokeObjectURL(url), FILE_URL_LIFETIME_MS);
}
