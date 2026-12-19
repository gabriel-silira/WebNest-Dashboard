import { useMemo } from 'react';
import PeriodSelect from '../components/PeriodSelect.jsx';
import ChartCard from '../components/ChartCard.jsx';
import MetricDetailCard from '../components/MetricDetailCard.jsx';
import { formatNumber } from '../utils/format.js';
import { insightMetric, normalizeHistory } from '../lib/insights.js';

const descriptions = {
  followers: 'Total atual de seguidores da conta.',
  reach: 'Contas únicas alcançadas no período selecionado.',
  views: 'Visualizações no período selecionado.',
  interactions: 'Interações no período selecionado.',
  engaged: 'Contas que interagiram no período selecionado.',
};

export default function Metrics({
  account, instagram, loading: instagramLoading, error: instagramError, periodId, periodDays, onPeriodChange,
}) {
  const reachHistory = useMemo(() => normalizeHistory(instagram?.reachHistory), [instagram]);
  const followersHistory = useMemo(() => normalizeHistory(instagram?.followersHistory), [instagram]);

  const realMetrics = [
    {
      id: 'reach',
      label: 'Contas alcançadas',
      ...insightMetric(instagram, 'reach', periodDays, instagramLoading),
      description: descriptions.reach,
    },
    {
      id: 'views',
      label: 'Visualizações',
      ...insightMetric(instagram, 'views', periodDays, instagramLoading),
      description: descriptions.views,
    },
    {
      id: 'interactions',
      label: 'Interações',
      ...insightMetric(instagram, 'total_interactions', periodDays, instagramLoading),
      description: descriptions.interactions,
    },
    {
      id: 'engaged',
      label: 'Contas com engajamento',
      ...insightMetric(instagram, 'accounts_engaged', periodDays, instagramLoading),
      description: descriptions.engaged,
    },
  ];

  const metrics = [
    {
      id: 'followers',
      label: 'Seguidores',
      value: instagram?.profile?.followers_count ?? null,
      status: instagramLoading ? 'loading' : instagram?.profile?.followers_count == null ? 'unavailable' : 'available',
      description: descriptions.followers,
    },
    ...realMetrics,
  ];

  // Taxa por publicação: (curtidas + comentários) / seguidores atuais * 100.
  // A API retorna apenas as 12 publicações mais recentes; o gráfico usa as que
  // estão dentro do período selecionado e têm contagens numéricas disponíveis.
  const engagementSeries = useMemo(() => {
    const followers = Number(instagram?.profile?.followers_count);

    if (!Number.isFinite(followers) || followers <= 0) return [];
    if (!Array.isArray(instagram?.media)) return [];

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - periodDays);

    return instagram.media
      .filter((post) => {
        if (!post.timestamp) return false;
        const publishedAt = new Date(post.timestamp);
        if (Number.isNaN(publishedAt.getTime()) || publishedAt < cutoff) {
          return false;
        }

        return (
          Number.isFinite(Number(post.like_count)) &&
          post.like_count !== null &&
          post.like_count !== undefined &&
          Number.isFinite(Number(post.comments_count)) &&
          post.comments_count !== null &&
          post.comments_count !== undefined
        );
      })
      .map((post) => ({
        date: new Date(post.timestamp).toISOString().slice(0, 10),
        value: Number(
          (((Number(post.like_count) + Number(post.comments_count)) / followers) * 100).toFixed(2),
        ),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [instagram, periodDays]);

  const engagementDescription = instagramLoading
    ? 'Carregando publicações do Instagram...'
    : !instagram?.profile?.followers_count
      ? 'Não foi possível calcular: quantidade de seguidores indisponível.'
      : engagementSeries.length > 0
        ? `Taxa por publicação: (curtidas + comentários) ÷ ${formatNumber(instagram.profile.followers_count)} seguidores × 100. Considera ${engagementSeries.length} publicação(ões) retornada(s) pela API nos últimos ${periodDays} dias; não é uma série diária da conta.`
        : `Não há publicações com curtidas e comentários disponíveis nos últimos ${periodDays} dias entre as até 12 publicações retornadas pela API.`;

  return (
    <section className="metrics-page">
      <div className="metrics-page__header">
        <div>
          <h1>Métricas</h1>

          <p className="metrics-page__subtitle">
            Acompanhe o desempenho e a evolução da conta.
          </p>
        </div>

        <div className="metrics-period">
          <span>Período de análise</span>

          <PeriodSelect
            id="metrics-period"
            value={periodId}
            onChange={onPeriodChange}
          />
        </div>
      </div>

      <div
        className={`metrics-demo-notice ${instagramError ? 'is-error' : ''}`}
        role="status"
      >
        <span className="metrics-demo-notice__dot" />

        {instagramLoading
          ? 'Carregando dados do Instagram...'
          : instagramError
            ? `Erro: ${instagramError}`
            : `Instagram conectado: ${account.handle}`}
      </div>

      <div className="metrics-detail-grid">
        {metrics.map((metric) => (
          <MetricDetailCard key={metric.id} metric={metric} />
        ))}
      </div>

      {instagram && instagram.insightsPeriodDays !== periodDays && (
        <p role="alert">A função de Insights publicada precisa ser atualizada para confirmar o período dos cartões.</p>
      )}

      {instagram?.insightsError && (
        <p role="status">
          Falha nos Insights: {instagram.insightsError}
        </p>
      )}

      <div className="metrics-charts-grid">
        <ChartCard
          id="metrics-followers"
          title="Crescimento de seguidores"
          description={
            instagramLoading
              ? 'Carregando histórico de seguidores...'
              : instagram?.followersHistoryError
                ? 'Não foi possível consultar o histórico armazenado.'
                : followersHistory.length > 0
                  ? `Total de seguidores registrado por dia nos últimos ${periodDays} dias. O histórico começa a partir da primeira coleta.`
                  : 'O histórico está começando a ser construído. Os dados aparecerão após a primeira coleta.'
          }
          data={followersHistory}
          unit="seguidores"
        />

        <ChartCard
          id="metrics-reach"
          title="Evolução do alcance"
          description={
            instagramLoading
              ? 'Carregando histórico real do Instagram...'
              : instagram?.reachHistoryError
                ? 'Não foi possível obter o histórico real.'
                : `Contas únicas alcançadas por dia nos últimos ${periodDays} dias.`
          }
          data={reachHistory}
          unit="contas alcançadas"
        />

        <ChartCard
          id="metrics-engagement"
          title="Taxa de engajamento"
          description={engagementDescription}
          data={engagementSeries}
          unit="%"
          className="metrics-chart-wide"
        />
      </div>

    </section>
  );
}
