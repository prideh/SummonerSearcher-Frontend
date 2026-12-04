import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { verify2FALogin } from '../api/auth';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';

/**
 * A page that handles the second step of a Two-Factor Authentication login flow.
 * It receives a temporary token from the login page and prompts the user for a
 * 6-digit code from their authenticator app to complete the login.
 */
const TwoFAVerifyPage: React.FC = () => {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const location = useLocation();
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  // Retrieve the temporary token and email from the navigation state passed by the login page.
  const { tempToken, email } = location.state || {};

  // If the required state is missing, the user likely accessed this page directly.
  // Redirect them back to the login page with an error.
  if (!tempToken || !email) {
    navigate('/login', { state: { error: 'An error occurred. Please try logging in again.' } });
    return null;
  }

  /**
   * Handles the form submission to verify the 2FA code and complete the login.
   */
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
      setError('Please enter a valid 6-digit code.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await verify2FALogin(tempToken, code);
      if (data && data.jwt) {
        // On successful verification, complete the login process
        login(data.jwt, email, data.twoFactorEnabled, data.darkmodePreference ?? true, data.displayName ?? null);
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || 'Invalid 2FA code.');
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-kraken-bg p-4">
      <form onSubmit={handleSubmit} className="kraken-card p-6 sm:p-7 w-full max-w-sm">
        <h2 className="text-xl font-bold mb-1.5 text-kraken-text tracking-tight">Two-Factor Authentication</h2>
        <p className="text-xs text-kraken-muted mb-5">Enter the 6-digit code from your authenticator app.</p>
        {error && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-400 text-xs font-medium">
            {error}
          </div>
        )}
        <div className="mb-5">
          <label htmlFor="2fa-code" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">Verification Code</label>
          <input
            type="tel"
            id="2fa-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
            maxLength={6}
            className="kraken-input w-full py-2.5 px-3 text-center text-2xl tracking-widest telemetry-nums"
            required
          />
        </div>
        <button type="submit" disabled={isSubmitting} className="w-full kraken-btn-primary py-2.5 px-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed">
          {isSubmitting ? 'Verifying...' : 'Verify'}
        </button>
      </form>
    </div>
  );
};

export default TwoFAVerifyPage;
