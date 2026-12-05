
import React, { useState, useContext, useEffect, useRef } from 'react';
import { AuthContext, ToastContext } from '../../App';
import { Role, User } from '../../types';
import { api } from '../../services/api';
import { auth as firebaseAuth } from '../../services/db';
import { Mail, Lock, User as UserIcon, Key, ArrowRight, Loader2, Check, AlertCircle, RefreshCw, ChevronLeft, Shield, GraduationCap, ArrowLeft, X, CheckCircle } from 'lucide-react';

type FormMode = 'login' | 'signup' | 'forgot-password';

interface LoginPageProps {
  loginMessage?: string | null;
  onMessageDismiss?: () => void;
  credentialsToPrefill?: {
    email: string;
    password: string;
  } | null;
  onCredentialsUsed?: () => void;
}

const PasswordRequirement: React.FC<{ met: boolean; text: string }> = ({ met, text }) => (
    <div className={`flex items-center text-xs transition-colors duration-200 ${met ? 'text-green-600' : 'text-gray-400'}`}>
        <div className={`mr-2 flex-shrink-0 transition-all duration-200 ${met ? 'scale-110' : 'scale-100'}`}>
            {met ? <Check size={14} className="text-green-500" /> : <div className="w-3.5 h-3.5 rounded-full border border-gray-300" />}
        </div>
        <span className={met ? 'font-medium' : ''}>{text}</span>
    </div>
);

// Custom InputField for Login Page to maintain specific styling (taller, rounded-xl)
interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
    icon?: React.ReactNode;
}

const InputField: React.FC<InputFieldProps> = ({ id, icon, className = '', ...props }) => (
      <div className="relative group">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-600 transition-colors">
              {icon}
          </div>
          <input
              id={id}
              className={`block w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white transition-all shadow-sm ${className}`}
              {...props}
          />
      </div>
);

