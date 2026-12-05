
import React, { useState, useEffect, useContext, useRef } from 'react';
import { Bell, GitCompareArrows, ClipboardCheck, MessageSquare, CheckCheck, Trash2, X } from 'lucide-react';
import { AuthContext, NotificationModalContext, ToastContext, ChatContext } from '../../App';
import { api } from '../../services/api';
import { Notification } from '../../types';
import { formatDistanceToNow } from 'date-fns';
import { Illustrations } from './EmptyState';
import { writeBatch, collection, query, where, getDocs, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { firestore } from '../../services/db';

const NotificationBell: React.FC = () => {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isMarking, setIsMarking] = useState(false);
    const [isClearing, setIsClearing] = useState(false);

    const auth = useContext(AuthContext);
    const toast = useContext(ToastContext);
    const notificationModal = useContext(NotificationModalContext);
    const chat = useContext(ChatContext);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!auth?.user) return;
        const unsubscribe = api.streamNotifications(auth.user.id, setNotifications);
        return () => unsubscribe();
    }, [auth?.user]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const unreadCount = notifications.filter(n => !n.isRead).length;
    const hasRead = notifications.some(n => n.isRead);

    const handleNotificationClick = async (notification: Notification) => {
        if (!notification.isRead) {
            try {
                 await updateDoc(doc(firestore, 'notifications', notification.id), { isRead: true });
            } catch (e) {
                console.error("Error marking read", e);
            }
        }
        
        setIsOpen(false);

        if (notification.chatId) {
            chat?.openChat(notification.chatId);
        } else if (notification.foundItemId) {
            notificationModal?.viewNotification(notification.lostItemId, notification.foundItemId);
        } else {
             // Just a status update, already showed toast or just view list
        }
    };

    const handleMarkAllRead = async () => {
        if (!auth?.user || unreadCount === 0 || isMarking) return;
        setIsMarking(true);
        try {
            const batch = writeBatch(firestore);
            const q = query(
                collection(firestore, 'notifications'), 
                where('userId', '==', auth.user.id), 
                where('isRead', '==', false)
            );
            const snapshot = await getDocs(q);
            snapshot.docs.forEach(d => {
                batch.update(d.ref, { isRead: true });
            });
            await batch.commit();
            toast?.showToast('All notifications marked as read', 'success');
        } catch (e) {
            console.error(e);
            toast?.showToast('Failed to mark all as read', 'error');
        } finally {
            setIsMarking(false);
        }
    };

    const handleClearRead = async () => {
         if (!auth?.user || !hasRead || isClearing) return;
         setIsClearing(true);
        try {
            const batch = writeBatch(firestore);
            const q = query(
                collection(firestore, 'notifications'), 
                where('userId', '==', auth.user.id), 
                where('isRead', '==', true)
            );
            const snapshot = await getDocs(q);
            snapshot.docs.forEach(d => {
                batch.delete(d.ref);
            });
            await batch.commit();
            toast?.showToast('Read notifications cleared', 'success');
        } catch (e) {
            console.error(e);
            toast?.showToast('Failed to clear notifications', 'error');
        } finally {
            setIsClearing(false);
        }
    };

    const handleDeleteNotification = async (e: React.MouseEvent, notificationId: string) => {
        e.stopPropagation();
        try {
            await deleteDoc(doc(firestore, 'notifications', notificationId));
        } catch (e) {
            console.error(e);
            toast?.showToast('Failed to remove notification', 'error');
        }
    };

    if (!auth?.user) return null;
    
    const getNotificationIcon = (notification: Notification) => {
        if (notification.chatId) {
            return <MessageSquare className="h-5 w-5 text-blue-500" />;
        }
        if (notification.foundItemId) {
            return <GitCompareArrows className="h-5 w-5 text-indigo-500" />;
        }
        return <ClipboardCheck className="h-5 w-5 text-green-500" />;
    };

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`relative p-2 rounded-full text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-white transition-transform duration-200 ${isOpen ? 'bg-primary-700' : ''}`}
                aria-label="View notifications"
            >
                <Bell size={24} />
                {unreadCount > 0 && (
                    <span className="absolute top-0 right-0 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 ring-2 ring-primary-600 text-[10px] font-bold animate-pulse">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>
            {isOpen && (
                <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white rounded-xl shadow-2xl z-20 overflow-hidden ring-1 ring-black ring-opacity-5 animate-scale-in origin-top-right">
                    <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                        <div>
                             <h3 className="font-bold text-gray-800">Notifications</h3>
                             {unreadCount > 0 && <p className="text-xs text-primary-600 font-medium">{unreadCount} unread</p>}
                        </div>
                        <div className="flex items-center gap-1">
                            {unreadCount > 0 && (
                                <button 
                                    onClick={handleMarkAllRead} 
                                    disabled={isMarking}
                                    className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-100 rounded-lg transition-colors disabled:opacity-50" 
                                    title="Mark all as read"
                                >
                                    <CheckCheck size={18} />
                                </button>
                            )}
                            {hasRead && (
                                <button 
                                    onClick={handleClearRead} 
                                    disabled={isClearing}
                                    className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50" 
                                    title="Clear read notifications"
                                >
                                    <Trash2 size={18} />
                                </button>
                            )}
                        </div>
                    </div>
                    
                    <div className="max-h-[28rem] overflow-y-auto custom-scrollbar">
                        {notifications.length > 0 ? (
                            <div className="divide-y divide-gray-50">
                                {notifications.map(notification => (
                                    <div
                                        key={notification.id}
                                        onClick={() => handleNotificationClick(notification)}
                                        className={`group relative w-full text-left p-4 flex gap-4 transition-all cursor-pointer hover:bg-gray-50 ${!notification.isRead ? 'bg-primary-50/40' : 'bg-white'}`}
                                    >
                                        <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${!notification.isRead ? 'bg-white shadow-sm' : 'bg-gray-100'}`}>
                                            {getNotificationIcon(notification)}
                                        </div>
                                        <div className="flex-1 min-w-0 pr-6">
                                            <p className={`text-sm ${!notification.isRead ? 'font-bold text-gray-900' : 'font-medium text-gray-700'}`}>
                                                {notification.title}
                                            </p>
                                            <p className="text-sm text-gray-500 line-clamp-2 leading-snug mt-0.5">
                                                {notification.message}
                                            </p>
                                            <p className="text-xs text-gray-400 mt-1.5 flex items-center gap-1">
                                                {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                                                {!notification.isRead && (
                                                    <span className="w-1.5 h-1.5 rounded-full bg-primary-500 ml-1"></span>
                                                )}
                                            </p>
                                        </div>
                                        <button 
                                            onClick={(e) => handleDeleteNotification(e, notification.id)}
                                            className="absolute top-3 right-3 p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all transform scale-90 group-hover:scale-100"
                                            title="Delete notification"
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 px-6">
                                <div className="w-24 h-24 mx-auto text-gray-200 mb-3 opacity-60">
                                    <Illustrations.NoMessages />
                                </div>
                                <p className="font-semibold text-gray-600">All caught up!</p>
                                <p className="text-xs text-gray-400 mt-1">You have no new notifications at the moment.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
