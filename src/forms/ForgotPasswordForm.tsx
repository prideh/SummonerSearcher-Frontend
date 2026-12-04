import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../api/auth';
import axios from 'axios';

/**
 * A form for users who have forgotten their password.
 * It takes an email address and sends a request to the backend to initiate the password reset process.
 */
interface ForgotPasswordFormProps {
  switchToLogin?: () => void;
}

const ForgotPasswordForm: React.FC<ForgotPasswordFormProps> = ({ switchToLogin }) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * Handles the form submission to request a password reset link.
   */
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const response = await forgotPassword(email);
      setSuccessMessage(response || 'Done!');

    } catch (error) {
      if (axios.isAxiosError(error)) {
        setError(error.response?.data || error.message);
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
    <div className="flex items-center justify-center p-4 sm:p-5">
      <form onSubmit={handleSubmit} className="w-full max-w-sm">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-kraken-text tracking-tight">Forgot Password</h2>
          <p className="text-xs text-kraken-muted mt-0.5">Enter your email to receive a password reset link</p>
        </div>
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
        <div className="mb-5">
          <label htmlFor="email" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">Email</label>
          <input
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="kraken-input w-full py-2.5 px-3 text-sm"
            required
          />
        </div>
        <div className="mb-4">
          <button type="submit" disabled={isSubmitting} className="w-full kraken-btn-primary py-2.5 px-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed">
            {isSubmitting ? 'Sending...' : 'Send Reset Link'}
          </button>
        </div>
        <div className="text-center">
            {switchToLogin ? (
                <button 
                  type="button" 
                  onClick={switchToLogin}
                  className="inline-block align-baseline font-bold text-xs text-kraken-purple-text hover:underline focus:outline-none"
                >
                  Back to Login
                </button>
            ) : (
                <Link to="/login" className="inline-block align-baseline font-bold text-xs text-kraken-purple-text hover:underline">
                    Back to Login
                </Link>
            )}
        </div>
      </form>
    </div>
  );
};

export default ForgotPasswordForm;