const WaitingForVerificationScreen: React.FC<{ user: User; onVerified: () => void }> = ({ user, onVerified }) => {
    const authContext = useContext(AuthContext);
    const toast = useContext(ToastContext);
    const [isResending, setIsResending] = useState(false);
    const [resendSuccess, setResendSuccess] = useState(false);
    const [isChecking, setIsChecking] = useState(false);

    const handleResend = async () => {
        if (!authContext) return;
        setIsResending(true);
        try {
            await authContext.resendVerificationEmail();
            setResendSuccess(true);
            setTimeout(() => setResendSuccess(false), 5000); // Reset success state after 5 seconds
        } catch (error: any) {
            toast?.showToast(error.message || 'Failed to resend email', 'error');
        } finally {
            setIsResending(false);
        }
    };

    const handleVerifiedCheck = async () => {
        setIsChecking(true);
        try {
            if (firebaseAuth.currentUser) {
                await firebaseAuth.currentUser.reload();
                if (firebaseAuth.currentUser.emailVerified) {
                    toast?.showToast('Email verified successfully!', 'success');
                    
                    // Call callback to ensure parent switches to login mode and preserves inputs
                    onVerified();

                    // Logging out triggers the app to reset state and show login page
                    await authContext?.logout();
                } else {
                    toast?.showToast('Email not yet verified. Please check your inbox.', 'error');
                }
            }
        } catch (error: any) {
            console.error(error);
            toast?.showToast('Error checking verification status.', 'error');
        } finally {
            setIsChecking(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4 relative overflow-hidden">
             {/* Background decoration */}
            <div className="absolute inset-0 z-0 pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary-100/40 blur-3xl" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-100/40 blur-3xl" />
            </div>

            <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center border border-gray-100 animate-scale-in relative z-10">
                <div className="w-20 h-20 bg-primary-50 rounded-full flex items-center justify-center mx-auto mb-6 ring-8 ring-primary-50/50">
                    <Mail size={36} className="text-primary-600" />
                </div>
                
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Verify your email</h2>
                <p className="text-gray-600 mb-8 leading-relaxed">
                    We've sent a verification link to <br/>
                    <span className="font-semibold text-gray-900">{user.email}</span>
                </p>
                
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-8 text-sm text-blue-800 flex items-start gap-3 text-left">
                    <AlertCircle size={20} className="flex-shrink-0 mt-0.5 text-blue-600" />
                    <div>
                        <p className="font-semibold mb-1">Next Step:</p>
                        <p>Click the link in the email to activate your account. If you don't see it, check your spam folder.</p>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="flex gap-3">
                         <button
                            onClick={handleResend}
                            disabled={isResending || resendSuccess || isChecking}
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 border rounded-xl font-semibold transition-all shadow-sm text-sm ${
                                resendSuccess 
                                ? 'bg-green-50 border-green-200 text-green-700' 
                                : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-2 focus:ring-primary-500'
                            }`}
                        >
                            {isResending ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : resendSuccess ? (
                                <Check size={16} />
                            ) : (
                                <RefreshCw size={16} />
                            )}
                            {isResending ? 'Sending...' : resendSuccess ? 'Sent!' : 'Resend'}
                        </button>

                        <button
                            onClick={handleVerifiedCheck}
                            disabled={isResending || isChecking}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 border border-transparent rounded-xl font-semibold transition-all shadow-sm text-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {isChecking ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                            {isChecking ? 'Checking...' : "I've Verified"}
                        </button>
                    </div>
                    
                    <button
                        onClick={() => authContext?.logout()}
                        className="w-full px-4 py-2 font-medium text-gray-500 hover:text-gray-800 transition-colors text-sm flex items-center justify-center gap-2"
                    >
                        <ArrowLeft size={16} /> Use a different account
                    </button>
                </div>
            </div>
             <p className="mt-8 text-sm text-gray-400 z-10">
                Need help? <button className="text-primary-600 hover:underline font-medium">Contact Support</button>
            </p>
        </div>
    );
};

const LoginPage: React.FC<LoginPageProps> = ({ loginMessage, onMessageDismiss, credentialsToPrefill, onCredentialsUsed }) => {
  const [formMode, setFormMode] = useState<FormMode>('login');
  const [activeRole, setActiveRole] = useState<Role>(Role.USER);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [passwordValidation, setPasswordValidation] = useState({
    minLength: false,
    uppercase: false,
    lowercase: false,
    number: false,
    specialChar: false,
  });
  
  const auth = useContext(AuthContext);
  const toast = useContext(ToastContext);
  const preserveEmailOnModeChange = useRef(false);
  const preservePasswordOnModeChange = useRef(false);

  useEffect(() => {
    if (credentialsToPrefill && onCredentialsUsed) {
      setEmail(credentialsToPrefill.email);
      setPassword(credentialsToPrefill.password);
      onCredentialsUsed();
    }
  }, [credentialsToPrefill, onCredentialsUsed]);

  useEffect(() => {
    if (!preserveEmailOnModeChange.current) {
        setEmail('');
    }
    if (!preservePasswordOnModeChange.current) {
        setPassword('');
    }
    setName('');
    setAccessCode('');
    setPasswordValidation({
        minLength: false,
        uppercase: false,
        lowercase: false,
        number: false,
        specialChar: false,
    });
    preserveEmailOnModeChange.current = false;
    preservePasswordOnModeChange.current = false;
  }, [activeRole, formMode]);
  
  if (auth?.unverifiedUser) {
    return <WaitingForVerificationScreen 
        user={auth.unverifiedUser} 
        onVerified={() => {
            // When verified, we want to switch to login mode but keep the credentials
            // so the user can easily sign in.
            preserveEmailOnModeChange.current = true;
            preservePasswordOnModeChange.current = true;
            setFormMode('login');
        }}
    />;
  }

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newPassword = e.target.value;
    setPassword(newPassword);

    if (formMode === 'signup') {
        setPasswordValidation({
            minLength: newPassword.length >= 8,
            uppercase: /[A-Z]/.test(newPassword),
            lowercase: /[a-z]/.test(newPassword),
            number: /[0-9]/.test(newPassword),
            specialChar: /[!@#$%^&*(),.?":{}|<>]/.test(newPassword),
        });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !toast) return;
    
    if (formMode === 'login') {
        if (!email || !password) return;
        setIsLoading(true);
        try {
            await auth.login(email, password, activeRole);
        } catch (error) {
            // Handled by context
        } finally {
            setIsLoading(false);
        }
        return;
    }

    setIsLoading(true);
    try {
      if (formMode === 'signup') {
        if (!name || !email || !password) { setIsLoading(false); return; }
        if (activeRole === Role.USER && !email.endsWith('@vnrvjiet.in')) {
            toast.showToast('Please use a valid vnrvjiet.in email address.', 'error');
            setIsLoading(false);
            return;
        }
        const { minLength, uppercase, lowercase, number, specialChar } = passwordValidation;
        if (!minLength || !uppercase || !lowercase || !number || !specialChar) {
            toast.showToast('Password does not meet requirements.', 'error');
            setIsLoading(false);
            return;
        }
        await auth.signup(name, email, password, activeRole, accessCode);
      } else if (formMode === 'forgot-password') {
        if (!email) {
            toast.showToast('Please enter your email.', 'error');
            setIsLoading(false);
            return;
        }
        await api.sendPasswordResetEmail(email);
        toast.showToast('Password reset email sent!', 'success');
        setEmail('');
      }
    } catch (error: any) {
      if (formMode === 'signup' && error.code === 'auth/email-already-in-use') {
        preserveEmailOnModeChange.current = true;
        setFormMode('login');
      } else if (formMode === 'forgot-password') {
          const message = error.code === 'auth/user-not-found' ? 'No account found with this email.' : 'Failed to send reset email.';
          toast.showToast(message, 'error');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-white font-sans">
        {/* Left Side - Visual (Desktop only) */}
        <div className="hidden lg:flex lg:w-1/2 relative bg-primary-900 text-white overflow-hidden flex-col justify-between p-12 lg:p-16">
            <div className="absolute inset-0">
                    <img 
                    src="https://images.unsplash.com/photo-1607237138185-e894ee31b2af?q=80&w=1974&auto=format&fit=crop" 
                    className="w-full h-full object-cover opacity-30 mix-blend-overlay" 
                    alt="Background" 
                    />
                    <div className="absolute inset-0 bg-gradient-to-br from-primary-900 via-primary-900/90 to-primary-800/80" />
            </div>
            
            {/* Branding */}
            <div className="relative z-10 animate-fade-in">
                <div className="flex items-center gap-4 mb-8">
                    <div className="bg-white/10 p-3 rounded-xl backdrop-blur-md border border-white/20 shadow-lg">
                            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight text-white">Smart Lost & Found</h1>
                </div>
                <div className="space-y-6 max-w-lg">
                    <h2 className="text-5xl font-extrabold leading-tight tracking-tight">
                        Find what's yours.<br/>
                        <span className="text-primary-200">Return what isn't.</span>
                    </h2>
                    <p className="text-lg text-primary-100/90 leading-relaxed font-medium">
                        A seamless, intelligent platform connecting lost items with their owners across the campus. Powered by AI matching technology.
                    </p>
                </div>
            </div>

            {/* Footer */}
            <div className="relative z-10 animate-fade-in" style={{animationDelay: '100ms'}}>
                    <blockquote className="text-lg font-medium italic text-white/80 border-l-4 border-primary-400 pl-4 mb-6">
                    "The easiest way to report, find, and claim items. Secure and fast."
                </blockquote>
                <div className="flex items-center gap-4 text-xs font-semibold text-primary-300 uppercase tracking-widest">
                    <span>© 2024 VNRVJIET</span>
                    <span className="w-1 h-1 rounded-full bg-primary-400"></span>
                    <span>Secure Platform</span>
                </div>
            </div>
        </div>

        {/* Right Side - Form */}
        <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12 relative bg-white">
                {/* Mobile Background (absolute) */}
                <div className="lg:hidden absolute inset-0 bg-gray-50 -z-10"></div>

                <div className="w-full max-w-md space-y-8 animate-slide-up">
                    
                    {/* Header for Mobile/Desktop Form */}
                    <div className="text-center lg:text-left">
                        <img
                            src="https://res.cloudinary.com/di5c9txgq/image/upload/images_whzu1v"
                            alt="Logo"
                            className="h-14 mx-auto lg:mx-0 mb-6 object-contain"
                        />
                        <h2 className="text-3xl font-bold text-gray-900 tracking-tight mb-2">
                            {formMode === 'login' ? 'Welcome back' : formMode === 'signup' ? 'Create an account' : 'Reset Password'}
                        </h2>
                        <p className="text-gray-500 text-base">
                                {formMode === 'login' && 'Please enter your details to sign in.'}
                                {formMode === 'signup' && 'Join the community to report and claim items.'}
                                {formMode === 'forgot-password' && 'We’ll help you get back into your account.'}
                        </p>
                    </div>

                    {loginMessage && (
                        <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-xl text-sm font-medium flex justify-between items-center shadow-sm">
                            <div className="flex items-center gap-2">
                                <Check size={18} className="text-green-600" /> {loginMessage}
                            </div>
                            <button onClick={onMessageDismiss} className="text-green-600 hover:text-green-800 p-1 rounded-md hover:bg-green-100 transition-colors"><X size={16} /></button>
                        </div>
                    )}

                    {/* Role Toggle - Only show if not in forgot password mode */}
                    {formMode !== 'forgot-password' && (
                        <div className="bg-gray-100 p-1.5 rounded-2xl flex relative">
                            <div 
                                className={`absolute left-1.5 top-1.5 bottom-1.5 w-[calc(50%-6px)] bg-white rounded-xl shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${activeRole === Role.ADMIN ? 'translate-x-full' : 'translate-x-0'}`}
                            />
                            <button
                                type="button"
                                onClick={() => setActiveRole(Role.USER)}
                                className={`relative z-10 w-1/2 py-2.5 text-sm font-bold rounded-xl transition-colors duration-200 flex items-center justify-center gap-2 ${activeRole === Role.USER ? 'text-primary-700' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                <GraduationCap size={18} /> Student
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveRole(Role.ADMIN)}
                                className={`relative z-10 w-1/2 py-2.5 text-sm font-bold rounded-xl transition-colors duration-200 flex items-center justify-center gap-2 ${activeRole === Role.ADMIN ? 'text-primary-700' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                <Shield size={18} /> Admin
                            </button>
                        </div>
                    )}
                    
                    {/* Info box for Forgot Password */}
                    {formMode === 'forgot-password' && (
                        <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex items-start gap-3 text-amber-800 text-sm animate-fade-in">
                             <div className="p-1.5 bg-amber-100 rounded-full flex-shrink-0">
                                <Key size={16} className="text-amber-600" />
                             </div>
                             <div>
                                 <p className="font-semibold mb-0.5">Forgot your password?</p>
                                 <p>Enter your registered email address below, and we'll send you a link to reset it.</p>
                             </div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5" key={formMode}>
                        {formMode === 'signup' && (
                            <div className="animate-slide-up" style={{animationDelay: '0ms'}}>
                                <InputField 
                                    id="name" 
                                    type="text" 
                                    value={name} 
                                    onChange={(e) => setName(e.target.value)} 
                                    placeholder="Full Name" 
                                    icon={<UserIcon size={20} />} 
                                    required
                                />
                            </div>
                        )}
                        
                        <div className="animate-slide-up" style={{animationDelay: '50ms'}}>
                            <InputField 
                                id="email" 
                                type="email" 
                                value={email} 
                                onChange={(e) => setEmail(e.target.value)} 
                                placeholder={formMode === 'signup' && activeRole === Role.USER ? "Student Email (@vnrvjiet.in)" : "Email Address"} 
                                icon={<Mail size={20} />} 
                                required
                            />
                        </div>

                        {(formMode === 'login' || formMode === 'signup') && (
                            <div className="animate-slide-up" style={{animationDelay: '100ms'}}>
                                <InputField 
                                    id="password" 
                                    type="password" 
                                    value={password} 
                                    onChange={handlePasswordChange} 
                                    placeholder="Password" 
                                    icon={<Lock size={20} />} 
                                    required
                                />
                            </div>
                        )}

                        {formMode === 'login' && (
                            <div className="flex justify-end animate-slide-up" style={{animationDelay: '150ms'}}>
                                <button type="button" onClick={() => setFormMode('forgot-password')} className="text-sm font-semibold text-primary-600 hover:text-primary-700 hover:underline transition-colors">
                                    Forgot password?
                                </button>
                            </div>
                        )}

                        {formMode === 'signup' && (
                                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-3 animate-slide-up" style={{animationDelay: '150ms'}}>
                                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Password Strength</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                                    <PasswordRequirement met={passwordValidation.minLength} text="8+ Characters" />
                                    <PasswordRequirement met={passwordValidation.uppercase} text="Uppercase (A-Z)" />
                                    <PasswordRequirement met={passwordValidation.lowercase} text="Lowercase (a-z)" />
                                    <PasswordRequirement met={passwordValidation.number} text="Number (0-9)" />
                                    <PasswordRequirement met={passwordValidation.specialChar} text="Special Char (!@#)" />
                                </div>
                            </div>
                        )}

                        {formMode === 'signup' && activeRole === Role.ADMIN && (
                                <div className="animate-slide-up" style={{animationDelay: '200ms'}}>
                                <InputField 
                                    id="accessCode" 
                                    type="password" 
                                    value={accessCode} 
                                    onChange={(e) => setAccessCode(e.target.value)} 
                                    placeholder="Admin Access Code" 
                                    icon={<Key size={20} />} 
                                    required
                                />
                            </div>
                        )}

                        <div className="pt-2 animate-slide-up" style={{animationDelay: '200ms'}}>
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full flex justify-center items-center py-3.5 px-4 border border-transparent rounded-xl shadow-lg shadow-primary-500/30 text-base font-bold text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-4 focus:ring-primary-100 transition-all transform hover:-translate-y-0.5 disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none"
                            >
                                {isLoading ? <Loader2 size={20} className="animate-spin mr-2" /> : null}
                                {isLoading ? 'Please wait...' : formMode === 'login' ? 'Sign In' : formMode === 'signup' ? 'Create Account' : 'Send Reset Link'}
                                {!isLoading && (formMode === 'login' || formMode === 'signup') && <ArrowRight size={20} className="ml-2" />}
                            </button>
                        </div>
                    </form>

                    <div className="text-center pt-2">
                        {formMode === 'login' ? (
                            <p className="text-sm text-gray-600">
                                Don't have an account?{' '}
                                <button onClick={() => setFormMode('signup')} className="font-bold text-primary-600 hover:text-primary-700 transition-colors">
                                    Sign up now
                                </button>
                            </p>
                        ) : (
                            <button 
                                onClick={() => setFormMode('login')} 
                                className="inline-flex items-center justify-center text-sm font-bold text-gray-500 hover:text-gray-900 transition-colors gap-2"
                            >
                                <ArrowLeft size={16} /> Back to Sign In
                            </button>
                        )}
                    </div>
                </div>
        </div>
    </div>
  );
};

export default LoginPage;
