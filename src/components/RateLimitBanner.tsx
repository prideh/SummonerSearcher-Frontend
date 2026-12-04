import { useErrorStore } from '../store/errorStore';

/**
 * RateLimitBanner component displays a prominent banner when rate limit errors occur.
 * It provides clear information about the development API key limitations.
 */
export default function RateLimitBanner() {
  const { showRateLimitError, setShowRateLimitError } = useErrorStore();

  if (!showRateLimitError) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 animate-slide-down px-3 pt-2">
      <div className="max-w-5xl mx-auto bg-kraken-surface border border-rose-500/45 text-kraken-text px-4 py-3 rounded-xl shadow-[var(--kraken-shadow-elevated)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="font-bold text-xs sm:text-sm uppercase tracking-wider text-rose-500">
                Rate Limit Exceeded
              </p>
              <p className="text-xs text-kraken-muted">
                We&apos;re using a development API key from Riot Games with limited requests.
                Please try again in a few moments.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowRateLimitError(false)}
            className="flex-shrink-0 p-2 rounded-lg text-kraken-muted hover:text-kraken-text hover:bg-kraken-elevated transition-colors"
            aria-label="Close banner"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
