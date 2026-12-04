import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { usePasswordValidation } from '../components/usePasswordValidation';
import PasswordRequirements from '../components/PasswordRequirements';
import { registerUser } from '../api/auth';
import axios from 'axios';

/**
 * A form for new users to register for an account.
 * It validates password strength in real-time and ensures passwords match before submission.
 * On success, it navigates the user to the login page with a success message.
 */
interface RegistrationFormProps {
  onSuccess?: () => void;
  switchToLogin?: () => void;
}

const RegistrationForm: React.FC<RegistrationFormProps> = ({ onSuccess, switchToLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { passwordRequirements, isPasswordValid } = usePasswordValidation(password);

  /**
   * Handles the form submission to register a new user.
   */
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isPasswordValid) {
      setError('Password does not meet all requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      await registerUser(email, password);
      // Registration successful
      if (onSuccess) {
        onSuccess();
        // If we want auto-login, we could call the login API here instead.
        // onSuccess usually switches to login view in modal context with a message.
      } else {
        navigate('/login', { state: { message: 'Registration successful! Please verify your email to log in.' } });
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (import.meta.env.DEV) {
          console.error('Registration failed:', error.message);
        }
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
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-center p-4 sm:p-5 gap-6">
      <form onSubmit={handleSubmit} className="w-full">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-kraken-text tracking-tight">Register</h2>
          <p className="text-xs text-kraken-muted mt-0.5">Create an account to save preferences and 2FA</p>
        </div>
        {error && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-400 text-xs font-medium">
            {error}
          </div>
        )}
        <div className="mb-4">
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
          <label htmlFor="password" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">Password</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="kraken-input w-full py-2.5 px-3 pr-16 text-sm"
              required
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="text-xs font-bold text-kraken-muted hover:text-kraken-purple-text focus:outline-none"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
        </div>
        <div className="mb-5">
          <label htmlFor="confirm-password" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">Confirm Password</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              id="confirm-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="kraken-input w-full py-2.5 px-3 pr-16 text-sm"
              required
            />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto justify-center kraken-btn-primary py-2.5 px-5 text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
          >
            {isSubmitting && (
              <svg className="animate-spin -ml-1 mr-2.5 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            )}
            {isSubmitting ? 'Registering...' : 'Register'}
          </button>
          {switchToLogin ? (
            <button 
              type="button" 
              onClick={switchToLogin}
              className="text-center sm:text-right font-bold text-xs text-kraken-purple-text hover:underline focus:outline-none"
            >
              Already have an account?
            </button>
          ) : (
            <Link to="/login" className="text-center sm:text-right font-bold text-xs text-kraken-purple-text hover:underline">
              Already have an account?
            </Link>
          )}
        </div>
      </form>
      
      <PasswordRequirements requirements={passwordRequirements} className="shrink-0" />
    </div>
  );
};

export default RegistrationForm;