interface ForwarderEnv {
  SERVICE: Fetcher;
}

export default {
  /**
   * Hand a visitor's request to our service with its address unchanged.
   *
   * @param req - Request for a published page or one of its files.
   * @param env - Binding to our service.
   * @returns Answer of our service.
   */
  fetch: (req, env) => env.SERVICE.fetch(req),
} satisfies ExportedHandler<ForwarderEnv>;
