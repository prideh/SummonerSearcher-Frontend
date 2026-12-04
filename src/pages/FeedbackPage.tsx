import React, { useState } from 'react';
import { submitFeedback } from '../api/feedback';

const FeedbackPage: React.FC = () => {
  const [type, setType] = useState('general');
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Maximum character length for feedback content
  const maxContentLength = 1000;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!content.trim()) {
      setErrorMsg('Please enter some feedback before submitting.');
      return;
    }
    
    // Prevent spam clicking
    if (isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      await submitFeedback({ type, content });
      setSuccessMsg('Thank you! Your feedback has been submitted.');
      setContent(''); // Clear the form on success
      setType('general');
    } catch (error) {
      if (error instanceof Error) {
        setErrorMsg(error.message);
      } else {
        setErrorMsg('An unexpected error occurred while submitting feedback.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 h-full w-full text-kraken-text bg-kraken-bg px-4 py-8 overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-kraken-text tracking-tight">
            We Value Your Feedback
          </h1>
          <p className="text-xs sm:text-sm text-kraken-muted">
            Help us improve Summoner Searcher. Report a bug, suggest a stat, or request a feature.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Main Feedback Card */}
          <div className="lg:col-span-2 kraken-card p-5 sm:p-7 relative overflow-hidden">
            {successMsg && (
              <div className="mb-5 p-3.5 bg-kraken-green/15 border border-kraken-green/40 text-kraken-green rounded-xl font-medium text-xs sm:text-sm">
                {successMsg}
              </div>
            )}
            {errorMsg && (
              <div className="mb-5 p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-400 rounded-xl font-medium text-xs sm:text-sm">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Clickable Category Cards */}
              <div className="space-y-2">
                <label htmlFor="feedback-type" className="block text-xs font-bold uppercase tracking-wider text-kraken-muted">
                  Feedback Category
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'general', label: 'General' },
                    { id: 'bug', label: 'Bug Report' },
                    { id: 'feature', label: 'Feature' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setType(cat.id)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-colors ${
                        type === cat.id
                          ? 'bg-kraken-purple-subtle border-kraken-purple text-kraken-purple-text'
                          : 'bg-kraken-elevated border-kraken-border text-kraken-muted hover:text-kraken-text'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <select
                  id="feedback-type"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="sr-only"
                >
                  <option value="general">General Feedback</option>
                  <option value="bug">Bug Report</option>
                  <option value="feature">Feature Request</option>
                </select>
              </div>

              {/* Feedback Content */}
              <div className="space-y-2">
                <div className="flex justify-between items-end">
                  <label htmlFor="feedback-content" className="block text-xs font-bold uppercase tracking-wider text-kraken-muted">
                    Your Thoughts
                  </label>
                  <span className={`text-xs telemetry-nums ${content.length > maxContentLength * 0.9 ? 'text-kraken-amber' : 'text-kraken-muted'}`}>
                    {content.length} / {maxContentLength}
                  </span>
                </div>
                <textarea
                  id="feedback-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  maxLength={maxContentLength}
                  rows={6}
                  placeholder="Tell us what's on your mind... The more details, the better!"
                  className="kraken-input block w-full py-3 px-4 text-sm resize-none"
                  required
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || !content.trim()}
                  className="w-full flex justify-center items-center py-3 px-4 kraken-btn-primary text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2.5 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Submitting...
                    </>
                  ) : (
                    'Submit Feedback'
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Side Telemetry / Guidelines Cards */}
          <div className="space-y-3">
            <div className="kraken-card p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-purple-text">Bug Reports</div>
              <p className="text-xs text-kraken-muted leading-relaxed">
                Include the Riot ID, region, and match ID if something looked off in a scoreboard or timeline.
              </p>
            </div>
            <div className="kraken-card p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-green">Feature Requests</div>
              <p className="text-xs text-kraken-muted leading-relaxed">
                Let us know which champion stats, lane metrics, or AI Coach tools you want next.
              </p>
            </div>
            <div className="kraken-card p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-amber">Privacy Note</div>
              <p className="text-xs text-kraken-muted leading-relaxed">
                Please do not include passwords, tokens, or sensitive personal information.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeedbackPage;
