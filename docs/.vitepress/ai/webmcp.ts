/// <reference types="webmcp-types" />
import { nextTick, onBeforeUnmount, watch } from 'vue';
import { useData, useRoute } from 'vitepress';
import { quizzes, visualizations } from './registry';
import { createLearningTools } from './tools';
import { registerLearningTools } from './registration';

export function useWebMCP() {
  const route = useRoute();
  const { page } = useData();
  const lifetime = new AbortController();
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

  async function initialize() {
    try {
      if (!('modelContext' in document)) await import('@w3c/webmcp-polyfill/auto');
      if (lifetime.signal.aborted) return;
      const context = document.modelContext;
      if (typeof context?.registerTool !== 'function') return;
      await registerLearningTools(context, tools, lifetime.signal);
    } catch (error) {
      const cancelled = lifetime.signal.aborted;
      lifetime.abort(); // Remove any registrations already made by this layout.
      navigation.abort();
      if (!cancelled) console.error('WebMCP registration failed', error);
    }
  }
  // Tool callbacks access live page state only when invoked, so registration
  // can start during client setup instead of waiting for the layout to mount.
  if (typeof window !== 'undefined' && window.isSecureContext) void initialize();
  onBeforeUnmount(() => { lifetime.abort(); navigation.abort(); });
}
