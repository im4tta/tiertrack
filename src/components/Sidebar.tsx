import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart2, 
  Workflow, 
  Database, 
  Sun, 
  Moon, 
  PanelLeftClose, 
  PanelLeftOpen,
  LogOut,
  Menu,
  X
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { cn } from '../lib/utils';
import { useState, useEffect } from 'react';
import { auth } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { TierTrackLogo, TierTrackLogoSmall } from './TierTrackLogo';

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { resources, isDarkMode, toggleDarkMode } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Close mobile menu on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const supabaseAlerts = resources.filter(
    (r) => r.type === 'Supabase' && (r.status === 'Warning' || r.status === 'Paused' || r.status === 'Error')
  ).length;

  const navItems = [
    { name: 'Dashboard', path: '/', icon: BarChart2 },
    { name: 'Flow Map', path: '/flow', icon: Workflow },
    { name: 'Resources', path: '/resources', icon: Database },
  ];

  const handleSignOut = async () => {
    await signOut(auth);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Header - Only visible on mobile */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-14 bg-white/90 dark:bg-[#0c0c0e]/90 backdrop-blur-xl border-b border-zinc-200 dark:border-white/10 z-40 flex items-center justify-between px-4">
        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="w-10 h-10 flex items-center justify-center rounded-lg transition-colors hover:bg-zinc-100 dark:hover:bg-white/10"
        >
          {mobileOpen ? (
            <X size={24} className="text-zinc-700 dark:text-white" />
          ) : (
            <Menu size={24} className="text-zinc-700 dark:text-white" />
          )}
        </button>

        {/* Mobile Logo */}
        <Link to="/" className="flex items-center gap-2">
          <TierTrackLogo size={28} />
          <span className="font-sans font-bold text-sm uppercase tracking-tighter text-zinc-900 dark:text-white">
            Tier<span className="text-[#fbbf24]">Track</span>
          </span>
        </Link>

        {/* Spacer for balance */}
        <div className="w-10" />
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="md:hidden fixed inset-0 bg-black/50 z-40"
          />
        )}
      </AnimatePresence>

      {/* Mobile Sidebar - Slides in from left */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="md:hidden fixed top-14 left-0 bottom-0 w-64 bg-white dark:bg-[#0c0c0e] border-r border-zinc-200 dark:border-white/10 z-50 flex flex-col shadow-2xl"
          >
            {/* Mobile Navigation */}
            <nav className="flex-1 p-3 flex flex-col gap-1 overflow-y-auto">
              {navItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-lg transition-all",
                      isActive 
                        ? "text-amber-600 dark:text-[#fbbf24] bg-zinc-100 dark:bg-white/10 font-bold" 
                        : "text-zinc-600 dark:text-white/70 hover:text-amber-500 dark:hover:text-[#fbbf24] hover:bg-zinc-50 dark:hover:bg-white/5"
                    )}
                  >
                    <item.icon size={20} />
                    <span className="font-mono text-xs uppercase tracking-wide">{item.name}</span>
                    {item.name === 'Dashboard' && supabaseAlerts > 0 && (
                      <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                        {supabaseAlerts}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Mobile Bottom Section - Fixed height, no overflow */}
            <div className="p-4 border-t border-zinc-200 dark:border-white/10 flex flex-col gap-3 shrink-0">
              {/* User Info */}
              <div className="flex items-center gap-3">
                {auth.currentUser?.photoURL ? (
                  <img src={auth.currentUser.photoURL} alt="User" className="w-9 h-9 rounded-full shrink-0" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold text-sm shrink-0">
                    {auth.currentUser?.email?.[0]?.toUpperCase() || 'U'}
                  </div>
                )}
                <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
                  <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                    {auth.currentUser?.displayName || 'User'}
                  </span>
                  <span className="text-[10px] text-zinc-500 dark:text-white/40 truncate">
                    {auth.currentUser?.email}
                  </span>
                </div>
              </div>

              {/* Mobile Action Buttons - Grid layout to prevent overflow */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={toggleDarkMode}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-white text-xs font-medium transition-colors hover:bg-zinc-200 dark:hover:bg-white/20"
                >
                  {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
                  <span>{isDarkMode ? 'Light' : 'Dark'}</span>
                </button>
                <button
                  onClick={handleSignOut}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-medium transition-colors hover:bg-red-100 dark:hover:bg-red-500/20"
                >
                  <LogOut size={16} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar - Always visible */}
      <motion.aside 
        initial={false}
        animate={{ width: collapsed ? 64 : 200 }}
        className="hidden md:flex flex-none border-r border-zinc-200 dark:border-white/10 bg-white/80 dark:bg-[#0c0c0e]/80 backdrop-blur-xl flex-col h-full z-20 relative transition-colors"
      >
        <div className="flex items-center justify-center p-3 border-b border-zinc-200 dark:border-white/5 min-h-[60px]">
          {!collapsed && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="font-sans font-bold text-lg uppercase tracking-tighter flex items-center gap-2 overflow-hidden whitespace-nowrap"
            >
              <TierTrackLogo size={32} className="shrink-0" />
              <span className="text-sm">Tier<span className="text-[#fbbf24]">Track</span></span>
            </motion.div>
          )}
          {collapsed && (
            <TierTrackLogoSmall size={28} />
          )}
        </div>

        <nav className="flex-1 p-2 flex flex-col gap-1 mt-2 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-2 transition-all font-mono text-[10px] uppercase tracking-wide rounded-lg",
                  collapsed ? "justify-center p-2" : "px-3 py-2",
                  isActive 
                    ? "text-amber-600 dark:text-[#fbbf24] bg-zinc-100 dark:bg-white/10 font-bold" 
                    : "text-zinc-500 dark:text-white/50 hover:text-amber-500 dark:hover:text-[#fbbf24] hover:bg-zinc-50 dark:hover:bg-white/5"
                )}
              >
                <item.icon size={18} className="shrink-0" />
                {!collapsed && <span>{item.name}</span>}
                {!collapsed && item.name === 'Dashboard' && supabaseAlerts > 0 && (
                  <span className="ml-auto flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[9px] font-bold text-white">
                    {supabaseAlerts}
                  </span>
                )}
                {collapsed && item.name === 'Dashboard' && supabaseAlerts > 0 && (
                  <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500"></div>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Bottom Section */}
        <div className="p-2 border-t border-zinc-200 dark:border-white/5 flex flex-col items-center gap-2 shrink-0">
          {!collapsed ? (
            <div className="flex items-center gap-2 p-2 w-full">
              {auth.currentUser?.photoURL ? (
                <img src={auth.currentUser.photoURL} alt="User" className="w-7 h-7 rounded-full shrink-0" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold text-[10px] shrink-0">
                  {auth.currentUser?.email?.[0]?.toUpperCase()}
                </div>
              )}
              <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
                <span className="text-[9px] font-bold text-zinc-900 dark:text-white truncate">
                  {auth.currentUser?.displayName || 'User'}
                </span>
                <span className="text-[8px] text-zinc-500 dark:text-white/40 truncate">
                  {auth.currentUser?.email}
                </span>
              </div>
              <button
                onClick={() => signOut(auth)}
                className="p-1.5 rounded text-zinc-400 dark:text-white/40 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                title="Sign Out"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => signOut(auth)}
              className="flex items-center justify-center p-1.5 rounded-full text-zinc-400 dark:text-white/40 hover:text-red-500 w-7 h-7 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
              title="Sign Out"
            >
              <LogOut size={14} />
            </button>
          )}

          <div className={cn("flex gap-1", !collapsed && "w-full justify-center pt-2 border-t border-zinc-200 dark:border-white/5")}>
            <button
              onClick={toggleDarkMode}
              className="flex items-center justify-center p-1.5 rounded-md text-zinc-400 dark:text-white/40 hover:text-amber-500 dark:hover:text-[#fbbf24] hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
              title="Toggle Dark Mode"
            >
              {isDarkMode ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="flex items-center justify-center p-1.5 rounded-md text-zinc-400 dark:text-white/40 hover:text-amber-500 dark:hover:text-[#fbbf24] hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
              title={collapsed ? "Expand" : "Collapse"}
            >
              {collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            </button>
          </div>
        </div>
      </motion.aside>
    </>
  );
}
