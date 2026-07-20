'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  FileText,
  GraduationCap,
  Home,
  BarChart3,
  ChevronDown,
  Sparkles,
  Menu,
  X,
  Bell,
  Headphones,
} from 'lucide-react';
import { useNotifications, type AppNotificationType } from '@/contexts/NotificationsContext';

const studyTools = [
  { name: 'Quizzes', href: '/quizzes', icon: GraduationCap },
  { name: 'Flashcards', href: '/flashcards', icon: BookOpen },
  { name: 'Essay Q&A', href: '/essays', icon: FileText },
];

const navigation = [
  { name: 'Home', href: '/', icon: Home },
  { name: 'Dashboard', href: '/dashboard', icon: BarChart3 },
  { name: 'Student Hub', href: '/student-hub', icon: FileText },
  { name: 'Courses', href: '/courses', icon: BookOpen },
  { name: 'Results', href: '/results', icon: BarChart3 },
  { name: 'Learning', href: '/learning', icon: Headphones },
];

const notificationTypeStyles: Record<AppNotificationType, { iconBg: string; iconColor: string }> = {
  quiz: { iconBg: 'bg-indigo-50', iconColor: 'text-indigo-600' },
  flashcards: { iconBg: 'bg-emerald-50', iconColor: 'text-emerald-600' },
  essay: { iconBg: 'bg-amber-50', iconColor: 'text-amber-600' },
  mind_map: { iconBg: 'bg-sky-50', iconColor: 'text-sky-600' },
  info: { iconBg: 'bg-slate-100', iconColor: 'text-slate-600' },
};

const renderNotificationIcon = (type: AppNotificationType) => {
  switch (type) {
    case 'quiz':
      return GraduationCap;
    case 'flashcards':
      return BookOpen;
    case 'essay':
      return FileText;
    case 'mind_map':
      return Sparkles;
    default:
      return Sparkles;
  }
};

