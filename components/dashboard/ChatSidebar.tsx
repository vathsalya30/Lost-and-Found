import React, { useState, useEffect, useContext } from 'react';
import { api } from '../../services/api';
import { AuthContext, ChatContext } from '../../App';
import { ChatSession } from '../../types';
import { X, Search, ChevronRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Illustrations } from '../common/EmptyState';

const ChatSidebar: React.FC = () => {
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [filteredSessions, setFilteredSessions] = useState<ChatSession[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const auth = useContext(AuthContext);
    const chat = useContext(ChatContext);

    useEffect(() => {
        if (auth?.user) {
            setLoading(true);
            const unsubscribe = api.streamUserChatSessions(auth.user.id, (loadedSessions) => {
                setSessions(loadedSessions);
                setLoading(false);
            });
            return () => unsubscribe();
        }
    }, [auth?.user]);

    useEffect(() => {
        if (searchTerm.trim() === '') {
            setFilteredSessions(sessions);
        } else {
            setFilteredSessions(sessions.filter(s => 
                (s.itemName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                Object.values(s.participantNames || {}).some(name => (name || '').toLowerCase().includes(searchTerm.toLowerCase()))
            ));
        }
    }, [sessions, searchTerm]);

    if (!auth?.user) return null;

    const getOtherParticipantName = (session: ChatSession) => {
        const otherId = session.participantIds.find(id => id !== auth.user!.id);
        return session.participantNames[otherId!] || 'Unknown User';
    };

    const getOtherParticipantInitial = (session: ChatSession) => {
        const name = getOtherParticipantName(session);
        return name.charAt(0).toUpperCase();
    };

    return (
        <aside className={`fixed top-0 right-0 h-full w-80 sm:w-96 bg-white border-l border-gray-200 shadow-2xl z-40 transform transition-transform duration-300 ease-in-out flex flex-col ${chat?.isChatSidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}>
            <div className="p-5 border-b border-gray-100 bg-white">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        Messages
                        <span className="text-xs bg-primary-100 text-primary-700 px-2 py-0.5 rounded-full">{sessions.length}</span>
                    </h2>
                    <button 
                        onClick={chat?.toggleChatSidebar} 
                        className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                        aria-label="Close sidebar"
                    >
                        <X size={20}/>
                    </button>
                </div>
                
                <div className="relative group">
                    <div className={`absolute left-3 top-1/2 -translate-y-1/2 transition-colors duration-200 ${isSearchFocused ? 'text-primary-500' : 'text-gray-400'}`}>
                        <Search size={18} />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Search conversations..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onFocus={() => setIsSearchFocused(true)}
                        onBlur={() => setIsSearchFocused(false)}
                        className={`w-full pl-10 pr-10 py-2.5 text-sm border rounded-xl outline-none transition-all duration-200 
                            ${isSearchFocused 
                                ? 'bg-white border-primary-500 ring-4 ring-primary-50/50 shadow-sm' 
                                : 'bg-gray-50 border-gray-200 hover:bg-gray-100 hover:border-gray-300'
                            } placeholder-gray-400 text-gray-700`}
                    />
                    {searchTerm && (
                        <button 
                            onClick={() => setSearchTerm('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded-full hover:bg-gray-200 transition-colors"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {loading && (
                    <div className="p-8 text-center text-gray-500 flex flex-col items-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500 mb-2"></div>
                        <p className="text-sm">Loading conversations...</p>
                    </div>
                )}

                {!loading && filteredSessions.length === 0 && (
                    <div className="p-8 text-center">
                         <div className="w-24 h-24 mx-auto text-gray-200 mb-4 opacity-50">
                            <Illustrations.NoMessages />
                        </div>
                        <p className="font-semibold text-gray-700">No conversations found</p>
                        <p className="text-sm text-gray-500 mt-1">
                            {searchTerm ? 'Try a different search term.' : 'Chats will appear here once you connect with someone.'}
                        </p>
                    </div>
                )}

                <div className="divide-y divide-gray-50">
                    {filteredSessions.map(session => (
                        <button
                            key={session.id}
                            onClick={() => chat?.openChat(session.id)}
                            className="w-full text-left p-4 hover:bg-primary-50/50 transition-colors group relative"
                        >
                            <div className="flex items-start gap-3">
                                <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-primary-100 to-indigo-100 flex items-center justify-center text-primary-700 font-bold text-lg shadow-sm border border-white">
                                    {getOtherParticipantInitial(session)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-baseline mb-0.5">
                                        <p className="font-semibold text-gray-900 truncate pr-2">
                                            {getOtherParticipantName(session)}
                                        </p>
                                        {session.lastMessage && (
                                            <p className="text-[10px] text-gray-400 whitespace-nowrap">
                                                {formatDistanceToNow(session.lastMessage.createdAt.toDate(), { addSuffix: true })}
                                            </p>
                                        )}
                                    </div>
                                    <p className="text-xs font-medium text-primary-600 mb-1 truncate flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-primary-400 inline-block"></span>
                                        {session.itemName}
                                    </p>
                                    <p className="text-sm text-gray-500 truncate group-hover:text-gray-700 transition-colors">
                                        {session.lastMessage ? (
                                            <>
                                                <span className="font-medium text-gray-400">{session.lastMessage.senderId === auth.user!.id ? 'You: ' : ''}</span>
                                                {session.lastMessage.text}
                                            </>
                                        ) : (
                                            <span className="italic text-gray-400">No messages yet</span>
                                        )}
                                    </p>
                                </div>
                                <ChevronRight className="self-center text-gray-300 group-hover:text-primary-400 opacity-0 group-hover:opacity-100 transition-all -ml-2 group-hover:ml-0" size={18} />
                            </div>
                        </button>
                    ))}
                </div>
            </div>
            
            <div className="p-4 bg-gray-50 border-t border-gray-200 text-center">
                <p className="text-xs text-gray-400">
                    Messages are secure and private.
                </p>
            </div>
        </aside>
    );
};

export default ChatSidebar;