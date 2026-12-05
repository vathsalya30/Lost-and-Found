
import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { User, Role, Claim } from './types';
import { api } from './services/api';
import LoginPage from './components/auth/LoginPage';
import UserDashboard from './components/dashboard/UserDashboard';
import AdminDashboard from './components/dashboard/AdminDashboard';
import Toast from './components/common/Toast';
import { auth } from './services/db';
import { onAuthStateChanged } from 'firebase/auth';
import ChatModal from './components/common/ChatModal';
import UserProfileModal from './components/profile/UserProfileModal';

// Create a simple context for authentication
interface AuthContextType {
  user: User | null;
  unverifiedUser: User | null;
  login: (email: string, password: string, role: Role) => Promise<void>;
  signup: (name: string, email: string, password: string, role: Role, accessCode?: string) => Promise<void>;
  logout: () => void;
  resendVerificationEmail: () => Promise<void>;
  updateUserProfile: (data: Partial<User>) => void;
}
export const AuthContext = React.createContext<AuthContextType | null>(null);

// Create a context for toast notifications
interface ToastContextType {
  showToast: (message: string, type?: 'success' | 'error') => void;
}
export const ToastContext = React.createContext<ToastContextType | null>(null);

// Create a context for the notification details modal
interface NotificationModalContextType {
  viewedNotification: { lostItemId: string, foundItemId: string } | null;
  viewNotification: (lostItemId: string, foundItemId: string) => void;
  closeNotification: () => void;
}
export const NotificationModalContext = React.createContext<NotificationModalContextType | null>(null);

interface ChatContextType {
  isChatSidebarOpen: boolean;
  toggleChatSidebar: () => void;
  activeChatId: string | null;
  openChat: (chatId: string) => void;
  closeChat: () => void;
}
export const ChatContext = React.createContext<ChatContextType | null>(null);

// Create a context for shared app data
interface DataContextType {
  allClaims: Claim[];
}
export const DataContext = React.createContext<DataContextType | null>(null);

// Create a context for global modal actions
interface AppModalContextType {
  isReportModalOpen: boolean;
  setReportModalOpen: (isOpen: boolean) => void;
  isMatchModalOpen: boolean;
  setMatchModalOpen: (isOpen: boolean) => void;
  isProfileModalOpen: boolean;
  setProfileModalOpen: (isOpen: boolean) => void;
}
export const AppModalContext = React.createContext<AppModalContextType | null>(null);


