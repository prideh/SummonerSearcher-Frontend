import { Link } from 'react-router-dom';
import SEO from '../components/SEO';

/**
 * A simple 404 "Not Found" page that is displayed for any routes that are not defined.
 */
const NotFoundPage = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-kraken-bg text-kraken-text p-4">
      <SEO title="Page Not Found | Summoner Searcher" description="The page you are looking for does not exist." />
      <div className="kraken-card p-8 max-w-md w-full text-center space-y-5">
        <div className="inline-flex px-3 py-1 rounded-md bg-kraken-purple-subtle border border-kraken-purple-border text-xs font-bold uppercase tracking-wider text-kraken-purple-text telemetry-nums">
          Error 404
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-kraken-text tracking-tight">404 - Page Not Found</h1>
        <p className="text-sm text-kraken-muted">Oops! We couldn&apos;t find the page you were looking for.</p>
        <Link to="/search" className="inline-flex items-center justify-center kraken-btn-primary py-2.5 px-6 text-sm">
          Go to Search
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
