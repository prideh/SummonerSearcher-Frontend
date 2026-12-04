import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteUser } from '../api/user';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';

/**
 * A form component, presented within a modal, for users to permanently delete their account.
 * It requires password confirmation for this destructive action.
 * On success, it logs the user out and redirects them.
 */
const DeleteAccountForm = () => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  /**
   * Handles the form submission to delete the user's account.
   */
  const handleDelete = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await deleteUser(password);
      // On successful deletion, call the logout action from the auth store and navigate away.
      logout();
      navigate('/login', { replace: true, state: { message: 'Your account has been successfully deleted.' } });
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setError(error.response?.data || 'Failed to delete account. Please check your password.');
      } else if (error instanceof Error) {
        setError(error.message);
      } else {
        setError('An unexpected error occurred.');
      }
      setIsSubmitting(false);
    }
  };

  const openModal = () => setIsModalOpen(true);
  // Resets the form state when the modal is closed.
  const closeModal = () => {
    setIsModalOpen(false);
    setPassword('');
    setError(null);
  };

  return (
    <div className="kraken-card border-rose-500/35 p-5 w-full">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-base font-bold text-rose-500">Danger Zone</h3>
        <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-[10px] font-bold uppercase tracking-wider text-rose-400">
          Irreversible
        </span>
      </div>
      <p className="text-xs text-kraken-muted mb-4">Deleting your account is permanent and cannot be undone.</p>
      <button onClick={openModal} className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider transition-colors">
        Delete My Account
      </button>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4" onClick={closeModal}>
          <div
            className="kraken-card p-6 w-full max-w-md max-h-[90vh] overflow-y-auto shadow-[var(--kraken-shadow-elevated)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-bold mb-2 text-kraken-text">Are you sure?</h2>
            <p className="text-xs text-kraken-muted mb-5">This action is irreversible. To confirm, please enter your password.</p>
            <form onSubmit={handleDelete}>
              {error && (
                <div className="mb-4 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-400 text-xs font-medium">
                  {error}
                </div>
              )}
              <div className="mb-5">
                <label htmlFor="delete-password" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">Password</label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} id="delete-password" value={password} onChange={(e) => setPassword(e.target.value)} className="kraken-input w-full py-2.5 px-3 pr-16 text-sm" required />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} tabIndex={-1} className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-bold text-kraken-muted hover:text-rose-400 focus:outline-none">{showPassword ? 'Hide' : 'Show'}</button>
                </div>
              </div>
              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
                <button type="button" onClick={closeModal} className="w-full sm:w-auto kraken-btn-secondary py-2.5 px-4 text-xs uppercase tracking-wider">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="w-full sm:w-auto bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center transition-colors">
                  {isSubmitting && <svg className="animate-spin -ml-1 mr-2.5 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>}
                  {isSubmitting ? 'Deleting...' : 'Delete Account Permanently'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeleteAccountForm;