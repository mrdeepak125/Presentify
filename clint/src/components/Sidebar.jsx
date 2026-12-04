import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, GraduationCap, X } from 'lucide-react';
import Dock from './reactbits/Dock/Dock';
import { useTheme } from '../context/useTheme';
import { MENU_CONFIG } from '../constants/menuConfig';

const Sidebar = ({ userType, activeTab, setActiveTab, mobileOpen, setMobileOpen }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const { dark } = useTheme();
  const sections = MENU_CONFIG[userType] || MENU_CONFIG.student;

  const flatItems = sections.flatMap((s) => s.items);
  const dockQuickItems = flatItems.slice(0, 5).map((item) => {
    const Icon = item.icon;
    return {
      label: item.shortLabel || item.label,
      active: activeTab === item.id,
      icon: <Icon className="h-4 w-4" />,
      onClick: () => setActiveTab(item.id),
    };
  });

  const renderNavContent = (expanded) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div
        className={`flex items-center border-b border-slate-200/80 px-4 py-4 dark:border-white/10 ${
          expanded ? 'justify-between' : 'justify-center'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#17b88b] text-white shadow-sm shadow-emerald-500/25">
            <GraduationCap className="h-5 w-5" />
          </div>
          {expanded && (
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                Presentify
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#17b88b]">
                {userType === 'admin'
                  ? 'Admin / HOD'
                  : userType === 'teacher'
                  ? 'Faculty Studio'
                  : 'Student Portal'}
              </div>
            </div>
          )}
        </div>

        {/* Close on mobile */}
        {mobileOpen && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {sections.map((group) => (
          <div key={group.section}>
            {expanded && (
              <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                {group.section}
              </div>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id} className="relative group">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        if (setMobileOpen) setMobileOpen(false);
                      }}
                      title={!expanded ? item.label : undefined}
                      className={`relative flex w-full items-center rounded-xl px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                        expanded ? 'gap-3' : 'justify-center'
                      } ${
                        isActive
                          ? 'text-emerald-800 dark:text-emerald-300 font-semibold'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId={`sidebar-pill-${userType}`}
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[#17b88b]/12 border border-[#17b88b]/25"
                        />
                      )}
                      <Icon
                        className={`relative z-10 h-4 w-4 shrink-0 ${
                          isActive ? 'text-[#17b88b]' : ''
                        }`}
                      />
                      {expanded && (
                        <span className="relative z-10 truncate">{item.label}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`no-print relative hidden lg:flex flex-col shrink-0 border-r border-slate-200/80 bg-white transition-all duration-300 dark:border-white/10 dark:bg-[#181818] ${
          isExpanded ? 'w-64' : 'w-[74px]'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          aria-label={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
          className="absolute -right-3 top-6 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-[#17b88b] hover:text-[#17b88b] dark:border-white/15 dark:bg-[#202124] dark:text-slate-300 cursor-pointer"
        >
          {isExpanded ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>

        {renderNavContent(isExpanded)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-slate-200 bg-white shadow-2xl lg:hidden dark:border-white/10 dark:bg-[#181818]"
            >
              {renderNavContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Floating React Bits Dock */}
      <div className="no-print fixed bottom-0 left-0 right-0 z-30 h-20 pointer-events-none lg:hidden">
        <div className="pointer-events-auto">
          <Dock
            items={dockQuickItems}
            position="bottom"
            theme={dark ? 'dark' : 'light'}
            accentColor="#17b88b"
            baseItemSize={42}
            magnification={54}
            panelHeight={56}
            gap={8}
          />
        </div>
      </div>
    </>
  );
};

export default Sidebar;
