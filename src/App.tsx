import { useEffect } from 'react';
import { Toaster } from 'sonner';
import NavigationLayout from './nav/NavigationLayout';
import RateLimitBanner from './components/RateLimitBanner';
import { useDataDragonStore } from './store/dataDragonStore';
import CommandPalette from './components/ui/CommandPalette';

import AuthModal from './components/AuthModal';

/**
 * The root component of the application.
 * It sets up the main layout, routing, and global components like RateLimitBanner.
 * Bootstraps static game data by first fetching the latest DDragon version,
 * then loading items, spells, and runes.
 */
function App() {
  const { fetchVersion, fetchItemData, fetchSummonerSpellData, fetchRuneData, fetchChampionData, versionReady } = useDataDragonStore();

  // Step 1: Resolve the current patch version as soon as the app loads.
  useEffect(() => {
    fetchVersion();
  }, [fetchVersion]);

  // Step 2: Pre-fetch static game data (including champion tags) only after the CDN URL has been set.
  useEffect(() => {
    if (!versionReady) return;
    fetchItemData();
    fetchSummonerSpellData();
    fetchRuneData();
    fetchChampionData();
  }, [versionReady, fetchItemData, fetchSummonerSpellData, fetchRuneData, fetchChampionData]);

  return (
    <div className="bg-[#f6f6fa] dark:bg-[#101114] text-[#101114] dark:text-[#f4f5f8] h-screen flex flex-col overflow-y-auto antialiased selection:bg-[#7132f5]/25 selection:text-[#7132f5] dark:selection:bg-[#7132f5]/30 dark:selection:text-[#b99eff]">
        <RateLimitBanner />
        <NavigationLayout />
        <AuthModal />
        <CommandPalette />
        <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
}

export default App;

