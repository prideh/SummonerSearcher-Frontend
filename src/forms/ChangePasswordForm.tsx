import React, { useState } from 'react';
import { usePasswordValidation } from '../components/usePasswordValidation';
import PasswordRequirements from '../components/PasswordRequirements';
import { changePassword } from '../api/user';
import axios from 'axios';

/**
 * A form component, presented within a modal, for users to change their account password.
 * It includes validation for the new password's strength and confirmation matching.
 */
const ChangePasswordForm = () => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { passwordRequirements, isPasswordValid } = usePasswordValidation(newPassword);
  const [showOldPassword, setShowOldPassword] = useState(false);

  /**
   * Handles the form submission to change the user's password.
   */
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!isPasswordValid) {
      setError('New password does not meet all requirements.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    if (oldPassword === newPassword) {
      setError('New passwords needs to be different.');
      return;
    }
    
    setIsSubmitting(true);
    try {
      await changePassword(oldPassword, newPassword);
      setSuccessMessage('Your password has been changed successfully!');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => closeModal(), 3000); // Close modal after 3 seconds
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

  const openModal = () => setIsModalOpen(true);
  // Resets the form state when the modal is closed.
  const closeModal = () => {
    setIsModalOpen(false);
    // Reset form state when closing the modal
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <div className="kraken-card p-5 w-full">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-base font-bold text-kraken-text">Security</h3>
        <span className="px-2 py-0.5 rounded-md bg-kraken-purple-subtle border border-kraken-purple-border text-[10px] font-bold uppercase tracking-wider text-kraken-purple-text">
          Password
        </span>
      </div>
      <p className="text-xs text-kraken-muted mb-4">Update your password for enhanced account security.</p>
      <button onClick={openModal} className="w-full kraken-btn-primary py-2.5 px-4 text-xs uppercase tracking-wider">
        Change Password
      </button>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4" onClick={closeModal}>
          <div
            className="kraken-card p-5 sm:p-7 w-full max-w-2xl max-h-[90vh] overflow-y-auto flex flex-col md:flex-row items-stretch md:items-start gap-6 shadow-[var(--kraken-shadow-elevated)]"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleSubmit} className="w-full">
              <h2 className="text-xl font-bold mb-4 text-kraken-text tracking-tight">Change Your Password</h2>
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
                <label htmlFor="current-password" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">Current Password</label>
                <div className="relative">
                  <input type={showOldPassword ? 'text' : 'password'} id="current-password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="kraken-input w-full py-2.5 px-3 pr-16 text-sm" required autoComplete="current-password" />
                  <button type="button" onClick={() => setShowOldPassword(!showOldPassword)} tabIndex={-1} className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-bold text-kraken-muted hover:text-kraken-purple-text focus:outline-none">{showOldPassword ? 'Hide' : 'Show'}</button>
                </div>
              </div>

              <div className="mb-4">
                <label htmlFor="new-password" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">New Password</label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} id="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="kraken-input w-full py-2.5 px-3 pr-16 text-sm" required autoComplete="new-password" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} tabIndex={-1} className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-bold text-kraken-muted hover:text-kraken-purple-text focus:outline-none">{showPassword ? 'Hide' : 'Show'}</button>
                </div>
              </div>

              <div className="mb-5">
                <label htmlFor="confirm-new-password" className="block text-kraken-muted text-xs font-bold uppercase tracking-wider mb-1.5">Confirm New Password</label>
                <input type={showPassword ? 'text' : 'password'} id="confirm-new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="kraken-input w-full py-2.5 px-3 text-sm" required autoComplete="new-password" />
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
                <button type="button" onClick={closeModal} className="w-full sm:w-auto kraken-btn-secondary py-2.5 px-4 text-xs uppercase tracking-wider">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="w-full sm:w-auto kraken-btn-primary py-2.5 px-4 text-xs uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center">
                  {isSubmitting && <svg className="animate-spin -ml-1 mr-2.5 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>}
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
            <PasswordRequirements requirements={passwordRequirements} className="shrink-0" />
          </div>
        </div>
      )}
    </div>
  );
};

export default ChangePasswordForm;