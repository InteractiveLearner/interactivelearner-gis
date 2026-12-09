/// <reference types="webmcp-types" />

type RegistrationContext = Pick<WebMCP.ModelContext, 'registerTool'> &
  Partial<Pick<WebMCP.ModelContext, 'waitForToolsUntil'>>;

export function registerLearningTools(context: RegistrationContext, tools: WebMCP.ModelContextTool[], signal: AbortSignal): Promise<void> {
  // Announce pending work before the first asynchronous registration, so native
  // browser agents do not mistake an empty/partial list for the finished tools.
  const ready = Promise.resolve().then(async () => {
    for (const tool of tools) {
      signal.throwIfAborted();
      await context.registerTool(tool, { signal });
    }
  });
  try {
    context.waitForToolsUntil?.(ready);
  } catch (error) {
    // The owner will abort its lifetime and clean up any registration in flight.
    void ready.catch(() => {});
    return Promise.reject(error);
  }
  return ready;
}
