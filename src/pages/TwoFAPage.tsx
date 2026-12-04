import { useState, useEffect } from 'react';
import { enable2FA, verify2FAEnable, disable2FA } from '../api/user';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';

/**
 * The TwoFAPage allows users to enable or disable Two-Factor Authentication for their account.
 * It guides the user through scanning a QR code and verifying with a code from their authenticator app.
 */
const TwoFAPage = () => {
  const is2faEnabled = useAuthStore((state) => state.is2faEnabled);
  const update2FAStatus = useAuthStore((state) => state.update2FAStatus);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [twoFaSecret, setTwoFaSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isDisabling, setIsDisabling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  /**
   * Effect to synchronize the component's local state with the global auth state.
   * If the global `is2faEnabled` status changes (e.g., on login), this resets the local
   * state to ensure the correct view (enable vs. disable) is shown and clears old data.
   */
  useEffect(() => {
    // Reset local state when the global 2FA status changes
    setQrCode(null);
    setTwoFaSecret(null);
    setCode('');
    setError(null);
    setSuccessMessage(null);
    setCopied(false);
  }, [is2faEnabled]);

  /**
   * Initiates the 2FA setup process by fetching a QR code and secret from the backend.
   */
  const handleEnable2FA = async () => {
    setLoading(true);
    setError(null);
    setQrCode(null);

    try {
      const data = await enable2FA();
      setQrCode(data.qrCodeDataUri);
      setTwoFaSecret(data.secret);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (import.meta.env.DEV) {
          console.error('Failed to enable 2FA:', err.message);
        }
        setError(err.response?.data || 'Failed to enable 2FA. Please try again.');
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handles the form submission to verify the 2FA code and finalize the enabling process.
   */
  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFaSecret || code.length !== 6) {
      setError('Please enter the 6-digit code from your authenticator app.');
      return;
    }
    setIsVerifying(true);
    setError(null);

    try {
      const data = await verify2FAEnable(twoFaSecret, parseInt(code, 10));
      setSuccessMessage(data.message || '2FA has been enabled successfully.');
      update2FAStatus(true);
      setQrCode(null); // Hide the QR/verification form on success
      setCode(''); // Clear the code input on success
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (import.meta.env.DEV) {
          console.error('2FA verification failed:', err.message);
        }
        setError(err.response?.data || 'Verification failed. Please try again.');
      } else {
        setError('An unexpected error occurred during verification.');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  /**
   * Handles the form submission to disable 2FA, requiring a final code for confirmation.
   */
  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsDisabling(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const data = await disable2FA(parseInt(code, 10)); // Assuming 'code' state is used for disable as well
      setSuccessMessage(data.message || '2FA has been disabled successfully.');
      update2FAStatus(false);
      setCode(''); // Clear the code input on success
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (import.meta.env.DEV) {
          console.error('Failed to disable 2FA:', err.message);
        }
        setError(err.response?.data.message || 'Failed to disable 2FA.');
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setIsDisabling(false);
    }
  };

  /**
   * Copies the 2FA secret key to the clipboard for manual entry in authenticator apps.
   */
  const handleCopySecret = () => {
    if (twoFaSecret) {
      navigator.clipboard.writeText(twoFaSecret);
      setCopied(true);
      // Reset the copied state after a few seconds
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    }
  };

  return (
    <div className="flex-1 w-full bg-kraken-bg text-kraken-text px-4 sm:px-6 lg:px-8 py-8 flex flex-col items-center overflow-y-auto">
      <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-center text-kraken-text tracking-tight">Two-Factor Authentication</h2>

      {error && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400 text-xs sm:text-sm font-medium w-full max-w-md text-center">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="kraken-card border-kraken-green/40 bg-kraken-green/10 px-6 py-5 text-center w-full max-w-md space-y-1.5">
          <h3 className="font-bold text-lg text-kraken-green">Success!</h3>
          <p className="text-xs sm:text-sm text-kraken-text">{successMessage}</p>
        </div>
      )}

      {!successMessage && (
        is2faEnabled ? (
          <div className="kraken-card p-6 md:p-8 text-center w-full max-w-md space-y-4">
            <div className="inline-flex px-3 py-1 rounded-md bg-kraken-green/15 border border-kraken-green/35 text-xs font-bold uppercase tracking-wider text-kraken-green">
              2FA Enabled
            </div>
            <p className="text-xs sm:text-sm text-kraken-muted">To disable it, please enter a 6-digit code from your authenticator app.</p>
            <form onSubmit={handleDisable2FA} className="flex flex-col items-center gap-4">
              <input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                value={code}
                onChange={(e) => {
                  const value = e.target.value.replace(/[^0-9]/g, '');
                  if (value.length <= 6) setCode(value);
                }}
                placeholder="6-digit code"
                maxLength={6}
                className="kraken-input p-2.5 text-center text-2xl tracking-widest w-full max-w-[12rem] telemetry-nums"
                required
              />
              <button
                type="submit"
                disabled={isDisabling || code.length !== 6}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isDisabling ? 'Disabling...' : 'Disable 2FA'}
              </button>
            </form>
          </div>
        ) : (
          <>
            {!qrCode && !loading && (
              <div className="kraken-card p-6 text-center w-full max-w-md space-y-4">
                <p className="text-sm text-kraken-muted">Click the button below to start the 2FA setup process.</p>
                <button onClick={handleEnable2FA} className="kraken-btn-primary py-2.5 px-6 text-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  Enable 2FA
                </button>
              </div>
            )}

            {loading && <p className="text-sm text-kraken-muted animate-pulse">Generating your QR code...</p>}

            {qrCode && !loading && (
              <div className="kraken-card p-6 md:p-8 text-center w-full max-w-md">
                {/* Mobile View: Text Secret */}
                <div className="md:hidden">
                  <p className="mb-4 text-xs text-kraken-muted">
                    Open your authenticator app and enter the setup key below.
                  </p>
                  <div className="kraken-card-elevated p-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-mono text-kraken-text break-all text-left">{twoFaSecret}</span>
                    <button
                      onClick={handleCopySecret}
                      type="button"
                      className={`text-xs font-bold py-2 px-3 rounded-lg shrink-0 transition-colors ${copied ? 'bg-kraken-green text-white' : 'kraken-btn-primary'}`}
                    >
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </div>

                {/* Desktop View: QR Code */}
                <div className="hidden md:block">
                  <p className="mb-4 text-xs text-kraken-muted">
                    Scan the QR code below with your authenticator app (like Google Authenticator, Authy, or 1Password).
                  </p>
                  <img src={qrCode} alt="2FA QR Code" className="mx-auto border-4 border-white rounded-xl" />
                </div>

                <p className="mt-6 text-kraken-muted text-xs mb-4">
                  After scanning, enter the 6-digit code from your app to verify.
                </p>
                <form onSubmit={handleVerifyCode} className="flex flex-col items-center gap-4">
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={code}
                    onChange={(e) => {
                      const value = e.target.value.replace(/[^0-9]/g, '');
                      if (value.length <= 6) setCode(value);
                    }}
                    placeholder="6-digit code"
                    maxLength={6}
                    className="kraken-input p-2.5 text-center text-2xl tracking-widest w-full max-w-[12rem] telemetry-nums"
                  />
                  <button type="submit" disabled={isVerifying} className="bg-kraken-green hover:opacity-90 text-white font-bold py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed transition-opacity">
                    {isVerifying ? 'Verifying...' : 'Verify & Enable'}
                  </button>
                </form>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
};

export default TwoFAPage;
