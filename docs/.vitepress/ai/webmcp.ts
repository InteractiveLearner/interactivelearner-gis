/// <reference types="webmcp-types" />
import { nextTick, onBeforeUnmount, shallowRef, watch } from 'vue';
import { useData, useRoute } from 'vitepress';
import { quizzes, visualizations } from './registry';
import { createLearningTools } from './tools';
import { registerLearningTools } from './registration';

export function useWebMCP() {
  const route = useRoute();
  const { page } = useData();
  const lifetime = new AbortController();
  const context = shallowRef<WebMCP.ModelContext>();
  let navigation = new AbortController();
  watch(() => route.path, () => {
    navigation.abort(new DOMException('The learner opened another page.', 'AbortError'));
    navigation = new AbortController();
  }, { flush: 'sync' });

  const tools = createLearningTools({
    getPage: () => ({ path: route.path, url: location.href, markdownUrl: new URL('/' + page.value.relativePath, location.origin).href }),
    // Some browser bridges call handlers without execution options.
    executionSignal: signal => AbortSignal.any([lifetime.signal, navigation.signal, ...(signal ? [signal] : [])]),
    visualizations, quizzes, afterUpdate: nextTick,
  });

  function registerWhenAvailable(available: () => boolean, group: WebMCP.ModelContextTool[]) {
    // Run after the page's mounted components have updated the registries.
    watch([context, available], ([modelContext, present], _, onCleanup) => {
      if (!modelContext || !present) return;
      const registration = new AbortController();
      onCleanup(() => registration.abort());
      void registerLearningTools(modelContext, group, registration.signal).catch(error => {
        if (registration.signal.aborted) return;
        registration.abort();
        console.error('WebMCP registration failed', error);
      });
    }, { flush: 'post' });
  }

  registerWhenAvailable(() => true, [tools.markdown]);
  registerWhenAvailable(() => [...visualizations.values()].some(entry => entry.page === route.path), [
    tools.listVisualizations, tools.updateVisualization,
  ]);
  registerWhenAvailable(() => [...quizzes.values()].some(entry => entry.page === route.path), [tools.quizResults]);

  async function initialize() {
    try {
      if (!('modelContext' in document)) await import('@w3c/webmcp-polyfill/auto');
      if (lifetime.signal.aborted) return;
      const modelContext = document.modelContext;
      if (typeof modelContext?.registerTool === 'function') context.value = modelContext;
    } catch (error) {
      if (!lifetime.signal.aborted) console.error('WebMCP initialization failed', error);
    }
  }
  // Prepare the context during setup. The watchers register tools after mounting.
  if (typeof window !== 'undefined' && window.isSecureContext) void initialize();
  onBeforeUnmount(() => { lifetime.abort(); navigation.abort(); });
}
