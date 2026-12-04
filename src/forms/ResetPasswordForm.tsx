import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { usePasswordValidation } from '../components/usePasswordValidation';
import PasswordRequirements from '../components/PasswordRequirements';
import { validateResetToken, resetPassword } from '../api/auth';
import axios from 'axios';

/**
 * A form for users to set a new password after following a password reset link.
 * It first validates the token from the URL, then allows the user to enter and
 * confirm a new password.
 */
const ResetPasswordForm: React.FC = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isTokenValidating, setIsTokenValidating] = useState(true);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  /**
   * Effect to validate the password reset token from the URL search parameters
   * as soon as the component mounts.
   */
  useEffect(() => {
    const resetToken = searchParams.get('token');
    if (!resetToken) {
      navigate('/login');
      return;
    }

    const controller = new AbortController();

    const validateToken = async () => {
      try {
        await validateResetToken(resetToken, controller.signal);
        setToken(resetToken);
      } catch (error) {
        if (axios.isCancel(error)) {
            return;
        }
        let message = 'Your password reset link is invalid or has expired.';
        if (import.meta.env.DEV) {
          console.error('Token validation failed:', error);
        }
        if (axios.isAxiosError(error)) {
          message = error.response?.data?.message || error.message;
        } else if (error instanceof Error) {
          message = error.message;
        }
        navigate('/login', { state: { error: message } });
      } finally {
        if (!controller.signal.aborted) {
            setIsTokenValidating(false);
        }
      }
    };

    validateToken();

    return () => {
        controller.abort();
    };
  }, [searchParams, navigate]);

  const { passwordRequirements, isPasswordValid } = usePasswordValidation(password);
  /**
   * Handles the form submission to set the new password.
   */
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isPasswordValid) {
      setError('Password does not meet all requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!token) {
      setError('Cannot reset password without a valid token.');
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword(token, password);
      setSuccessMessage('Your password has been reset successfully! Redirecting to login...');
      setTimeout(() => navigate('/login'), 3000);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (import.meta.env.DEV) {
          console.error('Password reset failed:', error.message);
        }
        setError(error.response?.data?.message || error.message);
      } else if (error instanceof Error) {
        setError(error.message);
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-kraken-bg p-4">
      <div className="flex flex-col md:flex-row items-center md:items-start gap-6 w-full max-w-4xl justify-center">
        {isTokenValidating ? (
          <div className="kraken-card p-6 w-full max-w-sm text-center">
            <h2 className="text-xl font-bold mb-4 text-kraken-text">Verifying Token...</h2>
            <svg className="animate-spin h-8 w-8 text-kraken-purple mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="kraken-card p-6 w-full max-w-sm">
              <h2 className="text-xl font-bold mb-4 text-kraken-text tracking-tight">Reset Password</h2>
              {successMessage && (
                <div className="mb-4 px-3 py-2 rounded-lg bg-kraken-green/15 border border-kraken-green/35 text-kraken-green text-xs font-medium">
                  {successMessage}
                </div>
              )}
              {error && (
                <div className="mb-4 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-400 text-xs font-medium">
                  {error}
                </div>
              )}
              
              <div className="mb-4">
                <label htmlFor="password" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">New Password</label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} id="password" value={password} onChange={(e) => setPassword(e.target.value)} className="kraken-input w-full py-2.5 px-3 pr-16 text-sm" required />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} tabIndex={-1} className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-bold text-kraken-muted hover:text-kraken-purple-text focus:outline-none">{showPassword ? 'Hide' : 'Show'}</button>
                </div>
              </div>
    
              <div className="mb-6">
                <label htmlFor="confirm-password" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">Confirm New Password</label>
                <input type={showPassword ? 'text' : 'password'} id="confirm-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="kraken-input w-full py-2.5 px-3 text-sm" required />
              </div>
    
              <div className="flex items-center justify-between gap-3">
                <button type="submit" disabled={isSubmitting || !token || !!successMessage} className="kraken-btn-primary py-2.5 px-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center">
                  {isSubmitting && <svg className="animate-spin -ml-1 mr-2.5 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>}
                  {isSubmitting ? 'Resetting...' : 'Reset Password'}
                </button>
                <Link to="/login" className="inline-block align-baseline font-bold text-xs text-kraken-purple-text hover:underline">Back to Login</Link>
              </div>
            </form>
            <PasswordRequirements requirements={passwordRequirements} />
          </>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordForm;