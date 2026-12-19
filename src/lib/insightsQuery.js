const CACHE_MS = 60_000;
const LOADING = { data: null, error: '', loading: true };

// Uma consulta por período, criada dentro da área autenticada.
export function createInsightsQuery(invoke, periodDays) {
  const listeners = new Set();
  let snapshot = LOADING;
  let expiresAt = 0;
  let controller;

  function publish(next) {
    snapshot = next;
    listeners.forEach((notify) => notify());
  }

  async function refresh() {
    if (controller) return;
    controller = new AbortController();
    const { signal } = controller;
    expiresAt = 0;
    publish(LOADING);

    try {
      const { data, error } = await invoke({ body: { periodDays }, signal });
      if (signal.aborted) return;
      if (error) throw error;
      if (data?.error || !data?.profile) {
        publish({
          data: null,
          error: data?.error || 'A API não retornou o perfil do Instagram.',
          loading: false,
        });
        return;
      }

      const incomplete = data.insightsError || data.reachHistoryError ||
        data.followersHistoryError || Object.keys(data.insightsErrors ?? {}).length > 0;
      if (!incomplete && data.insightsPeriodDays === periodDays) {
        expiresAt = Date.now() + CACHE_MS;
      }
      publish({ data, error: '', loading: false });
    } catch {
      if (!signal.aborted) {
        publish({ data: null, error: 'Não foi possível carregar os dados do Instagram.', loading: false });
      }
    } finally {
      if (!signal.aborted) controller = null;
    }
  }

  function subscribe(notify) {
    listeners.add(notify);
    if (Date.now() >= expiresAt) void refresh();

    return () => {
      listeners.delete(notify);
      // A próxima página ou o StrictMode pode reassinar no mesmo ciclo.
      queueMicrotask(() => {
        if (!listeners.size && controller) {
          controller.abort();
          controller = null;
        }
      });
    };
  }

  return { subscribe, getSnapshot: () => snapshot, refresh };
}
