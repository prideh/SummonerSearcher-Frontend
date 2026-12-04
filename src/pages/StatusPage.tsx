import React, { useState, type ReactNode } from 'react';
import { getRiotServerStatus } from '../api/riot';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import SEO from '../components/SEO';
import Footer from '../components/Footer';

/** Defines the structure for a single status update (maintenance or incident). */
interface StatusItemDto {
  status: string | null;
  severity: string | null;
  title: string;
  description: string;
  platforms: string[];
}

/** Defines the structure for the overall platform status response. */
interface PlatformStatusDto {
  name: string;
  maintenances: StatusItemDto[];
  incidents: StatusItemDto[];
}

/**
 * The StatusPage allows users to check the live server status for various Riot Games regions.
 * It fetches and displays any ongoing maintenances or incidents for the selected region.
 */
const StatusPage = () => {
  const region = useAuthStore((state) => state.region);
  const setRegion = useAuthStore((state) => state.setRegion);
  const [status, setStatus] = useState<PlatformStatusDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetches the server status for the currently selected region from the backend API.
   */
  const handleFetchStatus = async () => {
    setLoading(true);
    setError(null);
    setStatus(null);
    try {
      const data: PlatformStatusDto = await getRiotServerStatus(region);
      setStatus(data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setError(error.response?.data.message || error.message);
      } else if (error instanceof Error) {
        setError(error.message);
      } else {
        setError('An unexpected error occurred.');
      }
    }
    setLoading(false);
  };

  /**
   * Renders a list of status updates (either maintenances or incidents).
   * @param updates - An array of status items to render.
   * @param type - The type of update, used for titling and styling.
   */
  const renderUpdates = (updates: StatusItemDto[], type: 'Maintenance' | 'Incident'): ReactNode => {
    if (!updates || updates.length === 0) {
      return null;
    }

    return (
      <div className="mt-6 space-y-3">
        <h3 className={`text-sm font-bold uppercase tracking-wider ${type === 'Incident' ? 'text-rose-400' : 'text-kraken-amber'}`}>
          {type === 'Incident' ? 'Active Incidents' : 'Scheduled Maintenances'}
        </h3>
        {updates.map((item, index) => (
          <div key={`${type}-${index}`} className="kraken-card p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-base font-bold text-kraken-text">{item.title}</h4>
              {item.severity && (
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                  type === 'Incident'
                    ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                    : 'bg-kraken-amber/15 text-kraken-amber border-kraken-amber/30'
                }`}>
                  {item.severity}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-kraken-secondary leading-relaxed">{item.description}</p>
            <p className="text-[11px] text-kraken-muted telemetry-nums">Platforms: {item.platforms.join(', ')}</p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="flex-1 w-full bg-kraken-bg text-kraken-text overflow-y-auto">
      <SEO title="Server Status | Summoner Searcher" description="Check live server status, maintenances, and incidents for League of Legends regions." />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-kraken-text tracking-tight">Riot Games Server Status</h1>
            <p className="text-xs sm:text-sm text-kraken-muted mt-0.5">Live shard availability, active incidents, and maintenance notices</p>
          </div>
          <div className="flex items-center gap-2.5">
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              aria-label="Select Region"
              className="kraken-input py-2 px-3 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <option value="EUW1">EUW</option>
              <option value="NA1">NA</option>
              <option value="KR">KR</option>
            </select>
            <button
              onClick={handleFetchStatus}
              disabled={loading}
              className="kraken-btn-primary py-2 px-4 text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {loading ? 'Checking...' : 'Get Status'}
            </button>
          </div>
        </div>

        {/* Clickable Shard Quick-Select Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { id: 'EUW1', label: 'EUW', name: 'Europe West' },
            { id: 'NA1', label: 'NA', name: 'North America' },
            { id: 'KR', label: 'KR', name: 'Republic of Korea' },
          ].map((shard) => {
            const active = region === shard.id;
            return (
              <button
                key={shard.id}
                type="button"
                onClick={() => setRegion(shard.id)}
                className={`kraken-card p-3.5 text-left transition-all flex items-center justify-between ${
                  active ? 'border-kraken-purple bg-kraken-purple-subtle' : 'hover:border-kraken-border-strong'
                }`}
              >
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-kraken-purple-text telemetry-nums">{shard.label}</div>
                  <div className="text-sm font-bold text-kraken-text">{shard.name}</div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${active ? 'bg-kraken-purple' : 'bg-kraken-border-strong'}`} />
              </button>
            );
          })}
        </div>

        {error && (
          <div className="kraken-card border-rose-500/40 p-4 text-rose-400 text-sm text-center font-medium">
            {error}
          </div>
        )}

        {status && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 telemetry-nums">
              <div className="kraken-card p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Shard</div>
                <div className="text-base font-bold text-kraken-text mt-0.5">{status.name}</div>
              </div>
              <div className="kraken-card p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Active Incidents</div>
                <div className={`text-base font-bold mt-0.5 ${status.incidents.length > 0 ? 'text-rose-400' : 'text-kraken-green'}`}>
                  {status.incidents.length}
                </div>
              </div>
              <div className="kraken-card p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Maintenances</div>
                <div className={`text-base font-bold mt-0.5 ${status.maintenances.length > 0 ? 'text-kraken-amber' : 'text-kraken-green'}`}>
                  {status.maintenances.length}
                </div>
              </div>
            </div>

            {status.incidents.length === 0 && status.maintenances.length === 0 && (
              <div className="kraken-card border-kraken-green/40 bg-kraken-green/10 px-4 py-4 text-center" role="alert">
                <strong className="font-bold text-kraken-green">All systems operational.</strong>
                <span className="text-sm text-kraken-text block sm:inline sm:ml-1">
                  No active incidents or maintenances reported for {status.name}.
                </span>
              </div>
            )}

            <React.Fragment key="incidents">{renderUpdates(status.incidents, 'Incident')}</React.Fragment>
            <React.Fragment key="maintenances">{renderUpdates(status.maintenances, 'Maintenance')}</React.Fragment>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default StatusPage;