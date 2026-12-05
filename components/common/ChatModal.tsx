

import React, { useState, useEffect, useContext, useRef } from 'react';
import Modal from './Modal';
import { api } from '../../services/api';
import { AuthContext } from '../../App';
import { ChatMessage, ChatSession, User, Role, Claim, ClaimStatus } from '../../types';
import { Send, Shield, GraduationCap, CheckCircle, XCircle, AlertCircle, RefreshCw, CornerDownLeft } from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';

interface ChatModalProps {
    chatId: string;
    isOpen: boolean;
    onClose: () => void;
}

const ChatModal: React.FC<ChatModalProps> = ({ chatId, isOpen, onClose }) => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [chatSession, setChatSession] = useState<ChatSession | null>(null);
    const [otherUser, setOtherUser] = useState<User | null>(null);
    const [relatedClaim, setRelatedClaim] = useState<Claim | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const auth = useContext(AuthContext);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (isOpen && chatId && auth?.user) {
            setIsLoading(true);
            const unsubMessages = api.streamChatMessages(chatId, (msgs) => {
                setMessages(msgs);
                setIsLoading(false);
            });
            
            const unsubSession = api.streamUserChatSessions(auth.user.id, (sessions) => {
                const currentSession = sessions.find(s => s.id === chatId);
                if (currentSession) {
                    setChatSession(currentSession);
                    
                    // Fetch other user details for role display
                    const otherId = currentSession.participantIds.find(id => id !== auth.user!.id);
                    if (otherId) {
                        api.getUserProfile(otherId).then(setOtherUser);
                        
                        // If admin, fetch related claim to show controls
                        if (auth.user?.role === Role.ADMIN) {
                            api.getClaimForChat(currentSession.itemId, otherId).then(setRelatedClaim);
                        }
                    }
                }
            });

            // Focus input on open
            setTimeout(() => {
                textareaRef.current?.focus();
            }, 100);

            return () => {
                unsubMessages();
                unsubSession();
            };
        }
    }, [isOpen, chatId, auth?.user?.id, auth?.user?.role]);
    
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isOpen]);

    // Auto-resize textarea
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
        }
    }, [newMessage]);


    const handleSendMessage = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (newMessage.trim() === '' || !auth?.user) return;

        const messageData = {
            senderId: auth.user.id,
            senderName: auth.user.name,
            text: newMessage.trim(),
        };

        setNewMessage('');
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.focus();
        }

        try {
            await api.sendChatMessage(chatId, messageData);
        } catch (error) {
            console.error("Failed to send message", error instanceof Error ? error.message : String(error));
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };
    
    const handleUpdateClaimStatus = async (status: ClaimStatus.APPROVED | ClaimStatus.REJECTED) => {
        if (!relatedClaim || !auth?.user) return;
        try {
            await api.updateClaimStatus(relatedClaim.id, status);
            // Refresh claim locally
            setRelatedClaim(prev => prev ? { ...prev, status } : null);
            
            // Send a system message indicating the status change
            const actionText = status === ClaimStatus.APPROVED ? 'approved' : 'rejected';
            await api.sendChatMessage(chatId, {
                senderId: auth.user.id,
                senderName: 'System',
                text: `[System]: The claim for this item has been ${actionText}.`
            });
        } catch (e) {
            console.error(e);
        }
    };
    
    if (!auth?.user) return null;

    const otherParticipantName = chatSession 
        ? Object.values(chatSession.participantNames).find(name => name !== auth.user!.name) || 'User'
        : 'User';

    const getMessageDateLabel = (date: Date) => {
        if (isToday(date)) return 'Today';
        if (isYesterday(date)) return 'Yesterday';
        return format(date, 'MMM d, yyyy');
    };

    let lastDateLabel = '';

    const renderHeader = () => {
        if (!chatSession) return <span>Chat</span>;

        return (
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                <span className="text-gray-900 font-bold text-lg line-clamp-1">{chatSession.itemName}</span>
                
                {otherUser && (
                    <>
                        <span className="hidden sm:inline text-gray-300">|</span>
                        <div className="flex items-center gap-2">
                             <div className="w-6 h-6 rounded-full bg-gradient-to-br from-primary-100 to-indigo-100 flex items-center justify-center text-primary-700 text-xs font-bold shadow-sm">
                                {otherUser.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-sm font-semibold text-gray-700 line-clamp-1">{otherUser.name}</span>
                            <span className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide flex-shrink-0 ${otherUser.role === Role.ADMIN ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                {otherUser.role === Role.ADMIN ? <Shield size={10} /> : <GraduationCap size={10} />}
                                {otherUser.role}
                            </span>
                        </div>
                    </>
                )}
            </div>
        );
    };

    const isSystemMessage = (text: string) => text.startsWith('[System]:');

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={renderHeader()} size="xl">
            <div className="flex flex-col h-[70vh] bg-gray-50 rounded-lg overflow-hidden border border-gray-200 relative">
                
                {/* Admin Claim Controls */}
                {auth.user.role === Role.ADMIN && relatedClaim && (
                    <div className="bg-white/90 backdrop-blur-md border-b border-gray-200 px-4 py-3 flex flex-wrap gap-3 justify-between items-center shadow-sm z-10 sticky top-0 transition-all">
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">Status</span>
                            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold shadow-sm ${
                                relatedClaim.status === ClaimStatus.APPROVED ? 'bg-green-50 border-green-200 text-green-700' :
                                relatedClaim.status === ClaimStatus.REJECTED ? 'bg-red-50 border-red-200 text-red-700' :
                                'bg-yellow-50 border-yellow-200 text-yellow-700'
                            }`}>
                                {relatedClaim.status === ClaimStatus.APPROVED ? <CheckCircle size={12} /> :
                                 relatedClaim.status === ClaimStatus.REJECTED ? <XCircle size={12} /> :
                                 <AlertCircle size={12} />}
                                {relatedClaim.status}
                            </div>
                        </div>
                        <div className="flex gap-2">
                            {relatedClaim.status !== ClaimStatus.APPROVED && (
                                <button
                                    onClick={() => handleUpdateClaimStatus(ClaimStatus.APPROVED)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-green-200 text-green-600 rounded-lg text-xs font-bold hover:bg-green-50 hover:border-green-300 hover:text-green-700 transition-all shadow-sm active:scale-95"
                                    title={relatedClaim.status === ClaimStatus.REJECTED ? "Reconsider and Approve" : "Approve Claim"}
                                >
                                    <CheckCircle size={14} />
                                    {relatedClaim.status === ClaimStatus.REJECTED ? 'Reconsider & Approve' : 'Approve'}
                                </button>
                            )}

                            {relatedClaim.status !== ClaimStatus.REJECTED && (
                                <button
                                    onClick={() => handleUpdateClaimStatus(ClaimStatus.REJECTED)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-200 text-red-600 rounded-lg text-xs font-bold hover:bg-red-50 hover:border-red-300 hover:text-red-700 transition-all shadow-sm active:scale-95"
                                    title={relatedClaim.status === ClaimStatus.APPROVED ? "Revoke Approval" : "Reject Claim"}
                                >
                                    <XCircle size={14} />
                                    {relatedClaim.status === ClaimStatus.APPROVED ? 'Revoke' : 'Reject'}
                                </button>
                            )}
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    {isLoading && (
                        <div className="flex justify-center items-center h-full text-gray-400 gap-2">
                            <RefreshCw size={18} className="animate-spin" />
                            <p>Loading conversation...</p>
                        </div>
                    )}
                    
                    {!isLoading && messages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 text-sm animate-fade-in">
                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-3 text-primary-300">
                                <Send size={24} className="ml-1" />
                            </div>
                            <p className="font-medium text-gray-500">No messages yet.</p>
                            <p>Start the conversation with {otherParticipantName}!</p>
                        </div>
                    )}

                    {!isLoading && messages.map((msg, index) => {
                        const isMe = msg.senderId === auth.user!.id;
                        const isSystem = isSystemMessage(msg.text);
                        const messageDate = msg.createdAt.toDate();
                        const dateLabel = getMessageDateLabel(messageDate);
                        const showDateLabel = dateLabel !== lastDateLabel;
                        lastDateLabel = dateLabel;

                        if (isSystem) {
                             return (
                                <React.Fragment key={msg.id}>
                                    {showDateLabel && (
                                        <div className="flex justify-center my-6">
                                            <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-3 py-1 rounded-full uppercase tracking-wider">
                                                {dateLabel}
                                            </span>
                                        </div>
                                    )}
                                    <div className="flex justify-center my-4 animate-fade-in">
                                        <span className="text-xs text-gray-500 bg-gray-100 border border-gray-200 px-4 py-1.5 rounded-full flex items-center gap-2">
                                            <AlertCircle size={12} />
                                            {msg.text.replace('[System]:', '').trim()}
                                        </span>
                                    </div>
                                </React.Fragment>
                            );
                        }

                        return (
                            <React.Fragment key={msg.id}>
                                {showDateLabel && (
                                    <div className="flex justify-center my-6">
                                        <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-3 py-1 rounded-full uppercase tracking-wider">
                                            {dateLabel}
                                        </span>
                                    </div>
                                )}
                                <div className={`flex ${isMe ? 'justify-end' : 'justify-start'} group mb-1 animate-slide-up`}>
                                    {!isMe && (
                                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-bold mr-2 mt-auto mb-1 flex-shrink-0 shadow-sm border border-indigo-200">
                                            {msg.senderName.charAt(0).toUpperCase()}
                                        </div>
                                    )}
                                    <div 
                                        className={`max-w-[75%] md:max-w-[65%] px-4 py-2.5 shadow-sm relative text-sm break-words
                                        ${isMe 
                                            ? 'bg-primary-600 text-white rounded-2xl rounded-tr-sm hover:bg-primary-700' 
                                            : 'bg-white text-gray-800 border border-gray-100 rounded-2xl rounded-tl-sm hover:bg-gray-50'
                                        } transition-colors duration-200`}
                                    >
                                        <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                                        <div className={`text-[10px] mt-1 text-right opacity-70 font-medium ${isMe ? 'text-primary-100' : 'text-gray-400'}`}>
                                            {format(messageDate, 'p')}
                                        </div>
                                    </div>
                                </div>
                            </React.Fragment>
                        );
                    })}
                     <div ref={messagesEndRef} />
                </div>
                
                <div className="p-3 sm:p-4 bg-white border-t border-gray-200">
                    <form onSubmit={handleSendMessage} className="flex items-end gap-2 bg-gray-50 p-2 rounded-3xl border border-gray-200 focus-within:ring-2 focus-within:ring-primary-100 focus-within:border-primary-400 focus-within:bg-white transition-all shadow-sm">
                         <textarea
                            ref={textareaRef}
                            value={newMessage}
                            onChange={e => setNewMessage(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder={`Type a message to ${otherParticipantName}...`}
                            className="flex-1 px-4 py-2.5 bg-transparent border-none outline-none text-sm text-gray-800 placeholder-gray-400 resize-none max-h-32 min-h-[44px] custom-scrollbar"
                            rows={1}
                        />
                        <button 
                            type="submit" 
                            disabled={!newMessage.trim()}
                            className="p-2.5 bg-primary-600 text-white rounded-full hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md transform active:scale-95 transition-all mb-0.5 flex-shrink-0"
                            title="Send Message"
                        >
                            <Send size={18} className={newMessage.trim() ? "translate-x-0.5" : ""} />
                        </button>
                    </form>
                    <div className="text-[10px] text-gray-400 text-center mt-2 flex items-center justify-center gap-1">
                        <CornerDownLeft size={10} /> <span>Press Enter to send</span>
                    </div>
                </div>
            </div>
        </Modal>
    );
};

export default ChatModal;
