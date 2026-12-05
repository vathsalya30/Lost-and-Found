
import React, { useContext, useState, useEffect, useRef } from 'react';
import { AuthContext, ChatContext, AppModalContext } from '../../App';
import { Role } from '../../types';
import { Menu, LogOut, FilePlus, Sparkles, MessageSquare, User } from 'lucide-react';
import NotificationBell from '../common/NotificationBell';
import ConfirmationModal from '../common/ConfirmationModal';

const CubeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8 text-white">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
        <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
        <line x1="12" y1="22.08" x2="12" y2="12"></line>
    </svg>
);

const MenuItem: React.FC<{ onClick: () => void; icon: React.ReactNode; children: React.ReactNode }> = ({ onClick, icon, children }) => (
    <button
        onClick={onClick}
        className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-3"
        role="menuitem"
    >
        {icon}
        <span>{children}</span>
    </button>
);


const Header: React.FC = () => {
    const auth = useContext(AuthContext);
    const chat = useContext(ChatContext);
    const appModal = useContext(AppModalContext);

    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isLogoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleMenuClick = (action: (() => void) | undefined) => {
        if (action) {
            action();
        }
        setIsMenuOpen(false);
    };

    const handleConfirmLogout = () => {
        setLogoutConfirmOpen(false);
        auth?.logout();
    };

    if (!auth || !auth.user) return null;
    const { user } = auth;

    return (
        <>
            <header className="bg-primary-600 shadow-md relative z-30">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center space-x-3">
                            <CubeIcon />
                            <h1 className="text-xl font-bold text-white hidden sm:block">Smart Lost & Found</h1>
                            <h1 className="text-xl font-bold text-white sm:hidden">Lost & Found</h1>
                        </div>
                        <div className="flex items-center space-x-1">
                            <NotificationBell />
                            
                            <button
                                onClick={() => appModal?.setProfileModalOpen(true)}
                                className="p-2 rounded-full text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-white"
                                title="My Profile"
                            >
                                <User size={24} />
                            </button>

                            <div className="relative" ref={menuRef}>
                                <button
                                    onClick={() => setIsMenuOpen(prev => !prev)}
                                    className="p-2 rounded-full text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-white"
                                    aria-label="Open Menu"
                                    aria-haspopup="true"
                                    aria-expanded={isMenuOpen}
                                >
                                    <Menu size={20} />
                                </button>
                                {isMenuOpen && (
                                    <div
                                        className="origin-top-right absolute right-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-20"
                                        role="menu"
                                        aria-orientation="vertical"
                                        aria-labelledby="menu-button"
                                    >
                                        <div className="py-1" role="none">
                                            {user.role === Role.USER && (
                                                <>
                                                    <MenuItem
                                                        onClick={() => handleMenuClick(() => appModal?.setReportModalOpen(true))}
                                                        icon={<FilePlus size={16} className="text-gray-500" />}
                                                    >
                                                        Report Item
                                                    </MenuItem>
                                                    <MenuItem
                                                        onClick={() => handleMenuClick(() => appModal?.setMatchModalOpen(true))}
                                                        icon={<Sparkles size={16} className="text-gray-500" />}
                                                    >
                                                        AI Match
                                                    </MenuItem>
                                                </>
                                            )}
                                            <MenuItem
                                                onClick={() => handleMenuClick(chat?.toggleChatSidebar)}
                                                icon={<MessageSquare size={16} className="text-gray-500" />}
                                            >
                                                Conversations
                                            </MenuItem>
                                            <div className="border-t my-1"></div>
                                            <MenuItem
                                                onClick={() => handleMenuClick(() => setLogoutConfirmOpen(true))}
                                                icon={<LogOut size={16} className="text-red-500" />}
                                            >
                                                <span className="text-red-600 font-medium">Logout</span>
                                            </MenuItem>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </header>
            <ConfirmationModal
                isOpen={isLogoutConfirmOpen}
                onClose={() => setLogoutConfirmOpen(false)}
                onConfirm={handleConfirmLogout}
                title="Confirm Logout"
                variant="danger"
                confirmText="Logout"
            >
                <p className="text-center">Are you sure you want to log out?</p>
            </ConfirmationModal>
        </>
    );
};

export default Header;
