import { RecaptchaVerifier } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  MailCheck,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import { auth, SHOP_OWNER_EMAIL } from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';

function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

type ModalResetStep = 'none' | 'verify' | 'link-sent' | 'reset-form';

interface CreatedModalAccountSummary {
  name: string;
  phone: string;
  email: string;
  password: string;
}

export function LoginModal() {
  const {
    user,
    isAdmin,
    isStaff,
    isFirebaseShopOwner,
    shopAdminUsername,
    shopAuthSetupRequired,
    staffConfigured,
    shopAuthStatusLoading,
    shopServerAvailable,
    emailDeliveryConfigured,
    isCustomer,
    isPhoneOtpCustomer,
    isMobileCustomer,
    mobileCustomer,
    loginModalOpen,
    loginModalTab,
    setLoginModalTab,
    closeLoginModal,
    signingIn,
    sendingOtp,
    verifyingOtp,
    otpPhonePending,
    phoneOtpNeedsSetup,
    googleSignInNeedsNewTab,
    unauthorizedDomainHost,
    authError,
    clearAuthError,
    setupShopAdminCredentials,
    signInWithShopCredentials,
    signInWithStaffCredentials,
    signInWithGoogle,
    signInWithGoogleRedirect,
    sendCustomerPhoneOtp,
    verifyCustomerPhoneOtp,
    resetCustomerOtpFlow,
    signUpCustomerAccount,
    loginCustomerAccount,
    requestCustomerPasswordReset,
    requestAdminPasswordReset,
    completeCustomerPasswordReset,
    completeAdminPasswordReset,
    changeAdminPassword,
    signOutAccount,
  } = useShopAuth();

  const [mobileMode, setMobileMode] = useState<'password' | 'otp'>('password');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');

  // Customer Login & Sign Up Success banner
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [signupSuccessBanner, setSignupSuccessBanner] =
    useState<CreatedModalAccountSummary | null>(null);
  const [showBannerPassword, setShowBannerPassword] = useState(false);
  const [copiedBannerCreds, setCopiedBannerCreds] = useState(false);
  const [passwordResetSuccessNote, setPasswordResetSuccessNote] = useState<string | null>(
    null
  );

  // Sign Up states (First Name, Last Name, Mobile No, Email ID, Password — no village)
  const [signupFirstName, setSignupFirstName] = useState('');
  const [signupLastName, setSignupLastName] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  // Customer Forgot Password states
  const [customerResetStep, setCustomerResetStep] = useState<ModalResetStep>('none');
  const [forgotCustEmail, setForgotCustEmail] = useState('');
  const [forgotCustPhone, setForgotCustPhone] = useState('');
  const [custResetMaskedEmail, setCustResetMaskedEmail] = useState('');
  const [custResetDelivery, setCustResetDelivery] = useState<'email' | 'preview' | null>(
    null
  );
  const [custResetToken, setCustResetToken] = useState('');
  const [custNewPassword, setCustNewPassword] = useState('');
  const [custConfirmPassword, setCustConfirmPassword] = useState('');
  const [showCustNewPassword, setShowCustNewPassword] = useState(false);

  // Staff states
  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPassword, setShowStaffPassword] = useState(false);

  // Admin states
  const [shopUsername, setShopUsername] = useState('');
  const [shopPassword, setShopPassword] = useState('');
  const [shopPasswordConfirm, setShopPasswordConfirm] = useState('');
  const [showShopPassword, setShowShopPassword] = useState(false);

  // Admin Forgot Password states
  const [adminResetStep, setAdminResetStep] = useState<ModalResetStep>('none');
  const [adminForgotMethod, setAdminForgotMethod] = useState<'email' | 'current'>('email');
  const [forgotAdminEmail, setForgotAdminEmail] = useState(SHOP_OWNER_EMAIL);
  const [adminResetToken, setAdminResetToken] = useState('');
  const [adminResetMaskedEmail, setAdminResetMaskedEmail] = useState('');
  const [adminResetDelivery, setAdminResetDelivery] = useState<
    'email' | 'verified-google' | null
  >(null);
  const [adminCurrentUsername, setAdminCurrentUsername] = useState('');
  const [adminCurrentPassword, setAdminCurrentPassword] = useState('');
  const [adminNewUsername, setAdminNewUsername] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [showAdminNewPassword, setShowAdminNewPassword] = useState(false);

  const [localError, setLocalError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    if (!loginModalOpen) {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore cleanup errors
        }
        recaptchaVerifierRef.current = null;
      }
      setLocalError(null);
      setOtpInput('');
      return;
    }

    setLocalError(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLoginModal();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [loginModalOpen, closeLoginModal]);

  useEffect(() => {
    if (phoneOtpNeedsSetup) {
      setMobileMode('password');
    }
  }, [phoneOtpNeedsSetup]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  if (!loginModalOpen) return null;

  const getOrCreateRecaptcha = (): RecaptchaVerifier | null => {
    const container = recaptchaContainerRef.current;
    if (!container) return null;

    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore clear error
      }
      recaptchaVerifierRef.current = null;
    }

    container.innerHTML = '';
    const verifier = new RecaptchaVerifier(auth, container, {
      size: 'invisible',
    });
    recaptchaVerifierRef.current = verifier;
    return verifier;
  };

  const handleSendOtp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanPhone = normalizeIndianPhone(phoneInput);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setLocalError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setLocalError(null);
    clearAuthError();
    const verifier = getOrCreateRecaptcha();
    if (!verifier) {
      setLocalError('Unable to initialize OTP verification. Please try again.');
      return;
    }

    const ok = await sendCustomerPhoneOtp(cleanPhone, verifier);
    if (ok) {
      setOtpInput('');
      setResendCooldown(30);
    } else if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      recaptchaVerifierRef.current = null;
    }
  };

  const handleResendOtp = async () => {
    if (!otpPhonePending || resendCooldown > 0 || sendingOtp) return;
    setLocalError(null);
    clearAuthError();
    const verifier = getOrCreateRecaptcha();
    if (!verifier) return;
    const ok = await sendCustomerPhoneOtp(otpPhonePending, verifier);
    if (ok) {
      setResendCooldown(30);
    }
  };

  const handleVerifyOtp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanOtp = otpInput.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setLocalError('Please enter the 6-digit SMS OTP code.');
      return;
    }
    setLocalError(null);
    await verifyCustomerPhoneOtp(cleanOtp);
  };

  const handleModalCustomerLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanId = loginIdentifier.trim();
    if (!cleanId) {
      setLocalError('Please enter your registered Mobile Number or Email ID.');
      return;
    }
    if (!loginPassword) {
      setLocalError('Please enter your account password.');
      return;
    }
    setLocalError(null);
    const ok = await loginCustomerAccount({
      identifier: cleanId,
      password: loginPassword,
    });
    if (ok) {
      setLoginPassword('');
      setSignupSuccessBanner(null);
      setPasswordResetSuccessNote(null);
    }
  };

  const handleModalCustomerSignUp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanFirst = signupFirstName.trim();
    const cleanLast = signupLastName.trim();
    const cleanPhone = normalizeIndianPhone(signupPhone);
    const cleanEmail = signupEmail.trim().toLowerCase();

    if (cleanFirst.length < 2) {
      setLocalError('Please enter your First Name (at least 2 letters).');
      return;
    }
    if (cleanLast.length < 1) {
      setLocalError('Please enter your Last Name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setLocalError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setLocalError('Please enter a valid Email ID.');
      return;
    }
    if (signupPassword.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    setLocalError(null);
    const createdPassword = signupPassword;
    const result = await signUpCustomerAccount({
      firstName: cleanFirst,
      lastName: cleanLast,
      phone: cleanPhone,
      email: cleanEmail,
      password: createdPassword,
    });
    if (result.ok && result.customer) {
      setSignupSuccessBanner({
        name: result.customer.name,
        phone: result.customer.phone,
        email: result.customer.email || cleanEmail,
        password: createdPassword,
      });
      setShowBannerPassword(true);
      setLoginIdentifier(result.customer.phone);
      setLoginPassword('');
      setSignupFirstName('');
      setSignupLastName('');
      setSignupPhone('');
      setSignupEmail('');
      setSignupPassword('');
      setPasswordResetSuccessNote(null);
      setCustomerResetStep('none');
      setLoginModalTab('login');
      setMobileMode('password');
      clearAuthError();
    } else if (result.alreadyExists) {
      setLoginIdentifier(cleanPhone);
    }
  };

  const handleModalCustomerForgotSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanEmail = forgotCustEmail.trim().toLowerCase();
    const cleanPhone = normalizeIndianPhone(forgotCustPhone);
    if (!isValidEmail(cleanEmail)) {
      setLocalError('Please enter your registered Email ID to verify.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setLocalError('Please enter your registered 10-digit mobile number.');
      return;
    }
    setLocalError(null);
    const res = await requestCustomerPasswordReset({
      email: cleanEmail,
      phone: cleanPhone,
    });
    if (res.ok) {
      setCustResetMaskedEmail(res.maskedEmail || cleanEmail);
      setCustResetDelivery(res.delivery || 'preview');
      if (res.resetToken) {
        setCustResetToken(res.resetToken);
      }
      setCustomerResetStep('link-sent');
    }
  };

  const handleModalCustomerResetSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (custNewPassword.length < 6) {
      setLocalError('New password must be at least 6 characters.');
      return;
    }
    if (custNewPassword !== custConfirmPassword) {
      setLocalError('New password and Confirm password do not match.');
      return;
    }
    setLocalError(null);
    const res = await completeCustomerPasswordReset({
      token: custResetToken,
      newPassword: custNewPassword,
      confirmPassword: custConfirmPassword,
    });
    if (res.ok) {
      setCustNewPassword('');
      setCustConfirmPassword('');
      setCustResetToken('');
      setCustomerResetStep('none');
      setLoginIdentifier(res.phone || res.email || forgotCustEmail);
      setLoginPassword('');
      setPasswordResetSuccessNote(
        'Password updated! Please log in with your new password.'
      );
    }
  };

  const handleModalAdminForgotRequest = async (useGoogleVerification: boolean) => {
    const cleanEmail = forgotAdminEmail.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setLocalError(`Please enter the Shop Owner Email ID (${SHOP_OWNER_EMAIL}).`);
      return;
    }
    setLocalError(null);
    const res = await requestAdminPasswordReset({
      email: cleanEmail,
      useGoogleVerification,
    });
    if (res.ok) {
      setAdminResetMaskedEmail(res.maskedEmail || cleanEmail);
      setAdminResetDelivery(res.delivery || 'verified-google');
      if (res.resetToken) {
        setAdminResetToken(res.resetToken);
      }
      setAdminResetStep('link-sent');
    }
  };

  const handleModalAdminResetSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (adminNewPassword.length < 6) {
      setLocalError('New Admin password must be at least 6 characters.');
      return;
    }
    if (adminNewPassword !== adminConfirmPassword) {
      setLocalError('New password and Confirm password do not match.');
      return;
    }
    setLocalError(null);
    const res = await completeAdminPasswordReset({
      token: adminResetToken,
      newUsername: adminNewUsername.trim() || undefined,
      newPassword: adminNewPassword,
      confirmPassword: adminConfirmPassword,
    });
    if (res.ok) {
      if (res.username) {
        setShopUsername(res.username);
      }
      setShopPassword('');
      setAdminNewPassword('');
      setAdminConfirmPassword('');
      setAdminResetToken('');
      setAdminResetStep('none');
      setPasswordResetSuccessNote(
        res.username
          ? `Admin password updated for "${res.username}"! Log in below.`
          : 'Admin password updated! Log in below.'
      );
    }
  };

  const handleModalAdminChangeWithCurrent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanCurrUser = adminCurrentUsername.trim();
    if (!cleanCurrUser || !adminCurrentPassword) {
      setLocalError('Please enter your current Admin username and current password.');
      return;
    }
    if (adminNewPassword.length < 6) {
      setLocalError('New Admin password must be at least 6 characters.');
      return;
    }
    if (adminNewPassword !== adminConfirmPassword) {
      setLocalError('New password and Confirm password do not match.');
      return;
    }
    setLocalError(null);
    const res = await changeAdminPassword({
      currentUsername: cleanCurrUser,
      currentPassword: adminCurrentPassword,
      newUsername: adminNewUsername.trim() || undefined,
      newPassword: adminNewPassword,
      confirmPassword: adminConfirmPassword,
    });
    if (res.ok) {
      if (res.username) {
        setShopUsername(res.username);
      }
      setAdminCurrentPassword('');
      setShopPassword('');
      setAdminNewPassword('');
      setAdminConfirmPassword('');
      setAdminResetStep('none');
      setPasswordResetSuccessNote(
        res.username
          ? `Admin password changed for "${res.username}"! Log in below.`
          : 'Admin password changed successfully! Log in below.'
      );
    }
  };

  const handleShopSetupSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanUser = shopUsername.trim();
    if (cleanUser.length < 3 || !/^[a-zA-Z0-9_@.-]+$/.test(cleanUser)) {
      setLocalError(
        'Username must be 3-60 characters using letters, numbers, _, ., -, or @.'
      );
      return;
    }
    if (shopPassword.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (shopPassword !== shopPasswordConfirm) {
      setLocalError('Passwords do not match. Please enter the same password twice.');
      return;
    }
    setLocalError(null);
    const ok = await setupShopAdminCredentials(cleanUser, shopPassword);
    if (ok) {
      setShopPassword('');
      setShopPasswordConfirm('');
    }
  };

  const handleStaffCredentialLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanUser = staffUsername.trim();
    if (!cleanUser || !staffPassword) {
      setLocalError('Please enter both staff username and password.');
      return;
    }
    setLocalError(null);
    const ok = await signInWithStaffCredentials(cleanUser, staffPassword);
    if (ok) {
      setStaffPassword('');
    }
  };

  const handleShopCredentialLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanUser = shopUsername.trim();
    if (!cleanUser || !shopPassword) {
      setLocalError('Please enter both admin username and password.');
      return;
    }
    setLocalError(null);
    const ok = await signInWithShopCredentials(cleanUser, shopPassword);
    if (ok) {
      setShopPassword('');
      setPasswordResetSuccessNote(null);
    }
  };

  const activeError = localError || authError;
  const currentHost =
    typeof window !== 'undefined' ? window.location.hostname : '';
  const isTopLevelWindow =
    typeof window !== 'undefined' && window.self === window.top;
  const firebaseProvidersUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;
  const firebaseAuthorizedDomainsUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

  const handleCopyUnauthorizedDomain = async () => {
    const domainToCopy = unauthorizedDomainHost || currentHost;
    if (!domainToCopy) return;
    try {
      await navigator.clipboard.writeText(domainToCopy);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyBannerCreds = async () => {
    if (!signupSuccessBanner) return;
    const text = `AM Designs Login Credentials\nName: ${signupSuccessBanner.name}\nMobile ID: ${signupSuccessBanner.phone}\nEmail ID: ${signupSuccessBanner.email}\nPassword: ${signupSuccessBanner.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBannerCreds(true);
      window.setTimeout(() => setCopiedBannerCreds(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLoginModal();
      }}
    >
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-teal-500 to-rose-500"
        />
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
          <div>
            <h2 id="login-modal-title" className="font-display text-base font-bold">
              Switch AM Designs Portal
            </h2>
            <p className="text-xs text-slate-300">
              Login, Sign Up, Staff Portal, or Admin Portal
            </p>
          </div>
          <button
            type="button"
            onClick={closeLoginModal}
            aria-label="Close login dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Role Selector Tabs */}
        <div className="p-5">
          <div
            role="tablist"
            aria-label="Login account type"
            className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={loginModalTab === 'login'}
              onClick={() => {
                setLoginModalTab('login');
                setCustomerResetStep('none');
                setAdminResetStep('none');
                setLocalError(null);
                clearAuthError();
              }}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                loginModalTab === 'login'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <LogIn className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
              <span>Login</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={loginModalTab === 'signup'}
              onClick={() => {
                setLoginModalTab('signup');
                setCustomerResetStep('none');
                setAdminResetStep('none');
                setLocalError(null);
                clearAuthError();
              }}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                loginModalTab === 'signup'
                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <UserPlus className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
              <span>Sign Up</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={loginModalTab === 'staff'}
              onClick={() => {
                setLoginModalTab('staff');
                setCustomerResetStep('none');
                setAdminResetStep('none');
                setLocalError(null);
                clearAuthError();
              }}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                loginModalTab === 'staff'
                  ? 'bg-gradient-to-r from-emerald-600 to-cyan-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Briefcase className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
              <span>Staff</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={loginModalTab === 'shop'}
              onClick={() => {
                setLoginModalTab('shop');
                setCustomerResetStep('none');
                setAdminResetStep('none');
                setLocalError(null);
                clearAuthError();
              }}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                loginModalTab === 'shop'
                  ? 'bg-gradient-to-r from-amber-600 to-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Lock className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
              <span>Admin</span>
            </button>
          </div>

          {signupSuccessBanner && loginModalTab === 'login' && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50/70 to-white p-3.5 text-xs text-emerald-950">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <p className="font-bold text-emerald-950">
                    Sign Up Success! Welcome, {signupSuccessBanner.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyBannerCreds()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-900 hover:bg-emerald-50"
                >
                  {copiedBannerCreds ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <div className="mt-2 space-y-1 rounded-lg border border-emerald-200/80 bg-white p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">Login ID:</span>
                  <span className="font-mono text-[11px] font-bold tabular-nums text-slate-900">
                    {signupSuccessBanner.phone} · {signupSuccessBanner.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">Password:</span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono text-[11px] font-bold text-slate-900">
                      {showBannerPassword
                        ? signupSuccessBanner.password
                        : '•'.repeat(signupSuccessBanner.password.length)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBannerPassword((prev) => !prev)}
                      aria-label={
                        showBannerPassword ? 'Hide saved password' : 'Show saved password'
                      }
                      className="rounded p-0.5 text-slate-500 hover:bg-slate-100"
                    >
                      {showBannerPassword ? (
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3 w-3" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[11px] text-emerald-900">
                  Now log in below to open services.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLoginIdentifier(signupSuccessBanner.phone);
                    setLoginPassword(signupSuccessBanner.password);
                  }}
                  className="font-bold text-blue-700 underline"
                >
                  Use Credentials
                </button>
              </div>
            </div>
          )}

          {passwordResetSuccessNote &&
            customerResetStep === 'none' &&
            adminResetStep === 'none' && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-950">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>{passwordResetSuccessNote}</span>
              </div>
            )}

          {activeError && (
            <div
              role="alert"
              className="mt-4 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-950"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <span>{activeError}</span>
              </div>

              {phoneOtpNeedsSetup && (
                <div className="rounded-md border border-amber-200/80 bg-white/80 p-2.5 text-[11px] leading-relaxed text-slate-700">
                  <p className="font-semibold text-slate-900">
                    Shop Owner: How to enable live SMS OTP
                  </p>
                  <p className="mt-1">
                    1. Open{' '}
                    <a
                      href={firebaseProvidersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-blue-700 underline"
                    >
                      <span>Firebase Authentication Providers</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>{' '}
                    and enable <strong>Phone</strong>.
                  </p>
                  {currentHost && (
                    <p className="mt-0.5">
                      2. Add{' '}
                      <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-900">
                        {currentHost}
                      </code>{' '}
                      under <strong>Authentication → Settings → Authorized domains</strong>.
                    </p>
                  )}
                </div>
              )}

              {googleSignInNeedsNewTab && typeof window !== 'undefined' && (
                <div className="rounded-md border border-amber-200/80 bg-white/80 p-2.5 text-[11px] leading-relaxed text-slate-700">
                  {isTopLevelWindow ? (
                    <>
                      <p>
                        Your browser blocked the Google popup window. Use full-page
                        redirect sign-in instead:
                      </p>
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void signInWithGoogleRedirect(loginModalTab)}
                        className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        <span>Continue with Full-Page Google Login</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <p>
                        If Google Sign-In popup is blocked inside this preview frame, open
                        the app directly in a browser tab and sign in there:
                      </p>
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                      >
                        <span>Open App in New Tab</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </>
                  )}
                </div>
              )}
              {unauthorizedDomainHost && (
                <div className="rounded-md border border-amber-200/80 bg-white/80 p-2.5 text-[11px] leading-relaxed text-slate-700">
                  <p className="font-semibold text-slate-900">
                    Add your published domain to Firebase (one-time step):
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2 py-1.5">
                    <code className="truncate font-mono text-[10px] font-semibold text-slate-900">
                      {unauthorizedDomainHost}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyUnauthorizedDomain()}
                      className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white hover:bg-slate-800"
                    >
                      {copiedDomain ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy Domain</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5">
                    Open{' '}
                    <a
                      href={firebaseAuthorizedDomainsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-blue-700 underline"
                    >
                      <span>Firebase Authentication Settings</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>{' '}
                    → <strong>Authorized domains</strong> → click{' '}
                    <strong>Add domain</strong> → paste{' '}
                    <strong>{unauthorizedDomainHost}</strong> → click <strong>Add</strong>.
                  </p>
                </div>
              )}
            </div>
          )}

          {loginModalTab === 'login' || loginModalTab === 'signup' ? (
            <div className="mt-5 space-y-4">
              {isCustomer ? (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
                  <p className="font-semibold">
                    {isPhoneOtpCustomer
                      ? `OTP Verified (${user?.phoneNumber ?? ''}). Your Customer Portal is active below.`
                      : isMobileCustomer && mobileCustomer
                        ? `Signed in (${mobileCustomer.name} · ${mobileCustomer.phone}). Your Customer Portal is active below.`
                        : `Signed in as ${user?.email ?? 'Customer'}. Your Customer Portal is active below.`}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        closeLoginModal();
                        document.getElementById('customer-portal')?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      Open My Portal
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutAccount()}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : loginModalTab === 'signup' ? (
                <>
                  <form
                    onSubmit={(e) => void handleModalCustomerSignUp(e)}
                    noValidate
                    className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <UserPlus className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                      <p className="text-xs font-bold text-slate-900">
                        Create New Account
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="modal-signup-first"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          First Name <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="modal-signup-first"
                          type="text"
                          autoComplete="given-name"
                          value={signupFirstName}
                          onChange={(e) => setSignupFirstName(e.target.value)}
                          placeholder="e.g., Karthik"
                          className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="modal-signup-last"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Last Name <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="modal-signup-last"
                          type="text"
                          autoComplete="family-name"
                          value={signupLastName}
                          onChange={(e) => setSignupLastName(e.target.value)}
                          placeholder="e.g., S"
                          className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="modal-signup-phone"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Mobile Number (10 digits) <span className="text-red-600">*</span>
                      </label>
                      <div className="mt-1 flex">
                        <span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold tabular-nums text-slate-700">
                          +91
                        </span>
                        <input
                          id="modal-signup-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={12}
                          value={signupPhone}
                          onChange={(e) => setSignupPhone(e.target.value)}
                          placeholder="9876543210"
                          className="block min-h-[40px] w-full rounded-r-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="modal-signup-email"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Email ID <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="modal-signup-email"
                        type="email"
                        autoComplete="email"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="modal-signup-password"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Create Password (min 6 chars) <span className="text-red-600">*</span>
                      </label>
                      <div className="relative mt-1">
                        <input
                          id="modal-signup-password"
                          type={showSignupPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          placeholder="Choose a password"
                          className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword((prev) => !prev)}
                          aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                        >
                          {showSignupPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn}
                      className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60"
                    >
                      <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{signingIn ? 'Creating Account...' : 'Create Account'}</span>
                    </button>
                  </form>

                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400">
                      or sign up with Google
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle('signup')}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-60"
                  >
                    <UserPlus className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    <span>
                      {signingIn ? 'Opening Google...' : 'Sign Up with Google Account'}
                    </span>
                  </button>
                </>
              ) : customerResetStep === 'verify' ? (
                <form
                  onSubmit={(e) => void handleModalCustomerForgotSubmit(e)}
                  noValidate
                  className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MailCheck className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                      <p className="text-xs font-bold text-slate-900">
                        Verify Email ID for Password Reset
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerResetStep('none');
                        setLocalError(null);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                    >
                      <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                      <span>Back</span>
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="modal-forgot-email"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Registered Email ID <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="modal-forgot-email"
                      type="email"
                      value={forgotCustEmail}
                      onChange={(e) => setForgotCustEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="modal-forgot-phone"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Registered Mobile Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="modal-forgot-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={12}
                      value={forgotCustPhone}
                      onChange={(e) => setForgotCustPhone(e.target.value)}
                      placeholder="9876543210"
                      className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={signingIn}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60"
                  >
                    <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {signingIn ? 'Verifying...' : 'Verify Email & Send Reset Link'}
                    </span>
                  </button>
                </form>
              ) : customerResetStep === 'link-sent' ? (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-950">Email Verified · Reset Link Ready</p>
                    <button
                      type="button"
                      onClick={() => setCustomerResetStep('none')}
                      className="text-[11px] font-semibold text-slate-600 hover:underline"
                    >
                      Back
                    </button>
                  </div>
                  {custResetDelivery === 'email' ? (
                    <p className="leading-relaxed">
                      Reset link sent to <strong>{custResetMaskedEmail}</strong>. Open your
                      inbox to set a New Password &amp; Confirm Password.
                    </p>
                  ) : (
                    <>
                      <p className="leading-relaxed">
                        Email <strong>{custResetMaskedEmail}</strong> verified. Open your
                        reset link below:
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          setCustomerResetStep('reset-form');
                        }}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        <span>Open Password Reset Link</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              ) : customerResetStep === 'reset-form' ? (
                <form
                  onSubmit={(e) => void handleModalCustomerResetSubmit(e)}
                  noValidate
                  className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">Set New Password</p>
                    <button
                      type="button"
                      onClick={() => setCustomerResetStep('none')}
                      className="text-[11px] font-semibold text-slate-600 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="modal-cust-new-pass"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      New Password <span className="text-red-600">*</span>
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="modal-cust-new-pass"
                        type={showCustNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={custNewPassword}
                        onChange={(e) => setCustNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCustNewPassword((prev) => !prev)}
                        aria-label={showCustNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                      >
                        {showCustNewPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="modal-cust-confirm-pass"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Confirm New Password <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="modal-cust-confirm-pass"
                      type={showCustNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={custConfirmPassword}
                      onChange={(e) => setCustConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={signingIn}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{signingIn ? 'Updating...' : 'Update Password & Login'}</span>
                  </button>
                </form>
              ) : (
                <>
                  {/* Login Mode Switcher: Mobile & Password vs SMS OTP */}
                  {!otpPhonePending && (
                    <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMode('password');
                          setLocalError(null);
                        }}
                        className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${
                          mobileMode === 'password'
                            ? 'bg-white text-blue-700 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <PhoneCall className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Mobile &amp; Password</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMode('otp');
                          setLocalError(null);
                          clearAuthError();
                        }}
                        className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${
                          mobileMode === 'otp'
                            ? 'bg-white text-blue-700 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <KeyRound className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>SMS OTP Login</span>
                      </button>
                    </div>
                  )}

                  {otpPhonePending ? (
                    <form
                      onSubmit={handleVerifyOtp}
                      noValidate
                      className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2
                            className="h-4 w-4 text-emerald-700 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-xs font-bold text-slate-900">
                            Enter 6-Digit SMS OTP
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            resetCustomerOtpFlow();
                            setOtpInput('');
                            setLocalError(null);
                          }}
                          className="text-[11px] font-semibold text-blue-700 hover:underline"
                        >
                          Change Number
                        </button>
                      </div>

                      <p className="mt-1 text-[11px] text-slate-600">
                        OTP sent to{' '}
                        <strong className="tabular-nums text-slate-900">
                          +91 {otpPhonePending}
                        </strong>
                        .
                      </p>

                      <div className="mt-3">
                        <label
                          htmlFor="login-otp-code"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          6-Digit OTP <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="login-otp-code"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) =>
                            setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="• • • • • •"
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-center font-mono text-lg font-bold tracking-[0.4em] tabular-nums text-slate-900 placeholder:tracking-normal focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={verifyingOtp || otpInput.length !== 6}
                        className="mt-3.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 disabled:opacity-60"
                      >
                        <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {verifyingOtp ? 'Verifying OTP...' : 'Verify OTP & Login'}
                        </span>
                      </button>

                      <div className="mt-2.5 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Didn&apos;t receive SMS?</span>
                        <button
                          type="button"
                          disabled={resendCooldown > 0 || sendingOtp}
                          onClick={() => void handleResendOtp()}
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline disabled:text-slate-400 disabled:no-underline"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {resendCooldown > 0
                              ? `Resend OTP in ${resendCooldown}s`
                              : 'Resend OTP'}
                          </span>
                        </button>
                      </div>
                    </form>
                  ) : mobileMode === 'otp' ? (
                    <form
                      onSubmit={handleSendOtp}
                      noValidate
                      className="rounded-xl border border-blue-200 bg-blue-50/50 p-4"
                    >
                      <div className="flex items-center gap-2">
                        <Smartphone
                          className="h-4 w-4 text-blue-700 shrink-0"
                          aria-hidden="true"
                        />
                        <p className="text-xs font-bold text-slate-900">
                          Mobile Number OTP Login
                        </p>
                      </div>

                      <div className="mt-3">
                        <label
                          htmlFor="login-otp-phone"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          10-Digit Mobile Number <span className="text-red-600">*</span>
                        </label>
                        <div className="mt-1 flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-blue-700 focus-within:ring-2 focus-within:ring-blue-100">
                          <span className="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold tabular-nums text-slate-700">
                            +91
                          </span>
                          <input
                            id="login-otp-phone"
                            type="tel"
                            inputMode="numeric"
                            maxLength={12}
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(e.target.value)}
                            placeholder="9876543210"
                            className="block min-h-[42px] w-full bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={sendingOtp}
                        className="mt-3.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:opacity-60"
                      >
                        <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{sendingOtp ? 'Sending OTP...' : 'Send 6-Digit OTP'}</span>
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={(e) => void handleModalCustomerLogin(e)}
                      noValidate
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                    >
                      <div>
                        <label
                          htmlFor="modal-login-id"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Mobile Number or Email ID <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="modal-login-id"
                          type="text"
                          autoComplete="username"
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="9876543210 or name@example.com"
                          className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="modal-login-password"
                            className="block text-[11px] font-semibold text-slate-700"
                          >
                            Password <span className="text-red-600">*</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalError(null);
                              clearAuthError();
                              setPasswordResetSuccessNote(null);
                              setCustomerResetStep('verify');
                            }}
                            className="text-[11px] font-semibold text-blue-700 hover:underline"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <div className="relative mt-1">
                          <input
                            id="modal-login-password"
                            type={showLoginPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((prev) => !prev)}
                            aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                          >
                            {showLoginPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={signingIn}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60"
                      >
                        <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{signingIn ? 'Signing In...' : 'Login'}</span>
                      </button>
                    </form>
                  )}

                  {/* Invisible reCAPTCHA mount container for Firebase Phone Auth */}
                  <div ref={recaptchaContainerRef} />

                  {/* Divider */}
                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400">
                      or continue with Google
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  {/* Option 2: Google Email Sign-In */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void signInWithGoogle('login')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-60"
                    >
                      <UserPlus
                        className="h-4 w-4 shrink-0 text-blue-700"
                        aria-hidden="true"
                      />
                      <span>
                        {signingIn
                          ? 'Opening Google Sign-In...'
                          : 'Google Email Login (With Bill History)'}
                      </span>
                    </button>

                    {isTopLevelWindow && (
                      <p className="text-center text-[11px] text-slate-500">
                        Popup blocked on mobile?{' '}
                        <button
                          type="button"
                          disabled={signingIn}
                          onClick={() => void signInWithGoogleRedirect('login')}
                          className="font-semibold text-blue-700 hover:underline disabled:opacity-60"
                        >
                          Use Full-Page Google Redirect
                        </button>
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : loginModalTab === 'staff' ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-emerald-800" aria-hidden="true" />
                  <p className="text-xs font-bold text-slate-900">
                    Admin-Issued Staff Login Only
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  Sign in with the Staff ID &amp; password created by Admin to mark daily
                  attendance, download salary pay slips, print bills, and use counter tools.
                </p>
              </div>

              {isStaff ? (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
                  <p className="font-semibold">
                    Staff Portal is active for {shopAdminUsername ?? 'Staff'}.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        closeLoginModal();
                        document.getElementById('staff-workspace')?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Open Attendance &amp; Pay Slips
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutAccount()}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Exit Staff
                    </button>
                  </div>
                </div>
              ) : shopServerAvailable === false ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2 text-xs text-amber-950">
                  <p className="font-bold">
                    Staff login server is offline on this published URL
                  </p>
                  <p className="leading-relaxed text-amber-900">
                    Deploy as a full-stack app (<code className="font-mono text-[11px]">npm start</code>)
                    so staff logins can be verified on the server.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleStaffCredentialLogin(e)}
                  noValidate
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  {staffConfigured === false && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 text-[11px] leading-relaxed text-blue-950">
                      No staff account is created yet. Sign in to{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setLoginModalTab('shop');
                          setLocalError(null);
                          clearAuthError();
                        }}
                        className="font-bold underline"
                      >
                        Admin Portal
                      </button>{' '}
                      to issue Staff IDs &amp; passwords under{' '}
                      <strong>Staff Accounts, Attendance &amp; Salary Payroll</strong>.
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="modal-staff-username"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Staff Username <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="modal-staff-username"
                      type="text"
                      autoComplete="username"
                      value={staffUsername}
                      onChange={(e) => setStaffUsername(e.target.value)}
                      placeholder="Enter staff username"
                      className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="modal-staff-password"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Staff Password <span className="text-red-600">*</span>
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="modal-staff-password"
                        type={showStaffPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={staffPassword}
                        onChange={(e) => setStaffPassword(e.target.value)}
                        placeholder="Enter staff password"
                        className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStaffPassword((prev) => !prev)}
                        aria-label={
                          showStaffPassword ? 'Hide password' : 'Show password'
                        }
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                      >
                        {showStaffPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={signingIn}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {signingIn ? 'Verifying Staff Login...' : 'Sign In to Staff Portal'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className="h-4 w-4 text-slate-900"
                    aria-hidden="true"
                  />
                  <p className="text-xs font-bold text-slate-900">
                    Admin Portal Access Only
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Sign in with your Shop Admin Username &amp; Password, or with Google (
                  <span className="font-mono font-semibold text-slate-900">
                    {SHOP_OWNER_EMAIL}
                  </span>
                  ), for full owner control, ledger deletes, and Staff account setup.
                </p>
              </div>

              {isAdmin ? (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
                  <p className="font-semibold">
                    {isFirebaseShopOwner
                      ? `Admin Portal is unlocked for ${SHOP_OWNER_EMAIL} (Cloud Sync).`
                      : `Admin Portal is unlocked for ${shopAdminUsername ?? 'Shop Admin'}.`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        closeLoginModal();
                        document.getElementById('billing')?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Go to Billing Counter
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutAccount()}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Lock Admin
                    </button>
                  </div>

                  {!isFirebaseShopOwner && (
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void signInWithGoogle('shop')}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100/60 disabled:opacity-60"
                    >
                      <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {signingIn
                          ? 'Connecting Google Sync...'
                          : `Connect Google Sync (${SHOP_OWNER_EMAIL})`}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {adminResetStep === 'verify' ? (
                    <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/40 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <KeyRound className="h-4 w-4 text-rose-700 shrink-0" aria-hidden="true" />
                          <p className="text-xs font-bold text-slate-900">
                            Reset or Change Admin Password
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminResetStep('none');
                            setLocalError(null);
                            clearAuthError();
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                        >
                          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                          <span>Back</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1 rounded-lg border border-rose-200 bg-white p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAdminForgotMethod('email');
                            setLocalError(null);
                            clearAuthError();
                          }}
                          className={`min-h-[34px] rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                            adminForgotMethod === 'email'
                              ? 'bg-rose-600 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Owner Email Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminForgotMethod('current');
                            setLocalError(null);
                            clearAuthError();
                          }}
                          className={`min-h-[34px] rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                            adminForgotMethod === 'current'
                              ? 'bg-rose-600 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Use Current Password
                        </button>
                      </div>

                      {adminForgotMethod === 'email' ? (
                        <div className="space-y-3">
                          <div>
                            <label
                              htmlFor="modal-admin-forgot-email"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Shop Owner Email ID <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="modal-admin-forgot-email"
                              type="email"
                              value={forgotAdminEmail}
                              onChange={(e) => setForgotAdminEmail(e.target.value)}
                              placeholder={SHOP_OWNER_EMAIL}
                              className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={signingIn}
                            onClick={() => void handleModalAdminForgotRequest(true)}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:from-amber-700 hover:to-rose-700 disabled:opacity-60"
                          >
                            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {signingIn
                                ? 'Verifying Owner Google...'
                                : 'Verify Owner Email via Google'}
                            </span>
                          </button>

                          {emailDeliveryConfigured && (
                            <button
                              type="button"
                              disabled={signingIn}
                              onClick={() => void handleModalAdminForgotRequest(false)}
                              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-60"
                            >
                              <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Send Reset Link to {SHOP_OWNER_EMAIL}</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => void handleModalAdminChangeWithCurrent(e)}
                          noValidate
                          className="space-y-3"
                        >
                          <div>
                            <label
                              htmlFor="modal-admin-curr-user"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Current Admin Username <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="modal-admin-curr-user"
                              type="text"
                              autoComplete="username"
                              value={adminCurrentUsername}
                              onChange={(e) => setAdminCurrentUsername(e.target.value)}
                              placeholder="Enter current admin username"
                              className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="modal-admin-curr-pass"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Current Admin Password <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="modal-admin-curr-pass"
                              type={showAdminNewPassword ? 'text' : 'password'}
                              autoComplete="current-password"
                              value={adminCurrentPassword}
                              onChange={(e) => setAdminCurrentPassword(e.target.value)}
                              placeholder="Enter current admin password"
                              className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="modal-admin-curr-new-user"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              New Admin Username (optional)
                            </label>
                            <input
                              id="modal-admin-curr-new-user"
                              type="text"
                              value={adminNewUsername}
                              onChange={(e) => setAdminNewUsername(e.target.value)}
                              placeholder="Leave blank to keep current username"
                              className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="modal-admin-curr-new-pass"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              New Admin Password <span className="text-red-600">*</span>
                            </label>
                            <div className="relative mt-1">
                              <input
                                id="modal-admin-curr-new-pass"
                                type={showAdminNewPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={adminNewPassword}
                                onChange={(e) => setAdminNewPassword(e.target.value)}
                                placeholder="Minimum 6 characters"
                                className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setShowAdminNewPassword((prev) => !prev)}
                                aria-label={
                                  showAdminNewPassword ? 'Hide password' : 'Show password'
                                }
                                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                              >
                                {showAdminNewPassword ? (
                                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Eye className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="modal-admin-curr-confirm-pass"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Confirm New Admin Password <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="modal-admin-curr-confirm-pass"
                              type={showAdminNewPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={adminConfirmPassword}
                              onChange={(e) => setAdminConfirmPassword(e.target.value)}
                              placeholder="Re-enter new admin password"
                              className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={signingIn}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {signingIn ? 'Updating...' : 'Change Admin Password'}
                            </span>
                          </button>
                        </form>
                      )}
                    </div>
                  ) : adminResetStep === 'link-sent' ? (
                    <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-950">
                          Owner Verified · Admin Reset Link Ready
                        </p>
                        <button
                          type="button"
                          onClick={() => setAdminResetStep('none')}
                          className="text-[11px] font-semibold text-slate-600 hover:underline"
                        >
                          Back
                        </button>
                      </div>
                      {adminResetDelivery === 'email' ? (
                        <p className="leading-relaxed">
                          Reset link sent to <strong>{adminResetMaskedEmail}</strong>.
                        </p>
                      ) : (
                        <>
                          <p className="leading-relaxed">
                            Verified owner{' '}
                            <strong>{adminResetMaskedEmail || SHOP_OWNER_EMAIL}</strong>.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalError(null);
                              setAdminResetStep('reset-form');
                            }}
                            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-3 py-2 text-xs font-semibold text-white"
                          >
                            <KeyRound className="h-4 w-4" aria-hidden="true" />
                            <span>Open Admin Reset Password Link</span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  ) : adminResetStep === 'reset-form' ? (
                    <form
                      onSubmit={(e) => void handleModalAdminResetSubmit(e)}
                      noValidate
                      className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900">
                          Reset Admin ID &amp; Password
                        </p>
                        <button
                          type="button"
                          onClick={() => setAdminResetStep('none')}
                          className="text-[11px] font-semibold text-slate-600 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>

                      <div>
                        <label
                          htmlFor="modal-admin-reset-user"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Admin Username (optional — leave blank to keep current)
                        </label>
                        <input
                          id="modal-admin-reset-user"
                          type="text"
                          value={adminNewUsername}
                          onChange={(e) => setAdminNewUsername(e.target.value)}
                          placeholder="Enter admin username (optional)"
                          className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="modal-admin-new-pass"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          New Admin Password <span className="text-red-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <input
                            id="modal-admin-new-pass"
                            type={showAdminNewPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={adminNewPassword}
                            onChange={(e) => setAdminNewPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminNewPassword((prev) => !prev)}
                            aria-label={
                              showAdminNewPassword ? 'Hide password' : 'Show password'
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                          >
                            {showAdminNewPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="modal-admin-confirm-new-pass"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Confirm New Admin Password{' '}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="modal-admin-confirm-new-pass"
                          type={showAdminNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={adminConfirmPassword}
                          onChange={(e) => setAdminConfirmPassword(e.target.value)}
                          placeholder="Re-enter new admin password"
                          className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={signingIn}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn ? 'Updating...' : 'Save New Admin Password'}
                        </span>
                      </button>
                    </form>
                  ) : shopAuthStatusLoading && shopAuthSetupRequired === null ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600">
                      Checking shop login server...
                    </div>
                  ) : shopServerAvailable === false ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2 text-xs text-amber-950">
                      <p className="font-bold">
                        Username &amp; Password server is offline on this published URL
                      </p>
                      <p className="leading-relaxed text-amber-900">
                        This published site is serving static files without the Express
                        server (<code className="font-mono text-[11px]">node server.ts</code>
                        ). To use Username &amp; Password on a published link, deploy as a
                        full-stack app (Cloud Run with <code className="font-mono text-[11px]">npm start</code>),
                        or add{' '}
                        <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">
                          {currentHost || 'this domain'}
                        </code>{' '}
                        to Firebase Authorized Domains and sign in with Google below.
                      </p>
                    </div>
                  ) : shopAuthSetupRequired ? (
                    <form
                      onSubmit={(e) => void handleShopSetupSubmit(e)}
                      noValidate
                      className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Activate Admin Login
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          Set your Admin Username &amp; Password below to activate the Admin Portal.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="shop-setup-username"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Admin Username <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="shop-setup-username"
                          type="text"
                          autoComplete="username"
                          value={shopUsername}
                          onChange={(e) => setShopUsername(e.target.value)}
                          placeholder="Enter admin username"
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="shop-setup-password"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Admin Password <span className="text-red-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <input
                            id="shop-setup-password"
                            type={showShopPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={shopPassword}
                            onChange={(e) => setShopPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowShopPassword((prev) => !prev)}
                            aria-label={
                              showShopPassword ? 'Hide password' : 'Show password'
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                          >
                            {showShopPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="shop-setup-password-confirm"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Confirm Password <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="shop-setup-password-confirm"
                          type={showShopPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={shopPasswordConfirm}
                          onChange={(e) => setShopPasswordConfirm(e.target.value)}
                          placeholder="Re-enter password"
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={signingIn}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:from-amber-700 hover:to-rose-700 disabled:opacity-60"
                      >
                        <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn
                            ? 'Setting Up Admin Access...'
                            : 'Save Admin Access & Unlock'}
                        </span>
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={(e) => void handleShopCredentialLogin(e)}
                      noValidate
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <KeyRound
                          className="h-4 w-4 text-rose-700 shrink-0"
                          aria-hidden="true"
                        />
                        <p className="text-xs font-bold text-slate-900">
                          Admin Username &amp; Password Login
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="shop-login-username"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Admin Username <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="shop-login-username"
                          type="text"
                          autoComplete="username"
                          value={shopUsername}
                          onChange={(e) => setShopUsername(e.target.value)}
                          placeholder="Enter admin username"
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="shop-login-password"
                            className="block text-[11px] font-semibold text-slate-700"
                          >
                            Admin Password <span className="text-red-600">*</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalError(null);
                              clearAuthError();
                              setPasswordResetSuccessNote(null);
                              setAdminResetStep('verify');
                            }}
                            className="text-[11px] font-semibold text-rose-700 hover:underline"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <div className="relative mt-1">
                          <input
                            id="shop-login-password"
                            type={showShopPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={shopPassword}
                            onChange={(e) => setShopPassword(e.target.value)}
                            placeholder="Enter admin password"
                            className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowShopPassword((prev) => !prev)}
                            aria-label={
                              showShopPassword ? 'Hide password' : 'Show password'
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                          >
                            {showShopPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={signingIn}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:from-amber-700 hover:to-rose-700 disabled:opacity-60"
                      >
                        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn ? 'Verifying Admin Portal...' : 'Sign In to Admin Portal'}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* Divider */}
                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400">
                      or Google Cloud Sync
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  {/* Option 2: Google Shop Owner Sign-In */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void signInWithGoogle('shop')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-60"
                    >
                      <UserCheck
                        className="h-4 w-4 shrink-0 text-slate-700"
                        aria-hidden="true"
                      />
                      <span>
                        {signingIn
                          ? 'Verifying Google Account...'
                          : 'Sign In with Google (Owner Email)'}
                      </span>
                    </button>

                    {isTopLevelWindow && (
                      <p className="text-center text-[11px] text-slate-500">
                        Popup blocked on mobile?{' '}
                        <button
                          type="button"
                          disabled={signingIn}
                          onClick={() => void signInWithGoogleRedirect('shop')}
                          className="font-semibold text-blue-700 hover:underline disabled:opacity-60"
                        >
                          Use Full-Page Google Redirect
                        </button>
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