const formatNotificationTime = (timestamp: string) => {
  try {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

export function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
  } = useNotifications();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);

  const isStudyToolActive = studyTools.some(
    (tool) => pathname === tool.href || pathname.startsWith(tool.href + '/')
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setIsNotificationOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsDropdownOpen(false);
    setIsNotificationOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsMobileMenuOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  const handleMobileNavigation = () => {
    setIsMobileMenuOpen(false);
    setIsDropdownOpen(false);
  };

  const handleNotificationClick = (id: string, href?: string) => {
    markNotificationAsRead(id);
    setIsNotificationOpen(false);
    if (href) {
      router.push(href);
    }
  };

  return (
    <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#e6e6e6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <Link href="/" className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-[#163172]">Progrezz</span>
            </Link>
          </div>

          <div className="hidden md:flex md:items-center md:space-x-1 md:flex-1 md:justify-center md:ml-8">
            {navigation.map((item) => {
              const isActive =
                pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`group relative flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-[#e6e6e6] text-[#163172]'
                      : 'text-[#0e1f47] hover:bg-[#f2f2f2]'
                  }`}
                >
                  <item.icon
                    className={`w-4 h-4 mr-2 transition-colors ${
                      isActive ? 'text-[#163172]' : 'text-[#596078] group-hover:text-[#0e1f47]'
                    }`}
                  />
                  <span>{item.name}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-[#163172] rounded-full" />
                  )}
                </Link>
              );
            })}

            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className={`group flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isStudyToolActive
                    ? 'bg-[#e6e6e6] text-[#163172]'
                    : 'text-[#0e1f47] hover:bg-[#f2f2f2]'
                }`}
              >
                <GraduationCap
                  className={`w-4 h-4 mr-2 transition-colors ${
                    isStudyToolActive ? 'text-[#163172]' : 'text-[#596078] group-hover:text-[#0e1f47]'
                  }`}
                />
                <span>Study Tools</span>
                <ChevronDown
                  className={`w-4 h-4 ml-2 transition-all duration-200 ${
                    isDropdownOpen ? 'rotate-180' : ''
                  } ${isStudyToolActive ? 'text-[#163172]' : 'text-[#596078]'}`}
                />
              </button>

              {isDropdownOpen && (
                <div className="absolute left-0 mt-2 w-56 rounded-xl shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-50 overflow-hidden">
                  <div className="py-1.5">
                    {studyTools.map((tool) => {
                      const isActive =
                        pathname === tool.href || pathname.startsWith(tool.href + '/');
                      return (
                        <Link
                          key={tool.name}
                          href={tool.href}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center px-4 py-2.5 text-sm transition-colors ${
                            isActive
                              ? 'bg-[#e6e6e6] text-[#163172] font-medium'
                              : 'text-[#0e1f47] hover:bg-[#f2f2f2]'
                          }`}
                        >
                          <tool.icon
                            className={`w-4 h-4 mr-3 ${
                              isActive ? 'text-[#163172]' : 'text-[#9fa4b4]'
                            }`}
                          />
                          {tool.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative" ref={notificationRef}>
              <button
                type="button"
                onClick={() => setIsNotificationOpen((prev) => !prev)}
                className={`flex items-center justify-center w-10 h-10 rounded-lg text-[#0e1f47] hover:bg-[#e6e6e6] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#1e439d] transition-colors ${
                  isNotificationOpen ? 'bg-[#e6e6e6]' : ''
                }`}
                aria-label="Notifications"
                aria-haspopup="menu"
                aria-expanded={isNotificationOpen}
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-500 text-white leading-none">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {isNotificationOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl shadow-lg bg-white ring-1 ring-black/5 z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-gray-900">Notifications</span>
                      <span className="text-xs text-gray-500">
                        {unreadCount > 0
                          ? `${unreadCount} new update${unreadCount === 1 ? '' : 's'}`
                          : 'You are all caught up'}
                      </span>
                    </div>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsAsRead}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-sm text-gray-500">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((notification) => {
                        const IconComponent = renderNotificationIcon(notification.type);
                        const { iconBg, iconColor } = notificationTypeStyles[notification.type];
                        return (
                          <button
                            type="button"
                            key={notification.id}
                            onClick={() =>
                              handleNotificationClick(notification.id, notification.href)
                            }
                            className={`w-full flex items-start gap-3 px-4 py-3 transition-colors ${
                              notification.read
                                ? 'bg-white hover:bg-gray-50'
                                : 'bg-indigo-50/60 hover:bg-indigo-50'
                            }`}
                          >
                            <span
                              className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${iconBg}`}
                            >
                              <IconComponent className={`w-5 h-5 ${iconColor}`} />
                            </span>
                            <span className="flex-1 min-w-0 text-left">
                              <span className="block text-sm font-semibold text-gray-900 truncate">
                                {notification.title}
                              </span>
                              <span className="block text-xs text-gray-600 truncate">
                                {notification.description}
                              </span>
                              <span className="block text-[11px] text-gray-400 mt-1">
                                {formatNotificationTime(notification.createdAt)}
                              </span>
                            </span>
                            {!notification.read && (
                              <span className="w-2 h-2 rounded-full bg-indigo-600 mt-1.5" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="md:hidden flex items-center justify-center w-10 h-10 rounded-lg text-[#0e1f47] hover:bg-[#e6e6e6] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#1e439d] transition-colors"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div
          id="mobile-navigation"
          className="md:hidden border-t border-gray-200 bg-white shadow-inner"
        >
          <div className="px-2 pt-2 pb-3 space-y-1">
            {navigation.map((item) => {
              const isActive =
                pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={handleMobileNavigation}
                  className={`flex items-center px-3 py-2.5 rounded-lg text-base font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <item.icon
                    className={`w-5 h-5 mr-3 ${isActive ? 'text-indigo-600' : 'text-gray-400'}`}
                  />
                  {item.name}
                </Link>
              );
            })}

            <div>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className={`flex items-center justify-between w-full px-3 py-2.5 rounded-lg text-base font-medium transition-colors ${
                  isStudyToolActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
                aria-expanded={isDropdownOpen}
              >
                <span className="flex items-center">
                  <GraduationCap
                    className={`w-5 h-5 mr-3 ${
                      isStudyToolActive ? 'text-indigo-600' : 'text-gray-400'
                    }`}
                  />
                  Study Tools
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isDropdownOpen && (
                <div className="pl-4 mt-1 space-y-1">
                  {studyTools.map((tool) => {
                    const isActive =
                      pathname === tool.href || pathname.startsWith(tool.href + '/');
                    return (
                      <Link
                        key={tool.name}
                        href={tool.href}
                        onClick={handleMobileNavigation}
                        className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <tool.icon
                          className={`w-4 h-4 mr-3 ${
                            isActive ? 'text-indigo-600' : 'text-gray-400'
                          }`}
                        />
                        {tool.name}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
