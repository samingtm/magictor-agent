import React, { useState, useEffect } from 'react';
import { Home, Clock, LayoutTemplate, Settings, Sun, Moon, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface SidebarProps {
    activeView: 'HOME' | 'APP' | 'RECENTS';
    onViewChange: (view: 'HOME' | 'APP' | 'RECENTS') => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeView, onViewChange }) => {
    const { t, i18n } = useTranslation();
    const [isDark, setIsDark] = useState(false);

    useEffect(() => {
        if (document.documentElement.classList.contains('dark')) {
            setIsDark(true);
        }
    }, []);

    const toggleTheme = () => {
        if (isDark) {
            document.documentElement.classList.remove('dark');
            setIsDark(false);
        } else {
            document.documentElement.classList.add('dark');
            setIsDark(true);
        }
    };

    const toggleLanguage = () => {
        const newLang = i18n.language === 'en' ? 'zh' : 'en';
        i18n.changeLanguage(newLang);
    };

    const navItems = [
        { id: 'HOME', icon: Home, label: t('sidebar.home') },
        { id: 'RECENTS', icon: Clock, label: t('sidebar.recents') },
        { id: 'TEMPLATES', icon: LayoutTemplate, label: t('sidebar.templates') }, // Placeholder
        { id: 'SETTINGS', icon: Settings, label: t('sidebar.settings') },   // Placeholder
    ];

    return (
        <aside className="w-20 lg:w-64 h-screen sticky top-0 flex flex-col justify-between border-r border-[#e5e5e5] dark:border-gray-800 bg-white dark:bg-gray-900 transition-all duration-300 z-50">

            {/* Top Section */}
            <div className="flex flex-col items-center lg:items-start p-6">
                <div className="mb-10 p-2">
                    <h1 className="hidden lg:block font-bold text-2xl tracking-tighter text-black dark:text-white">Magictor.</h1>
                    <div className="lg:hidden w-8 h-8 bg-black dark:bg-white rounded-lg"></div>
                </div>

                <nav className="w-full space-y-2">
                    {navItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => {
                                if (item.id === 'HOME' || item.id === 'RECENTS') {
                                    onViewChange(item.id as any);
                                }
                            }}
                            className={`
                w-full flex items-center justify-center lg:justify-start gap-4 p-3 rounded-xl transition-all duration-200 group
                ${activeView === item.id
                                    ? 'bg-black dark:bg-white text-white dark:text-black shadow-md'
                                    : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-black dark:hover:text-white'
                                }
              `}
                        >
                            <item.icon size={22} strokeWidth={activeView === item.id ? 2.5 : 2} />
                            <span className="hidden lg:block font-medium">{item.label}</span>
                        </button>
                    ))}
                </nav>
            </div>

            {/* Bottom Section: Toggles */}
            <div className="p-6 space-y-4 border-t border-gray-100 dark:border-gray-800">

                {/* Language Toggle */}
                <button
                    onClick={toggleLanguage}
                    className="w-full flex items-center justify-center lg:justify-between p-3 rounded-xl text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    title="Switch Language"
                >
                    <div className="flex items-center gap-3">
                        <Languages size={20} />
                        <span className="hidden lg:block text-sm font-medium">{i18n.language === 'en' ? 'English' : '中文'}</span>
                    </div>
                </button>

                {/* Theme Toggle */}
                <button
                    onClick={toggleTheme}
                    className="w-full flex items-center justify-center lg:justify-between p-3 rounded-xl text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    title="Toggle Theme"
                >
                    <div className="flex items-center gap-3">
                        {isDark ? <Moon size={20} /> : <Sun size={20} />}
                        <span className="hidden lg:block text-sm font-medium">{isDark ? t('sidebar.dark') : t('sidebar.light')}</span>
                    </div>
                </button>

                <div className="hidden lg:flex items-center gap-3 px-3 py-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-brand-500 to-purple-500"></div>
                    <div className="flex flex-col">
                        <span className="text-sm font-bold text-gray-900 dark:text-white">Pro Plan</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">sammac.eth</span>
                    </div>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;
