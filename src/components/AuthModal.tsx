import React, { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import LoginForm from '../forms/LoginForm';
import RegistrationForm from '../forms/RegistrationForm';
import { useLocation } from 'react-router-dom';
import ForgotPasswordForm from '../forms/ForgotPasswordForm';

/**
 * A modal that contains the Login and Registration forms.
 * Allows users to authenticate without leaving the current page.
 */
const AuthModal: React.FC = () => {
  const isOpen = useAuthStore((state) => state.authModalOpen);
  const view = useAuthStore((state) => state.authView);
  const openAuthModal = useAuthStore((state) => state.openAuthModal);
  const closeAuthModal = useAuthStore((state) => state.closeAuthModal);
  const location = useLocation();

  const [loginMessage, setLoginMessage] = React.useState<string | null>(null);

  // Close modal when location changes (e.g. successful login redirect if any, or navigation)
  useEffect(() => {
    // If we want the modal to persist across some navigations, we might not want this.
    // But generally closing on nav is safe.
    // actually, if login redirects to dashboard, we definitely want it closed.
    // But if we just switch tabs using client-side routing, maybe not?
    // Let's rely on explicit close for now, or successful login.
    setLoginMessage(null); // Clear message on navigation
  }, [location, isOpen]); // Also clear when modal opens/closes

  if (!isOpen) return null;

  // Determine max-width based on view
  const maxWidthClass = view === 'register' ? 'max-w-2xl' : 'max-w-md';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 animate-fade-in"
      onClick={closeAuthModal}
    >
      <div 
        className={`bg-kraken-surface w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-2xl shadow-[var(--kraken-shadow-elevated)] border border-kraken-border relative transition-all duration-300 ease-in-out`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button 
          onClick={closeAuthModal}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-kraken-muted hover:text-kraken-text hover:bg-kraken-elevated transition-colors z-10"
          aria-label="Close"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="p-2 sm:p-3">
          {view === 'login' ? (
            <LoginForm 
              onSuccess={closeAuthModal}
              switchToRegister={() => { setLoginMessage(null); openAuthModal('register'); }}
              switchToForgotPassword={() => { setLoginMessage(null); openAuthModal('forgot-password'); }}
              initialMessage={loginMessage}
            />
          ) : view === 'register' ? (
            <RegistrationForm 
              onSuccess={() => {
                 setLoginMessage("Registration successful! Please verify your email to log in.");
                 openAuthModal('login');
              }}
              switchToLogin={() => { setLoginMessage(null); openAuthModal('login'); }}
            />
          ) : (
            <ForgotPasswordForm
              switchToLogin={() => openAuthModal('login')}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
