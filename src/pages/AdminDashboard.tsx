import React, { useEffect, useState } from 'react';
import {
  getAiMetrics, getCurationHistory, getTemperatureStats, getDiscoveredPatterns,
  type AiMetricsResponse, type CurationRunResponse,
  type TemperatureStatResponse, type DiscoveredPatternResponse
} from '../api/aiMetrics';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';

const TEMP_LABELS: Record<number, { label: string; color: string }> = {
  0.3: { label: 'Structured', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
  0.7: { label: 'Balanced', color: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' },
  1.0: { label: 'Creative', color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300' },
  1.3: { label: 'Experimental', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300' },
};

const AdminDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<AiMetricsResponse | null>(null);
  const [history, setHistory] = useState<CurationRunResponse[]>([]);
  const [tempStats, setTempStats] = useState<TemperatureStatResponse[]>([]);
  const [patterns, setPatterns] = useState<DiscoveredPatternResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoggedIn) { navigate('/'); return; }

    const fetchAll = async () => {
      try {
        setLoading(true);
        const metricsData = await getAiMetrics();
        setMetrics(metricsData);

        await Promise.allSettled([
          getCurationHistory().then(setHistory).catch(() => setHistory([])),
          getTemperatureStats().then(setTempStats).catch(() => setTempStats([])),
          getDiscoveredPatterns().then(setPatterns).catch(() => setPatterns([])),
        ]);

        setError(null);
      } catch (err: unknown) {
        const e = err as { response?: { status?: number } };
        if (e.response?.status === 403) setError('Access Denied: Admin privileges required');
        else if (e.response?.status === 401) { setError('Authentication required'); navigate('/'); }
        else setError('Failed to load metrics');
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, [isLoggedIn, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading metrics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 max-w-md">
          <div className="text-red-600 dark:text-red-400 text-center">
            <svg className="w-16 h-16 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <h2 className="text-xl font-bold mb-2">Error</h2>
            <p>{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!metrics) return null;

  const weeklyChange = metrics.thisWeekInteractions - metrics.lastWeekInteractions;
  const weeklyChangePercent = metrics.lastWeekInteractions > 0
    ? ((weeklyChange / metrics.lastWeekInteractions) * 100).toFixed(1) : '0';

  const bestTemp = tempStats.length > 0
    ? tempStats.reduce((best, t) => (t.satisfactionRate ?? 0) > (best.satisfactionRate ?? 0) ? t : best, tempStats[0])
    : null;

  return (
    <div className="flex-1 w-full bg-kraken-bg text-kraken-text py-8 px-4 overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-kraken-text mb-1 tracking-tight">AI Metrics Dashboard</h1>
          <p className="text-xs sm:text-sm text-kraken-muted">Monitor your self-learning AI coach performance</p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 telemetry-nums">
          <div className="kraken-card p-5 border-l-4 border-l-kraken-purple">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-kraken-muted">Total Interactions</h3>
            </div>
            <p className="text-2xl font-bold text-kraken-text">{metrics.totalInteractions.toLocaleString()}</p>
            <p className="text-xs text-kraken-muted mt-1">AI chat sessions recorded</p>
          </div>

          <div className="kraken-card p-5 border-l-4 border-l-kraken-green">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-kraken-muted">Satisfaction Rate</h3>
            </div>
            <p className="text-2xl font-bold text-kraken-green">{metrics.satisfactionRate}%</p>
            <p className="text-xs text-kraken-muted mt-1">Positive feedback ratio</p>
          </div>

          <div className="kraken-card p-5 border-l-4 border-l-kraken-purple-text">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-kraken-muted">Learned Examples</h3>
            </div>
            <p className="text-2xl font-bold text-kraken-purple-text">{metrics.learnedExamplesCount}</p>
            <p className="text-xs text-kraken-muted mt-1">High-quality training examples</p>
          </div>

          <div className="kraken-card p-5 border-l-4 border-l-kraken-purple">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-kraken-muted">Validated Feedback</h3>
            </div>
            <p className="text-2xl font-bold text-kraken-text">{metrics.validatedFeedbackCount.toLocaleString()}</p>
            <p className="text-xs text-kraken-muted mt-1">Abuse-protected ratings</p>
          </div>

          <div className="kraken-card p-5 border-l-4 border-l-kraken-amber">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-kraken-muted">This Week</h3>
            </div>
            <p className="text-2xl font-bold text-kraken-text">{metrics.thisWeekInteractions}</p>
            <p className="text-xs text-kraken-muted mt-1">Positive interactions (last 7 days)</p>
          </div>

          <div className="kraken-card p-5 border-l-4 border-l-kraken-green">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-kraken-muted">Weekly Trend</h3>
            </div>
            <p className={`text-2xl font-bold ${weeklyChange >= 0 ? 'text-kraken-green' : 'text-rose-400'}`}>
              {weeklyChange >= 0 ? '+' : ''}{weeklyChange}
            </p>
            <p className="text-xs text-kraken-muted mt-1">{weeklyChangePercent}% vs last week</p>
          </div>
        </div>

        {/* Temperature Performance */}
        <div className="kraken-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base sm:text-lg font-bold text-kraken-text">Temperature Performance</h2>
            {bestTemp && (
              <span className="text-xs text-kraken-muted">
                Best: <span className="font-bold text-kraken-green">
                  {TEMP_LABELS[bestTemp.temperature]?.label ?? bestTemp.temperature} ({bestTemp.satisfactionRate?.toFixed(1)}%)
                </span>
              </span>
            )}
          </div>
          {tempStats.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-kraken-muted text-sm">
                No temperature data yet. Data will appear after users start chatting with the AI.
              </p>
              <p className="text-kraken-muted text-xs mt-2">
                Each session is randomly assigned a temperature (0.3 / 0.7 / 1.0 / 1.3) to find what works best.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 telemetry-nums">
              {tempStats.map((stat) => {
                const info = TEMP_LABELS[stat.temperature] ?? { label: `${stat.temperature}`, color: 'bg-kraken-elevated text-kraken-text' };
                const isBest = bestTemp?.temperature === stat.temperature;
                return (
                  <div key={stat.temperature} className={`rounded-xl p-4 border ${isBest ? 'border-kraken-green bg-kraken-green/10' : 'border-kraken-border bg-kraken-elevated'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${info.color}`}>{info.label}</span>
                      {isBest && <span className="text-xs text-kraken-green font-bold">★ Best</span>}
                    </div>
                    <p className="text-2xl font-bold text-kraken-text mt-1">
                      {stat.satisfactionRate != null ? `${stat.satisfactionRate.toFixed(1)}%` : '—'}
                    </p>
                    <p className="text-xs text-kraken-muted">satisfaction</p>
                    <div className="mt-2 pt-2 border-t border-kraken-border flex justify-between text-xs text-kraken-muted">
                      <span>{stat.totalUses} uses</span>
                      <span>temp {stat.temperature}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Discovered Behavioral Patterns */}
        <div className="kraken-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base sm:text-lg font-bold text-kraken-text">Discovered Behavioral Patterns</h2>
            <span className="text-xs text-kraken-muted">Updated weekly (Sundays 3AM)</span>
          </div>
          {patterns.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-kraken-muted text-sm">
                No patterns discovered yet. The first analysis runs Sunday at 3AM after enough multi-turn conversations.
              </p>
              <p className="text-kraken-muted text-xs mt-2">
                Patterns are discovered when ≥5 users ask the same follow-up question after a given topic.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left telemetry-nums">
                <thead className="text-[11px] uppercase bg-kraken-elevated text-kraken-muted border-b border-kraken-border">
                  <tr>
                    <th className="px-4 py-3">When user asks about…</th>
                    <th className="px-4 py-3">They follow up with…</th>
                    <th className="px-4 py-3">Confidence</th>
                    <th className="px-4 py-3">Occurrences</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kraken-border">
                  {patterns.map((p, i) => (
                    <tr key={i} className="hover:bg-kraken-hover transition-colors">
                      <td className="px-4 py-3 font-medium text-kraken-text">{p.triggerCategory.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 text-kraken-purple-text font-medium">{p.followUpCategory.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-kraken-elevated rounded-full h-2 max-w-[80px]">
                            <div className="bg-kraken-purple h-2 rounded-full" style={{ width: `${p.confidenceScore}%` }} />
                          </div>
                          <span className="font-semibold text-kraken-text">{p.confidenceScore.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-kraken-muted">{p.occurrenceCount}x</td>
                      <td className="px-4 py-3">
                        {p.isActive
                          ? <span className="text-xs bg-kraken-green/15 text-kraken-green border border-kraken-green/30 px-2 py-0.5 rounded-full font-medium">Injecting</span>
                          : <span className="text-xs bg-kraken-elevated text-kraken-muted border border-kraken-border px-2 py-0.5 rounded-full">Inactive</span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Curation History Table */}
        {history.length > 0 && (
          <div className="kraken-card p-5 sm:p-6">
            <h2 className="text-base sm:text-lg font-bold text-kraken-text mb-4">Curation Run History (Last 30 Days)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left telemetry-nums">
                <thead className="text-[11px] uppercase bg-kraken-elevated text-kraken-muted border-b border-kraken-border">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Candidates</th>
                    <th className="px-4 py-3">Added</th>
                    <th className="px-4 py-3">Replaced</th>
                    <th className="px-4 py-3">Avg Quality</th>
                    <th className="px-4 py-3">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kraken-border">
                  {history.map((run, index) => {
                    const date = new Date(run.runDate);
                    return (
                      <tr key={index} className="hover:bg-kraken-hover transition-colors">
                        <td className="px-4 py-3 font-medium text-kraken-text">
                          {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="px-4 py-3 text-kraken-secondary">{run.candidatesFound}</td>
                        <td className="px-4 py-3">
                          {run.examplesAdded > 0
                            ? <span className="text-kraken-green font-semibold">+{run.examplesAdded}</span>
                            : <span className="text-kraken-muted">0</span>}
                        </td>
                        <td className="px-4 py-3">
                          {run.examplesReplaced > 0
                            ? <span className="text-kraken-purple-text font-semibold">↻{run.examplesReplaced}</span>
                            : <span className="text-kraken-muted">0</span>}
                        </td>
                        <td className="px-4 py-3">
                          {run.avgQualityScore ? (
                            <span className={`font-semibold ${run.avgQualityScore >= 90 ? 'text-kraken-green' : run.avgQualityScore >= 85 ? 'text-kraken-purple-text' : 'text-kraken-muted'}`}>
                              {run.avgQualityScore.toFixed(1)}
                            </span>
                          ) : <span className="text-kraken-muted">-</span>}
                        </td>
                        <td className="px-4 py-3 text-kraken-muted">
                          {run.durationMs ? `${(run.durationMs / 1000).toFixed(1)}s` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Info Panel */}
        <div className="kraken-card p-5 sm:p-6">
          <h2 className="text-base sm:text-lg font-bold text-kraken-text mb-3">How the AI Self-Improves</h2>
          <div className="space-y-2.5 text-xs sm:text-sm text-kraken-muted">
            <p><strong className="text-kraken-text">Temperature Variation:</strong> Each session randomly picks a response style (structured/balanced/creative/experimental). Over time, winning styles get more traffic.</p>
            <p><strong className="text-kraken-text">Behavioral Patterns:</strong> Weekly analysis of multi-turn conversations discovers what users ask next. These hints are injected into the AI prompt to pre-emptively answer follow-ups.</p>
            <p><strong className="text-kraken-text">Prompt Evolution:</strong> Categories with &gt;60% negative rate over 30 days trigger a rewrite alert in the server logs.</p>
            <p><strong className="text-kraken-text">Curation Schedule:</strong> New few-shot examples are curated nightly at 2AM. Pattern discovery runs Sundays at 3AM.</p>
            <p className="bg-kraken-purple-subtle border-l-4 border-kraken-purple p-3 rounded-r-lg text-kraken-text">
              <strong className="text-kraken-purple-text">Tip:</strong> As learned examples and patterns grow, AI responses improve automatically. The system never stagnates — even after temperature converges, pattern injection keeps adapting.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
