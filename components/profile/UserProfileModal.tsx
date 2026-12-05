
import React, { useState, useContext, useEffect } from 'react';
import { User, Role } from '../../types';
import Modal from '../common/Modal';
import { Mail, Shield, CheckCircle, XCircle, Edit2, Save, X, User as UserIcon, GraduationCap } from 'lucide-react';
import { api } from '../../services/api';
import { AuthContext, ToastContext } from '../../App';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
}

const ProfileField = ({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) => (
    <div className="flex items-center p-3 bg-gray-50 rounded-lg group hover:bg-gray-100 transition-colors">
        <div className="p-2 bg-white rounded-full shadow-sm text-gray-500 mr-3 group-hover:text-primary-600 transition-colors">
            {icon}
        </div>
        <div>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">{label}</p>
            <p className="text-gray-900 font-semibold">{value}</p>
        </div>
    </div>
);

const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose, user }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedName, setEditedName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const auth = useContext(AuthContext);
    const toast = useContext(ToastContext);

    useEffect(() => {
        if (user) {
            setEditedName(user.name);
        }
        if (!isOpen) {
            setIsEditing(false);
        }
    }, [user, isOpen]);

    const handleSave = async () => {
        if (!user) return;
        if (!editedName.trim()) {
            toast?.showToast('Name cannot be empty', 'error');
            return;
        }
        if (editedName.trim() === user.name) {
            setIsEditing(false);
            return;
        }

        setIsLoading(true);
        try {
            await api.updateUserName(user.id, editedName.trim());
            auth?.updateUserProfile({ name: editedName.trim() });
            setIsEditing(false);
            toast?.showToast('Name updated successfully!', 'success');
        } catch (error) {
            toast?.showToast('Failed to update name.', 'error');
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSave();
        } else if (e.key === 'Escape') {
            setIsEditing(false);
            if (user) setEditedName(user.name);
        }
    };

    if (!user) return null;

    return (
    <Modal isOpen={isOpen} onClose={onClose} title="My Profile" size="md">
        <div className="flex flex-col items-center mb-8 pt-2">
            <div className="relative mb-4">
                <div className="w-24 h-24 bg-gradient-to-br from-primary-100 to-indigo-100 rounded-full flex items-center justify-center text-primary-700 shadow-md ring-4 ring-white">
                    <span className="text-4xl font-bold">{user.name.charAt(0).toUpperCase()}</span>
                </div>
                <div className="absolute bottom-0 right-0 p-1.5 bg-white rounded-full shadow-sm ring-1 ring-gray-100">
                   {user.role === Role.ADMIN ? <Shield size={16} className="text-purple-600" /> : <GraduationCap size={16} className="text-blue-600" />}
                </div>
            </div>
            
            {isEditing ? (
                <div className="flex flex-col items-center w-full max-w-xs animate-scale-in">
                    <div className="relative w-full mb-3">
                        <input 
                            type="text" 
                            value={editedName} 
                            onChange={(e) => setEditedName(e.target.value)}
                            onKeyDown={handleKeyDown}
                            className="w-full text-xl font-bold text-center text-gray-900 border-b-2 border-primary-500 bg-transparent focus:outline-none focus:border-primary-600 pb-2 px-2 placeholder-gray-300 transition-colors"
                            placeholder="Enter your name"
                            autoFocus
                        />
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <button 
                            onClick={() => { setIsEditing(false); setEditedName(user.name); }} 
                            className="px-4 py-1.5 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors flex items-center gap-1.5"
                        >
                            <X size={14} /> Cancel
                        </button>
                        <button 
                            onClick={handleSave} 
                            disabled={isLoading} 
                            className="px-4 py-1.5 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-full transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {isLoading ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save size={14} />}
                            Save
                        </button>
                    </div>
                </div>
            ) : (
                <div className="flex flex-col items-center group">
                     <div className="flex items-center justify-center gap-2 mb-1">
                        <h2 className="text-2xl font-bold text-gray-900 tracking-tight">{user.name}</h2>
                        <button 
                            onClick={() => setIsEditing(true)} 
                            className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-full transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 focus:outline-none" 
                            title="Edit Name"
                            aria-label="Edit Name"
                        >
                            <Edit2 size={18} />
                        </button>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${user.role === Role.ADMIN ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                        {user.role} Account
                    </span>
                </div>
            )}
        </div>

        <div className="space-y-4 px-2">
            <ProfileField 
                icon={<Mail size={20} />} 
                label="Email Address" 
                value={user.email} 
            />
             <ProfileField 
                icon={user.isActive ? <CheckCircle size={20} className="text-green-500" /> : <XCircle size={20} className="text-red-500" />} 
                label="Account Status" 
                value={user.isActive ? 'Active' : 'Inactive'} 
            />
             <ProfileField 
                icon={<UserIcon size={20} />} 
                label="User ID" 
                value={user.id} 
            />
        </div>
        
        <div className="mt-8 pt-4 border-t text-center">
            <p className="text-xs text-gray-400">Member since {new Date().getFullYear()}</p>
        </div>
    </Modal>
    );
};

export default UserProfileModal;
