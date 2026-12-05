import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { updateDarkModePreference, updateDisplayName } from '../api/user';

/**
 * The main navigation bar for the application.
 * Redesigned with a professional glassmorphism aesthetic.
 */
const Navbar: React.FC = () => {
  const username = useAuthStore((state) => state.username);
  const displayName = useAuthStore((state) => state.displayName);
  const setDisplayName = useAuthStore((state) => state.setDisplayName);
  const logout = useAuthStore((state) => state.logout);
  const isDarkMode = useAuthStore((state) => state.darkMode);
  const setDarkMode = useAuthStore((state) => state.setDarkMode);
  const openAuthModal = useAuthStore((state) => state.openAuthModal);
  const [isOpen, setIsOpen] = useState(false); // Mobile menu state
  const [isDropdownOpen, setIsDropdownOpen] = useState(false); // User dropdown state
  const [draftDisplayName, setDraftDisplayName] = useState(displayName ?? '');
  const [savingDisplayName, setSavingDisplayName] = useState(false);
  const [displayNameStatus, setDisplayNameStatus] = useState<'saved' | 'error' | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (isDropdownOpen) {
      setDraftDisplayName(displayName ?? '');
      setDisplayNameStatus(null);
    }
  }, [isDropdownOpen, displayName]);

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingDisplayName) return;
    setSavingDisplayName(true);
    setDisplayNameStatus(null);
    try {
      const saved = await updateDisplayName(draftDisplayName);
      setDisplayName(saved);
      setDraftDisplayName(saved ?? '');
      setDisplayNameStatus('saved');
    } catch {
      setDisplayNameStatus('error');
    } finally {
      setSavingDisplayName(false);
    }
  };

  // Close dropdown when clicking outside
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Effect to apply the dark mode class to the root HTML element
  React.useEffect(() => {
    const root = window.document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  const handleThemeToggle = async () => {
    const newDarkModeState = !isDarkMode;
    setDarkMode(newDarkModeState);

    // Only update backend if logged in
    if (username) {
        try {
        await updateDarkModePreference(newDarkModeState);
        } catch (error) {
        if (import.meta.env.DEV) {
            console.error('Failed to update dark mode preference:', error);
        }
        console.error('Could not save theme preference.', error);
        setDarkMode(!newDarkModeState);
        }
    }
  };

  const isActive = (path: string) => location.pathname === path;



  // Main navigation links visible to everyone
  const navLinks = [
    { name: 'Search', path: '/search' },
    { name: 'Dashboard', path: '/dashboard' },
    { name: 'Status', path: '/status' },
    { name: 'Feedback', path: '/feedback' },
  ];

  // User-specific links (Dropdown / Mobile)
  const userLinks = [
    { name: 'Profile', path: '/profile' },
    { name: '2FA', path: '/2fa' },
  ];

  return (
    <nav className="sticky top-0 z-50 w-full bg-white/95 dark:bg-[#101114]/95 backdrop-blur-md border-b border-[#dedee5] dark:border-[#686b82]/25 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          
          {/* Brand + Desktop Navigation */}
          <div className="flex items-center space-x-6 xl:space-x-8">
            <Link to="/search" className="flex items-center space-x-2.5 group shrink-0">
              <div className="w-8 h-8 rounded-xl bg-[#7132f5] border border-[#5741d8] flex items-center justify-center p-1.5 shadow-xs shrink-0">
                <img src="/lol.svg" alt="Summoner Searcher" className="w-full h-full object-contain brightness-0 invert" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-bold text-sm sm:text-base tracking-[-0.02em] text-[#101114] dark:text-white group-hover:text-[#7132f5] dark:group-hover:text-[#a78bfa] transition-colors whitespace-nowrap">
                  Summoner Searcher
                </span>
              </div>
            </Link>

            <div className="hidden lg:flex items-baseline space-x-5 xl:space-x-6">
              {navLinks.map((item) => (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`relative px-1.5 py-4 text-xs font-semibold uppercase tracking-wider transition-colors duration-150 whitespace-nowrap ${
                    isActive(item.path)
                      ? 'text-[#7132f5] dark:text-[#a78bfa]'
                      : 'text-[#686b82] dark:text-[#9497a9] hover:text-[#101114] dark:hover:text-white'
                  }`}
                >
                  {item.name}
                  {isActive(item.path) && (
                    <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#7132f5]" />
                  )}
                </Link>
              ))}
            </div>
          </div>

          {/* Right Side Actions */}
          <div className="hidden lg:flex items-center space-x-2.5 shrink-0">
            {/* Command Palette Trigger */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-command-palette'))}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#dedee5] dark:border-[#686b82]/30 bg-[#f6f6fa] dark:bg-[#14151a] text-xs font-medium text-[#686b82] dark:text-[#9497a9] hover:text-[#101114] dark:hover:text-white hover:border-[#7132f5]/50 transition-colors whitespace-nowrap"
              title="Open Command Palette (⌘K)"
            >
              <span>Quick Search</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-white dark:bg-[#1a1c24] border border-[#dedee5] dark:border-[#686b82]/30 text-[#7132f5] dark:text-[#a78bfa] telemetry-nums">
                ⌘K
              </kbd>
            </button>

            {/* Theme Toggle */}
            <button
              onClick={handleThemeToggle}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#dedee5] dark:border-[#686b82]/30 bg-[#f6f6fa] dark:bg-[#14151a] text-xs font-semibold text-[#101114] dark:text-[#f4f5f8] hover:border-[#7132f5]/50 transition-colors focus:outline-none focus:ring-2 focus:ring-[#7132f5]/25"
              aria-label="Toggle Dark Mode"
            >
              {isDarkMode ? (
                <>
                  <svg className="w-4 h-4 text-[#a78bfa]" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                  </svg>
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 text-[#7132f5]" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.707.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm-.707 10.607a1 1 0 010-1.414l.707-.707a1 1 0 111.414 1.414l-.707.707a1 1 0 01-1.414 0zM3 11a1 1 0 100-2H2a1 1 0 100 2h1z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Light</span>
                </>
              )}
            </button>

            {/* User Profile / Logout / Login */}
            <div className="flex items-center space-x-2 pl-3 border-l border-[#dedee5] dark:border-[#686b82]/25">
              {username ? (
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="flex items-center space-x-2 text-xs font-semibold text-[#101114] dark:text-[#f4f5f8] hover:text-[#7132f5] dark:hover:text-[#a78bfa] focus:outline-none px-3 py-1.5 rounded-xl border border-[#dedee5] dark:border-[#686b82]/30 bg-[#f6f6fa] dark:bg-[#14151a]"
                  >
                    <span>{username}</span>
                    <svg className={`w-3.5 h-3.5 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  
                  {/* Dropdown Menu */}
                  {isDropdownOpen && (
                    <div
                      data-testid="account-dropdown-menu"
                      className="absolute right-0 mt-1.5 w-64 bg-kraken-surface border border-kraken-border rounded-xl shadow-[var(--kraken-shadow-elevated)] py-1.5 focus:outline-none z-50"
                    >
                      <form onSubmit={handleSaveDisplayName} className="px-3 py-2 border-b border-kraken-border">
                        <label
                          htmlFor="navbar-display-name"
                          className="block text-[10px] font-bold uppercase tracking-wider text-kraken-muted mb-1"
                        >
                          Display name
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id="navbar-display-name"
                            data-testid="display-name-input"
                            type="text"
                            maxLength={40}
                            value={draftDisplayName}
                            onChange={(e) => {
                              setDraftDisplayName(e.target.value);
                              if (displayNameStatus) setDisplayNameStatus(null);
                            }}
                            placeholder="Optional"
                            className="kraken-input w-full min-w-0 px-2.5 py-1 text-xs"
                          />
                          <button
                            type="submit"
                            data-testid="display-name-save"
                            disabled={savingDisplayName}
                            className="shrink-0 px-2.5 py-1 text-xs font-bold kraken-btn-primary disabled:opacity-50"
                          >
                            {savingDisplayName ? '...' : 'Save'}
                          </button>
                        </div>
                        {displayNameStatus === 'saved' && (
                          <p data-testid="display-name-status" className="mt-1 text-[11px] font-medium text-kraken-green">
                            Saved
                          </p>
                        )}
                        {displayNameStatus === 'error' && (
                          <p data-testid="display-name-status" className="mt-1 text-[11px] font-medium text-rose-400">
                            Could not save
                          </p>
                        )}
                      </form>
                      {userLinks.map((item) => (
                         <Link
                            key={item.name}
                            to={item.path}
                            onClick={() => setIsDropdownOpen(false)}
                            className="block px-4 py-2 text-xs font-semibold text-[#101114] dark:text-[#f4f5f8] hover:bg-[#855bfb]/10"
                          >
                            {item.name}
                          </Link>
                      ))}
                      <div className="border-t border-[#dedee5] dark:border-[#686b82]/20 my-1"></div>
                       <button
                        onClick={async () => {
                            await logout();
                            setIsDropdownOpen(false);
                            navigate('/search');
                        }}
                        className="block w-full text-left px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                        >
                        Logout
                        </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => openAuthModal('login')}
                    className="px-3.5 py-1.5 text-xs font-semibold text-[#5741d8] dark:text-[#f4f5f8] border border-[#5741d8] dark:border-[#686b82]/35 hover:bg-[#855bfb]/15 rounded-xl transition-colors"
                  >
                    Login
                  </button>
                  <button
                    onClick={() => openAuthModal('register')}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#7132f5] hover:bg-[#5b1ecf] rounded-xl transition-colors shadow-xs"
                  >
                    Register
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile menu button */}
          <div className="flex lg:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-command-palette'))}
              className="inline-flex items-center justify-center p-2.5 rounded-xl border border-kraken-border bg-kraken-surface text-kraken-muted hover:text-kraken-text hover:border-kraken-purple/50 transition-colors"
              aria-label="Quick Search"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" />
              </svg>
            </button>
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center p-2.5 rounded-xl text-kraken-muted hover:text-kraken-text hover:bg-kraken-elevated focus:outline-none transition-colors"
            >
              <span className="sr-only">Open main menu</span>
              {isOpen ? (
                <svg className="block h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="block h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <div className={`${isOpen ? 'block' : 'hidden'} lg:hidden bg-kraken-surface/98 backdrop-blur-xl border-b border-kraken-border`}>
        <div className="px-3 pt-2 pb-4 space-y-1">
          {navLinks.map((item) => (
            <Link
              key={item.name}
              to={item.path}
              onClick={() => setIsOpen(false)}
              className={`block px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                isActive(item.path)
                  ? 'bg-kraken-purple-subtle text-kraken-purple-text border border-kraken-purple-border'
                  : 'text-kraken-muted hover:bg-kraken-elevated hover:text-kraken-text'
              }`}
            >
              {item.name}
            </Link>
          ))}
          {/* Mobile User Links */}
          {username && userLinks.map((item) => (
             <Link
              key={item.name}
              to={item.path}
              onClick={() => setIsOpen(false)}
              className={`block px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                isActive(item.path)
                  ? 'bg-kraken-purple-subtle text-kraken-purple-text border border-kraken-purple-border'
                  : 'text-kraken-muted hover:bg-kraken-elevated hover:text-kraken-text'
              }`}
            >
              {item.name}
            </Link>
          ))}

          <div className="pt-3 pb-1 border-t border-kraken-border mt-2">
            {username ? (
              <>
                <div className="flex items-center justify-between px-3 py-1">
                  <span className="text-sm font-semibold text-kraken-text">
                    {username}
                  </span>
                  <button
                    onClick={handleThemeToggle}
                    aria-label="Toggle Dark Mode"
                    className="p-2.5 rounded-xl border border-kraken-border bg-kraken-elevated text-kraken-text hover:border-kraken-purple/50 transition-colors"
                  >
                   {isDarkMode ? (
                      <svg className="w-5 h-5 text-kraken-purple-text" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5 text-kraken-purple" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.707.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm-.707 10.607a1 1 0 010-1.414l.707-.707a1 1 0 111.414 1.414l-.707.707a1 1 0 01-1.414 0zM3 11a1 1 0 100-2H2a1 1 0 100 2h1z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                </div>
                <button
                  onClick={async () => {
                    await logout();
                    setIsOpen(false);
                    navigate('/search');
                  }}
                  className="mt-2 w-full text-left px-3 py-2.5 text-sm font-semibold text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors"
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="space-y-2.5 px-1">
                 <div className="flex items-center justify-between px-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-kraken-muted">Theme</span>
                    <button
                    onClick={handleThemeToggle}
                    aria-label="Toggle Dark Mode"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border border-kraken-border bg-kraken-elevated text-xs font-semibold text-kraken-text"
                  >
                   {isDarkMode ? (
                      <>
                        <svg className="w-4 h-4 text-kraken-purple-text" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                        </svg>
                        <span>Dark</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 text-kraken-purple" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.707.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm-.707 10.607a1 1 0 010-1.414l.707-.707a1 1 0 111.414 1.414l-.707.707a1 1 0 01-1.414 0zM3 11a1 1 0 100-2H2a1 1 0 100 2h1z" clipRule="evenodd" />
                        </svg>
                        <span>Light</span>
                      </>
                    )}
                  </button>
                 </div>
                <button
                  onClick={() => {
                    openAuthModal('login');
                    setIsOpen(false);
                  }}
                  className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-kraken-purple-text border border-kraken-purple-border bg-kraken-purple-subtle hover:bg-kraken-purple/20 rounded-xl transition-colors"
                >
                  Login
                </button>
                <button
                  onClick={() => {
                    openAuthModal('register');
                    setIsOpen(false);
                  }}
                  className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-kraken-purple hover:bg-kraken-purple-hover rounded-xl transition-colors shadow-xs"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
