import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { PERIOD_DAYS } from '../lib/insights.js';
import { createInsightsQuery } from '../lib/insightsQuery.js';
import { supabase } from '../lib/supabase.js';
import StatePanel from './StatePanel.jsx';

function PageLoadError() {
  return (
    <div className="state" role="alert">
      <h2>Não foi possível abrir esta seção.</h2>
      <button className="button" type="button" onClick={() => window.location.reload()}>
        Recarregar página
      </button>
    </div>
  );
}

function lazyPage(load) {
  return lazy(() => load().catch(() => ({ default: PageLoadError })));
}

const pages = {
  'visao-geral': lazyPage(() => import('../pages/Overview.jsx')),
  metricas: lazyPage(() => import('../pages/Metrics.jsx')),
  publicacoes: lazyPage(() => import('../pages/Publications.jsx')),
};
const Settings = lazyPage(() => import('../pages/Settings.jsx'));

function invokeInsights(options) {
  return supabase.functions.invoke('instagram-insights', options);
}

function InsightsPage({ activeId, account, queries, status, onConnectionStatus }) {
  const [periodId, setPeriodId] = useState('30d');
  const periodDays = PERIOD_DAYS[periodId];
  const query = queries[periodId];
  const { data, loading, error } = useSyncExternalStore(query.subscribe, query.getSnapshot);
  const connection = activeId === 'visao-geral' && status !== 'demo'
    ? status
    : loading ? 'loading' : error ? 'error' : 'connected';

  useEffect(() => {
    onConnectionStatus(connection);
  }, [connection, onConnectionStatus]);

  const Page = pages[activeId];
  return (
    <Suspense fallback={<StatePanel variant="loading" />}>
      <Page
        account={account}
        instagram={data}
        loading={loading}
        error={error}
        refresh={query.refresh}
        periodId={periodId}
        periodDays={periodDays}
        onPeriodChange={setPeriodId}
        currentStatus={connection}
      />
    </Suspense>
  );
}

export default function DashboardContent({
  activeId, account, connectionStatus, onAccountUpdate, status, onConnectionStatus,
}) {
  const [queries] = useState(() => Object.fromEntries(
    Object.entries(PERIOD_DAYS).map(([id, days]) => [id, createInsightsQuery(invokeInsights, days)]),
  ));

  if (activeId === 'configuracoes') {
    return (
      <Suspense fallback={<p role="status">Carregando configurações…</p>}>
        <Settings account={account} connectionStatus={connectionStatus} onAccountUpdate={onAccountUpdate} />
      </Suspense>
    );
  }

  return (
    <InsightsPage
      key={activeId}
      activeId={activeId}
      account={account}
      queries={queries}
      status={status}
      onConnectionStatus={onConnectionStatus}
    />
  );
}