const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [unverifiedUser, setUnverifiedUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [viewedNotification, setViewedNotification] = useState<{ lostItemId: string, foundItemId: string } | null>(null);
  const [loginMessage, setLoginMessage] = useState<string | null>(null);
  const [credentialsToPrefill, setCredentialsToPrefill] = useState<{ email: string; password: string } | null>(null);
  
  // Chat state
  const [isChatSidebarOpen, setChatSidebarOpen] = useState(false);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  // Shared data state
  const [allClaims, setAllClaims] = useState<Claim[]>([]);

  // Global modal state
  const [isReportModalOpen, setReportModalOpen] = useState(false);
  const [isMatchModalOpen, setMatchModalOpen] = useState(false);
  const [isProfileModalOpen, setProfileModalOpen] = useState(false);

  const authStateChangeId = useRef(0);


  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
      setToast({ message, type });
      setTimeout(() => setToast(null), 3000);
  }, []);
  
  useEffect(() => {
    api.checkAndSeedDatabase();
    
    // FIX: Use v9 modular syntax for onAuthStateChanged
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        const callId = ++authStateChangeId.current;

        setAuthLoading(true);
        if (firebaseUser) {
            await firebaseUser.reload(); // Always get the latest user state
            
            if (callId !== authStateChangeId.current) return; // Abort if stale

            if (firebaseUser.emailVerified || firebaseUser.email === 'admin@vnrvjiet.in') {
                try {
                    const userProfile = await api.getUserProfile(firebaseUser.uid);
                    
                    if (callId !== authStateChangeId.current) return; // Abort if stale

                    if (userProfile?.isActive) {
                        setUser(userProfile);
                    } else {
                        await api.logout(); // This will trigger this listener again with firebaseUser=null
                        if (userProfile && !userProfile.isActive) {
                             showToast('Your account has been deactivated.', 'error');
                        }
                    }
                    setUnverifiedUser(null);
                } catch (error) {
                    console.error("Error fetching user profile:", error instanceof Error ? error.message : String(error));
                    await api.logout();
                }
            } else {
                // User is signed in, but email is not verified
                const userProfile = await api.getUserProfile(firebaseUser.uid);

                if (callId !== authStateChangeId.current) return; // Abort if stale

                setUnverifiedUser(userProfile || null);
                setUser(null);
            }
        } else {
            // User is signed out
            setUser(null);
            setUnverifiedUser(null);
        }
        
        if (callId === authStateChangeId.current) {
            setAuthLoading(false);
        }
    });

    return () => unsubscribe();
  }, [showToast]);

  useEffect(() => {
    if (!unverifiedUser) return;

    const interval = setInterval(async () => {
        const currentUser = auth.currentUser;
        if (currentUser) {
            await currentUser.reload();
            if (currentUser.emailVerified) {
                clearInterval(interval);
                setLoginMessage('Account verified, please login.');
                await api.logout();
            }
        } else {
            // User signed out, stop polling.
            clearInterval(interval);
            setUnverifiedUser(null);
        }
    }, 3000); // Poll every 3 seconds

    return () => clearInterval(interval);
  }, [unverifiedUser]);

  useEffect(() => {
    // Stream claims data when user is logged in
    if (user) {
        const unsubscribe = api.streamClaims(setAllClaims);
        return () => unsubscribe();
    } else {
        setAllClaims([]); // Clear claims on logout
    }
  }, [user]);


  const login = useCallback(async (email: string, password: string, role: Role) => {
    try {
      await api.login(email, password, role);
      // onAuthStateChanged will handle setting the user state for verified users
    } catch (error: any) {
      if (error?.message === 'EMAIL_NOT_VERIFIED') {
        // The API now keeps the user logged in but in an "unverified" state.
        // The UI will automatically switch to the waiting screen.
        // This toast provides additional context for the user.
        showToast("Please verify your email. We've sent a new link.", 'error');
      } else if (error?.code === 'auth/network-request-failed') {
        showToast('Network error. Please check your internet connection.', 'error');
      } else if (error?.code === 'auth/invalid-credential' || error?.code === 'auth/wrong-password' || error?.code === 'auth/user-not-found') {
        showToast('Invalid email or password.', 'error');
      } else if (error instanceof Error) {
        showToast(error.message, 'error');
      } else {
        showToast('An unknown error occurred.', 'error');
      }
      throw error; // Re-throw to allow form state to update (e.g., stop loading spinner)
    }
  }, [showToast]);

  const signup = useCallback(async (name: string, email: string, password: string, role: Role, accessCode?: string) => {
    try {
        if (role === Role.ADMIN && accessCode !== '0808') {
          throw new Error('Invalid Admin Access Code');
        }
        await api.signup(name, email, password, role);
        // Store credentials to pre-fill the login form after email verification.
        setCredentialsToPrefill({ email, password });
        // onAuthStateChanged now handles setting the unverifiedUser state,
        // which triggers the UI change in LoginPage. No toast needed here.
    } catch (error: any) {
        const errorMessage = error.code === 'auth/email-already-in-use'
          ? 'An account with this email already exists.'
          : error.message;
        showToast(errorMessage, 'error');
        throw error;
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
      // onAuthStateChanged will handle setting user & unverifiedUser to null.
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during logout.";
      showToast(errorMessage, 'error');
      console.error("Logout failed:", errorMessage);
    }
  }, [showToast]);
  
  const resendVerificationEmail = useCallback(async () => {
    try {
        await api.resendVerificationEmail();
        showToast('Another verification email has been sent.', 'success');
    } catch (error: any) {
        showToast(error.message, 'error');
        throw error;
    }
  }, [showToast]);

  const updateUserProfile = useCallback((data: Partial<User>) => {
    setUser(prev => prev ? { ...prev, ...data } : null);
  }, []);

  const viewNotification = useCallback((lostItemId: string, foundItemId: string) => {
    setViewedNotification({ lostItemId, foundItemId });
  }, []);
  const closeNotification = useCallback(() => setViewedNotification(null), []);

  const toggleChatSidebar = useCallback(() => setChatSidebarOpen(prev => !prev), []);
  const openChat = useCallback((chatId: string) => {
    setActiveChatId(chatId);
    setChatSidebarOpen(false); // Close sidebar when opening a chat
  }, []);
  const closeChat = useCallback(() => setActiveChatId(null), []);

  const authContextValue = useMemo(() => ({ user, unverifiedUser, login, signup, logout, resendVerificationEmail, updateUserProfile }), [user, unverifiedUser, login, signup, logout, resendVerificationEmail, updateUserProfile]);
  const toastContextValue = useMemo(() => ({ showToast }), [showToast]);
  const notificationModalContextValue = useMemo(() => ({ viewedNotification, viewNotification, closeNotification }), [viewedNotification, viewNotification, closeNotification]);
  const chatContextValue = useMemo(() => ({ isChatSidebarOpen, toggleChatSidebar, activeChatId, openChat, closeChat }), [isChatSidebarOpen, toggleChatSidebar, activeChatId, openChat, closeChat]);
  const dataContextValue = useMemo(() => ({ allClaims }), [allClaims]);
  const appModalContextValue = useMemo(() => ({ isReportModalOpen, setReportModalOpen, isMatchModalOpen, setMatchModalOpen, isProfileModalOpen, setProfileModalOpen }), [isReportModalOpen, isMatchModalOpen, isProfileModalOpen]);

  const renderContent = () => {
    if (authLoading) {
      return (
        <div className="flex justify-center items-center min-h-screen">
          <div className="text-xl font-semibold">Loading...</div>
        </div>
      );
    }

    if (!user) {
      // LoginPage will internally decide whether to show login/signup form
      // or the "waiting for verification" screen based on authContext.
      return <LoginPage
          loginMessage={loginMessage}
          onMessageDismiss={() => setLoginMessage(null)}
          credentialsToPrefill={credentialsToPrefill}
          onCredentialsUsed={() => setCredentialsToPrefill(null)}
      />;
    }
    switch (user.role) {
      case Role.USER:
        return <UserDashboard />;
      case Role.ADMIN:
        return <AdminDashboard />;
      default:
        // This case should ideally not be reached if user object is valid.
        return <LoginPage />;
    }
  };

  return (
    <AuthContext.Provider value={authContextValue}>
      <ToastContext.Provider value={toastContextValue}>
        <NotificationModalContext.Provider value={notificationModalContextValue}>
          <ChatContext.Provider value={chatContextValue}>
            <AppModalContext.Provider value={appModalContextValue}>
              <DataContext.Provider value={dataContextValue}>
                <div className="min-h-screen bg-cream">
                  {renderContent()}
                  {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
                  {activeChatId && <ChatModal chatId={activeChatId} isOpen={!!activeChatId} onClose={closeChat} />}
                  <UserProfileModal isOpen={isProfileModalOpen} onClose={() => setProfileModalOpen(false)} user={user} />
                </div>
              </DataContext.Provider>
            </AppModalContext.Provider>
          </ChatContext.Provider>
        </NotificationModalContext.Provider>
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
};

export default App;
