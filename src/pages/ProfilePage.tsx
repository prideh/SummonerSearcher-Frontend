import { Link } from 'react-router-dom';
import ChangePasswordForm from '../forms/ChangePasswordForm';
import DeleteAccountForm from '../forms/DeleteAccountForm';
import { useAuthStore } from '../store/authStore';

/**
 * The ProfilePage serves as a container for user account management components,
 * such as changing a password and deleting the account.
 */
const ProfilePage = () => {
  const username = useAuthStore((state) => state.username);
  const is2faEnabled = useAuthStore((state) => state.is2faEnabled);
  const darkMode = useAuthStore((state) => state.darkMode);

  return (
    <div className="flex-1 w-full bg-kraken-bg text-kraken-text px-4 py-8 overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-kraken-text tracking-tight">Account Settings</h1>
            <p className="text-xs sm:text-sm text-kraken-muted mt-0.5">Manage your credentials, two-factor authentication, and preferences</p>
          </div>
          <Link
            to="/2fa"
            className="inline-flex items-center justify-center kraken-btn-secondary py-2 px-4 text-xs uppercase tracking-wider"
          >
            Manage 2FA
          </Link>
        </div>

        {/* Account Telemetry Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 telemetry-nums">
          <div className="kraken-card p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Signed In As</div>
            <div className="text-sm font-bold text-kraken-text mt-1 truncate font-sans">{username || 'Account'}</div>
          </div>
          <div className="kraken-card p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Two-Factor Auth</div>
            <div className={`text-sm font-bold mt-1 ${is2faEnabled ? 'text-kraken-green' : 'text-kraken-amber'}`}>
              {is2faEnabled ? 'Enabled' : 'Not Enabled'}
            </div>
          </div>
          <div className="kraken-card p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Theme Mode</div>
            <div className="text-sm font-bold text-kraken-purple-text mt-1">
              {darkMode ? 'Kraken Dark' : 'Light Mode'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <ChangePasswordForm />
          <DeleteAccountForm />
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;