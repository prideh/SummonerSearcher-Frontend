import { useErrorStore } from '../store/errorStore';
import { useAuthStore } from '../store/authStore';

/**
 * RateLimitBanner component displays prominent global banners when rate limit errors
 * or mid-session JWT expirations occur.
 */
export default function RateLimitBanner() {
  const { showRateLimitError, setShowRateLimitError, sessionExpiredMessage, setSessionExpiredMessage } = useErrorStore();
  const openAuthModal = useAuthStore((state) => state.openAuthModal);

  if (!showRateLimitError && !sessionExpiredMessage) return null;

  return (
    <div className="fixed top-16 left-0 right-0 z-[60] animate-slide-down px-3 pt-2 space-y-2 pointer-events-none">
      {showRateLimitError && (
        <div className="pointer-events-auto max-w-5xl mx-auto bg-kraken-surface border border-rose-500/45 text-kraken-text px-4 py-3 rounded-xl shadow-[var(--kraken-shadow-elevated)]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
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
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {sessionExpiredMessage && (
        <div
          data-testid="session-expired-banner"
          role="alert"
          className="pointer-events-auto max-w-5xl mx-auto bg-kraken-surface border border-amber-500/50 text-kraken-text px-4 py-3 rounded-xl shadow-[var(--kraken-shadow-elevated)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0-8v2m-7 4a9 9 0 1118 0 9 9 0 01-18 0z" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="font-bold text-xs sm:text-sm uppercase tracking-wider text-amber-500">
                  Session Expired
                </p>
                <p className="text-xs text-kraken-muted">
                  {sessionExpiredMessage}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSessionExpiredMessage(null);
                  openAuthModal('login');
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7132f5] hover:bg-[#5f24db] text-white transition-colors"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setSessionExpiredMessage(null)}
                className="p-2 rounded-lg text-kraken-muted hover:text-kraken-text hover:bg-kraken-elevated transition-colors"
                aria-label="Close session expired banner"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
