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
  Phone,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import firebaseConfig from '../../firebase-applet-config.json';
import { useShopAuth, type LoginTab } from '../context/ShopAuthContext';
import { BUSINESS_INFO } from '../data/businessData';
import { auth, SHOP_OWNER_EMAIL } from '../firebase';

function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function getPasswordStrength(password: string): {
  level: 0 | 1 | 2 | 3;
  label: string;
  barClass: string;
} {
  if (!password) return { level: 0, label: '', barClass: 'bg-slate-200' };
  const hasMix =
    /[A-Za-z]/.test(password) &&
    (/[0-9]/.test(password) || /[^A-Za-z0-9]/.test(password));
  if (password.length >= 8 && hasMix) {
    return { level: 3, label: 'Strong password', barClass: 'bg-emerald-600' };
  }
  if (password.length >= 6) {
    return { level: 2, label: 'Good password', barClass: 'bg-blue-600' };
  }
  return { level: 1, label: 'Minimum 6 characters', barClass: 'bg-amber-500' };
}

const PORTAL_META: Record<
  LoginTab,
  {
    kicker: string;
    kickerColor: string;
    title: string;
    subtitle: string;
    activeTabGradient: string;
    primaryBtnGradient: string;
    shortLabel: string;
    fullLabel: string;
  }
> = {
  login: {
    kicker: 'Member Access',
    kickerColor: 'text-blue-700',
    title: 'Login to your account',
    subtitle: 'Enter your Mobile Number or Email ID & Password to access services.',
    activeTabGradient: 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm',
    primaryBtnGradient:
      'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700',
    shortLabel: 'Login',
    fullLabel: 'Login',
  },
  signup: {
    kicker: 'New Registration',
    kickerColor: 'text-teal-700',
    title: 'Create your account',
    subtitle: 'Register with First Name, Last Name, Mobile No & Email ID.',
    activeTabGradient: 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm',
    primaryBtnGradient:
      'bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700',
    shortLabel: 'Sign Up',
    fullLabel: 'Sign Up',
  },
  staff: {
    kicker: 'Authorized Counter Staff',
    kickerColor: 'text-cyan-700',
    title: 'Staff Portal',
    subtitle: 'Use admin-issued Staff ID & Password for attendance, payslips & counter.',
    activeTabGradient: 'bg-gradient-to-r from-emerald-600 to-cyan-700 text-white shadow-sm',
    primaryBtnGradient:
      'bg-gradient-to-r from-emerald-600 to-cyan-700 hover:from-emerald-700 hover:to-cyan-800',
    shortLabel: 'Staff',
    fullLabel: 'Staff Portal',
  },
  shop: {
    kicker: 'Owner Control',
    kickerColor: 'text-rose-700',
    title: 'Admin Portal',
    subtitle: 'Manage staff IDs, attendance, payroll & billing.',
    activeTabGradient: 'bg-gradient-to-r from-amber-600 to-rose-600 text-white shadow-sm',
    primaryBtnGradient:
      'bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700',
    shortLabel: 'Admin',
    fullLabel: 'Admin Portal',
  },
};

const TAB_ORDER: LoginTab[] = ['login', 'signup', 'staff', 'shop'];

interface CreatedAccountSummary {
  name: string;
  phone: string;
  email: string;
  password: string;
}

type ResetStep = 'none' | 'verify' | 'link-sent' | 'reset-form';

export function PortalLoginCard() {
  const {
    shopAuthSetupRequired,
    staffConfigured,
    shopAuthStatusLoading,
    shopServerAvailable,
    emailDeliveryConfigured,
    pendingResetLink,
    clearPendingResetLink,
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
    signUpCustomerAccount,
    loginCustomerAccount,
    requestCustomerPasswordReset,
    requestAdminPasswordReset,
    verifyResetToken,
    completeCustomerPasswordReset,
    completeAdminPasswordReset,
    changeAdminPassword,
    signInWithGoogle,
    signInWithGoogleRedirect,
    sendCustomerPhoneOtp,
    verifyCustomerPhoneOtp,
    resetCustomerOtpFlow,
    refreshShopAuthStatus,
  } = useShopAuth();

  const [activePortal, setActivePortal] = useState<LoginTab>('login');
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');

  // Sign Up Success Banner (shown above Login form right after registration)
  const [signupSuccessBanner, setSignupSuccessBanner] =
    useState<CreatedAccountSummary | null>(null);
  const [showBannerPassword, setShowBannerPassword] = useState(false);
  const [copiedBannerCreds, setCopiedBannerCreds] = useState(false);

  // Customer Login states
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Customer OTP states
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Customer Sign Up states (First Name, Last Name, Mobile, Email, Password — NO village)
  const [signupFirstName, setSignupFirstName] = useState('');
  const [signupLastName, setSignupLastName] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  // Customer Forgot Password / Reset Link states
  const [customerResetStep, setCustomerResetStep] = useState<ResetStep>('none');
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
  const [passwordResetSuccessNote, setPasswordResetSuccessNote] = useState<string | null>(
    null
  );

  // Staff Portal states
  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPassword, setShowStaffPassword] = useState(false);

  // Admin Portal states
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasswordConfirm, setAdminPasswordConfirm] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Admin Forgot Password states
  const [adminResetStep, setAdminResetStep] = useState<ResetStep>('none');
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

  // Feedback states
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  // Handle landing via Password Reset Link (?resetToken=...&type=customer|admin)
  useEffect(() => {
    if (!pendingResetLink?.token) return;
    let active = true;
    const { token, type } = pendingResetLink;
    void verifyResetToken(token, type).then((result) => {
      if (!active) return;
      if (!result.valid) {
        setLocalError(
          result.error || 'This password reset link is invalid or has expired.'
        );
        clearPendingResetLink();
        return;
      }
      if (type === 'admin') {
        setActivePortal('shop');
        setAdminResetToken(token);
        setAdminResetMaskedEmail(result.maskedEmail || SHOP_OWNER_EMAIL);
        setAdminResetStep('reset-form');
      } else {
        setActivePortal('login');
        setLoginMethod('password');
        setCustResetToken(token);
        setCustResetMaskedEmail(result.maskedEmail || '');
        setCustomerResetStep('reset-form');
      }
      document
        .getElementById('portal-login')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      clearPendingResetLink();
    });
    return () => {
      active = false;
    };
  }, [pendingResetLink, verifyResetToken, clearPendingResetLink]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore cleanup errors
        }
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  const switchPortal = (next: LoginTab) => {
    setActivePortal(next);
    setLocalError(null);
    setCustomerResetStep('none');
    setAdminResetStep('none');
    clearAuthError();
    if (next === 'staff' || next === 'shop') {
      void refreshShopAuthStatus();
    }
  };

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

  const handleCustomerLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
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

  const handleCustomerSignUpSubmit = async (e: FormEvent<HTMLFormElement>) => {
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
      setLocalError('Please choose a password with at least 6 characters.');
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
      // Do NOT log in straight to services: show Sign Up Success + ID & Password on top, then switch to Login tab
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
      setActivePortal('login');
      setLoginMethod('password');
      setCustomerResetStep('none');
      clearAuthError();
    } else if (result.alreadyExists) {
      setLoginIdentifier(cleanPhone);
    }
  };

  const handleCustomerForgotSubmit = async (e: FormEvent<HTMLFormElement>) => {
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

  const handleCustomerResetSubmit = async (e: FormEvent<HTMLFormElement>) => {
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
        'Password updated successfully! Please log in with your new password.'
      );
    }
  };

  const handleAdminForgotRequest = async (useGoogleVerification: boolean) => {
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

  const handleAdminResetPasswordSubmit = async (e: FormEvent<HTMLFormElement>) => {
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
        setAdminUsername(res.username);
      }
      setAdminPassword('');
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

  const handleAdminChangeWithCurrentSubmit = async (e: FormEvent<HTMLFormElement>) => {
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
        setAdminUsername(res.username);
      }
      setAdminCurrentPassword('');
      setAdminPassword('');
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

  const handleStaffLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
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

  const handleAdminSetupSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanUser = adminUsername.trim();
    if (cleanUser.length < 3 || !/^[a-zA-Z0-9_@.-]+$/.test(cleanUser)) {
      setLocalError(
        'Username must be 3-60 characters using letters, numbers, _, ., -, or @.'
      );
      return;
    }
    if (adminPassword.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (adminPassword !== adminPasswordConfirm) {
      setLocalError('Passwords do not match. Please enter the same password twice.');
      return;
    }
    setLocalError(null);
    const ok = await setupShopAdminCredentials(cleanUser, adminPassword);
    if (ok) {
      setAdminPassword('');
      setAdminPasswordConfirm('');
    }
  };

  const handleAdminLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanUser = adminUsername.trim();
    if (!cleanUser || !adminPassword) {
      setLocalError('Please enter both admin username and password.');
      return;
    }
    setLocalError(null);
    const ok = await signInWithShopCredentials(cleanUser, adminPassword);
    if (ok) {
      setAdminPassword('');
      setPasswordResetSuccessNote(null);
    }
  };

  const signupStrength = useMemo(
    () => getPasswordStrength(signupPassword),
    [signupPassword]
  );
  const custResetStrength = useMemo(
    () => getPasswordStrength(custNewPassword),
    [custNewPassword]
  );
  const adminResetStrength = useMemo(
    () => getPasswordStrength(adminNewPassword),
    [adminNewPassword]
  );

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

  const meta = PORTAL_META[activePortal];

  return (
    <div id="portal-login" className="relative z-10 w-full">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-[28px] bg-gradient-to-r from-blue-500/20 via-teal-400/20 to-rose-500/20 blur-xl"
      />

      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl">
          {/* Colorful 5-Stop Spectrum Hairline */}
          <div
            className="h-2 w-full bg-gradient-to-r from-blue-600 via-teal-500 via-emerald-500 via-amber-500 to-rose-500"
            aria-hidden="true"
          />

          <div className="p-5 sm:p-7">
            {/* Dynamic Portal Title */}
            <div>
              <p className={`text-xs font-bold tracking-wide ${meta.kickerColor}`}>
                {meta.kicker}
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                {meta.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {meta.subtitle}
              </p>
            </div>

            {/* 4-Way Sliding Portal Switcher: Login | Sign Up | Staff | Admin */}
            <div
              role="tablist"
              aria-label="Account portal mode"
              className="mt-5 grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1"
            >
              {TAB_ORDER.map((tabId) => {
                const item = PORTAL_META[tabId];
                const isSelected = activePortal === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => switchPortal(tabId)}
                    className={`relative z-10 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      isSelected ? 'text-white' : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="gateway-active-tab"
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className={`absolute inset-0 -z-10 rounded-lg ${item.activeTabGradient}`}
                      />
                    )}
                    {tabId === 'login' && (
                      <LogIn
                        className="hidden h-3.5 w-3.5 shrink-0 sm:inline"
                        aria-hidden="true"
                      />
                    )}
                    {tabId === 'signup' && (
                      <UserPlus
                        className="hidden h-3.5 w-3.5 shrink-0 sm:inline"
                        aria-hidden="true"
                      />
                    )}
                    {tabId === 'staff' && (
                      <Briefcase
                        className="hidden h-3.5 w-3.5 shrink-0 sm:inline"
                        aria-hidden="true"
                      />
                    )}
                    {tabId === 'shop' && (
                      <Lock
                        className="hidden h-3.5 w-3.5 shrink-0 sm:inline"
                        aria-hidden="true"
                      />
                    )}
                    <span className="sm:hidden">{item.shortLabel}</span>
                    <span className="hidden sm:inline">{item.fullLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Sign Up Success Banner with ID & Password shown at top above Login */}
            {signupSuccessBanner && activePortal === 'login' && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50/70 to-white p-4 text-xs text-emerald-950 shadow-xs">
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
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50"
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

                <div className="mt-2.5 space-y-1.5 rounded-xl border border-emerald-200/80 bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-500">
                      Login ID (Mobile / Email)
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-900">
                      {signupSuccessBanner.phone} · {signupSuccessBanner.email}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-500">
                      Your Password
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-slate-900">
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
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        {showBannerPassword ? (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-emerald-900">
                    Now sign in below with your ID &amp; Password to open services.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginIdentifier(signupSuccessBanner.phone);
                      setLoginPassword(signupSuccessBanner.password);
                    }}
                    className="shrink-0 font-bold text-blue-700 underline hover:text-blue-800"
                  >
                    Use Credentials
                  </button>
                </div>
              </div>
            )}

            {/* Password Reset Success Notice */}
            {passwordResetSuccessNote &&
              customerResetStep === 'none' &&
              adminResetStep === 'none' && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-950">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>{passwordResetSuccessNote}</span>
                </div>
              )}

            {/* Shared Alert Banner */}
            {activeError && (
              <div
                role="alert"
                className="mt-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-950"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>{activeError}</span>
                </div>

                {phoneOtpNeedsSetup && (
                  <div className="rounded-lg border border-amber-200 bg-white p-2.5 text-[11px] leading-relaxed text-slate-700">
                    <p className="font-semibold text-slate-900">
                      Admin: Enable India SMS OTP in Firebase
                    </p>
                    <p className="mt-1">
                      Open{' '}
                      <a
                        href={firebaseProvidersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-blue-700 underline"
                      >
                        <span>Firebase Authentication</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>{' '}
                      and allow <strong>India (+91)</strong> under{' '}
                      <strong>Settings → SMS region policy</strong>.
                    </p>
                  </div>
                )}

                {googleSignInNeedsNewTab && typeof window !== 'undefined' && (
                  <div className="rounded-lg border border-amber-200 bg-white p-2.5 text-[11px] leading-relaxed text-slate-700">
                    {isTopLevelWindow ? (
                      <>
                        <p>
                          Popups were blocked by your browser. Continue with full-page
                          redirect instead:
                        </p>
                        <button
                          type="button"
                          disabled={signingIn}
                          onClick={() => void signInWithGoogleRedirect(activePortal)}
                          className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                        >
                          <span>Continue with Full-Page Google Login</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <p>
                          Embedded preview blocked Google popups. Open the app in a full
                          browser tab to continue:
                        </p>
                        <a
                          href={window.location.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Open in New Tab</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </>
                    )}
                  </div>
                )}

                {unauthorizedDomainHost && (
                  <div className="rounded-lg border border-amber-200 bg-white p-2.5 text-[11px] leading-relaxed text-slate-700">
                    <p className="font-semibold text-slate-900">
                      Add this domain in Firebase Authorized domains
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2 py-1">
                      <code className="truncate font-mono text-[10px] text-slate-900">
                        {unauthorizedDomainHost}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyUnauthorizedDomain()}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        {copiedDomain ? (
                          <>
                            <Check
                              className="h-3 w-3 text-emerald-700"
                              aria-hidden="true"
                            />
                            <span className="text-emerald-800">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-1.5">
                      Paste in{' '}
                      <a
                        href={firebaseAuthorizedDomainsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-blue-700 underline"
                      >
                        <span>Firebase Settings → Authorized domains</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      .
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Panel Body */}
            <AnimatePresence mode="wait" initial={false}>
              {/* TAB 1: LOGIN (with Email-Verified Forgot Password & Reset Link Flow) */}
              {activePortal === 'login' && (
                <motion.div
                  key="panel-login"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-5 space-y-4"
                >
                  {customerResetStep === 'verify' ? (
                    <form
                      onSubmit={(e) => void handleCustomerForgotSubmit(e)}
                      noValidate
                      className="space-y-3.5 rounded-2xl border border-blue-200 bg-blue-50/40 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <MailCheck
                            className="h-4 w-4 text-blue-700 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-sm font-bold text-slate-950">
                            Verify Email ID for Password Reset
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomerResetStep('none');
                            setLocalError(null);
                            clearAuthError();
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-950"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Back</span>
                        </button>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-600">
                        Verify your registered Email ID and Mobile Number below to receive
                        your password reset link.
                      </p>

                      <div>
                        <label
                          htmlFor="gw-forgot-email"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Registered Email ID <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-forgot-email"
                          type="email"
                          autoComplete="email"
                          value={forgotCustEmail}
                          onChange={(e) => setForgotCustEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="gw-forgot-phone"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Registered Mobile Number <span className="text-red-600">*</span>
                        </label>
                        <div className="mt-1 flex">
                          <span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-700">
                            +91
                          </span>
                          <input
                            id="gw-forgot-phone"
                            type="tel"
                            inputMode="tel"
                            value={forgotCustPhone}
                            onChange={(e) => setForgotCustPhone(e.target.value)}
                            placeholder="9876543210"
                            className="block min-h-[44px] w-full rounded-r-lg border border-slate-300 bg-white px-3.5 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={signingIn}
                        className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                      >
                        <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn
                            ? 'Verifying Email ID...'
                            : 'Verify Email & Send Reset Link'}
                        </span>
                      </button>
                    </form>
                  ) : customerResetStep === 'link-sent' ? (
                    <div className="space-y-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2
                            className="h-4 w-4 text-emerald-700 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-sm font-bold text-slate-950">
                            Email Verified · Reset Link Sent
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCustomerResetStep('none')}
                          className="text-xs font-semibold text-slate-600 hover:underline"
                        >
                          Back to Login
                        </button>
                      </div>

                      {custResetDelivery === 'email' ? (
                        <p className="leading-relaxed text-slate-700">
                          A secure password reset link has been sent to{' '}
                          <strong className="text-slate-950">{custResetMaskedEmail}</strong>
                          . Open the link in your email to set your New Password &amp;
                          Confirm Password (valid for 15 minutes).
                        </p>
                      ) : (
                        <>
                          <p className="leading-relaxed text-slate-700">
                            Email <strong className="text-slate-950">{custResetMaskedEmail}</strong>{' '}
                            has been verified. Open your verified Password Reset Link below
                            to set a New Password and Confirm Password:
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalError(null);
                              clearAuthError();
                              setCustomerResetStep('reset-form');
                            }}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:from-emerald-700 hover:to-teal-700 whitespace-nowrap"
                          >
                            <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Open Password Reset Link</span>
                            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  ) : customerResetStep === 'reset-form' ? (
                    <form
                      onSubmit={(e) => void handleCustomerResetSubmit(e)}
                      noValidate
                      className="space-y-3.5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <KeyRound
                            className="h-4 w-4 text-indigo-700 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-sm font-bold text-slate-950">
                            Set New Password
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomerResetStep('none');
                            setLocalError(null);
                          }}
                          className="text-xs font-semibold text-slate-600 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>

                      {custResetMaskedEmail && (
                        <p className="text-xs text-slate-600">
                          Verified account:{' '}
                          <strong className="text-slate-900">{custResetMaskedEmail}</strong>
                        </p>
                      )}

                      <div>
                        <label
                          htmlFor="gw-cust-new-pass"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          New Password (min 6 chars) <span className="text-red-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <input
                            id="gw-cust-new-pass"
                            type={showCustNewPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={custNewPassword}
                            onChange={(e) => setCustNewPassword(e.target.value)}
                            placeholder="Enter new password"
                            className="block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCustNewPassword((prev) => !prev)}
                            aria-label={
                              showCustNewPassword ? 'Hide password' : 'Show password'
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                          >
                            {showCustNewPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        {custNewPassword && (
                          <div className="mt-2 space-y-1">
                            <div className="grid grid-cols-3 gap-1.5">
                              {[1, 2, 3].map((step) => (
                                <span
                                  key={step}
                                  className={`h-1 rounded-full transition-colors ${
                                    custResetStrength.level >= step
                                      ? custResetStrength.barClass
                                      : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                            <p className="text-[11px] font-medium text-slate-600">
                              {custResetStrength.label}
                            </p>
                          </div>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="gw-cust-confirm-pass"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Confirm New Password <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-cust-confirm-pass"
                          type={showCustNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={custConfirmPassword}
                          onChange={(e) => setCustConfirmPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={signingIn}
                        className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn ? 'Updating Password...' : 'Update Password & Login'}
                        </span>
                      </button>
                    </form>
                  ) : (
                    <>
                      <div
                        role="group"
                        aria-label="Login method"
                        className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setLoginMethod('password');
                            setLocalError(null);
                            clearAuthError();
                          }}
                          className={`min-h-[36px] rounded-md px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                            loginMethod === 'password'
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Mobile / Email &amp; Password
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLoginMethod('otp');
                            setLocalError(null);
                            clearAuthError();
                          }}
                          className={`min-h-[36px] rounded-md px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                            loginMethod === 'otp'
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Mobile SMS OTP
                        </button>
                      </div>

                      {loginMethod === 'password' ? (
                        <form
                          onSubmit={(e) => void handleCustomerLoginSubmit(e)}
                          noValidate
                          className="space-y-3.5"
                        >
                          <div>
                            <label
                              htmlFor="gw-login-identifier"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Mobile Number or Email ID{' '}
                              <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="gw-login-identifier"
                              type="text"
                              autoComplete="username"
                              value={loginIdentifier}
                              onChange={(e) => setLoginIdentifier(e.target.value)}
                              placeholder="9876543210 or name@example.com"
                              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                            />
                          </div>

                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor="gw-login-password"
                                className="block text-xs font-semibold text-slate-700"
                              >
                                Password <span className="text-red-600">*</span>
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setLocalError(null);
                                  clearAuthError();
                                  setPasswordResetSuccessNote(null);
                                  if (loginIdentifier.includes('@')) {
                                    setForgotCustEmail(loginIdentifier.trim());
                                  } else {
                                    const clean = normalizeIndianPhone(loginIdentifier);
                                    if (/^[6-9]\d{9}$/.test(clean)) {
                                      setForgotCustPhone(clean);
                                    }
                                  }
                                  setCustomerResetStep('verify');
                                }}
                                className="text-xs font-semibold text-blue-700 hover:underline"
                              >
                                Forgot Password?
                              </button>
                            </div>
                            <div className="relative mt-1">
                              <input
                                id="gw-login-password"
                                type={showLoginPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                                value={loginPassword}
                                onChange={(e) => setLoginPassword(e.target.value)}
                                placeholder="Enter your password"
                                className="block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                              />
                              <button
                                type="button"
                                onClick={() => setShowLoginPassword((prev) => !prev)}
                                aria-label={
                                  showLoginPassword ? 'Hide password' : 'Show password'
                                }
                                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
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
                            className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                          >
                            <span>
                              {signingIn ? 'Verifying Login...' : 'Login to Services'}
                            </span>
                            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                          </button>

                          <p className="text-center text-xs text-slate-600">
                            New customer?{' '}
                            <button
                              type="button"
                              onClick={() => switchPortal('signup')}
                              className="font-semibold text-teal-700 hover:underline"
                            >
                              Create a new account
                            </button>
                          </p>
                        </form>
                      ) : !otpPhonePending ? (
                        <form
                          onSubmit={(e) => void handleSendOtp(e)}
                          noValidate
                          className="space-y-3.5"
                        >
                          <div>
                            <label
                              htmlFor="gw-otp-phone"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              10-Digit Mobile Number <span className="text-red-600">*</span>
                            </label>
                            <div className="mt-1 flex">
                              <span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-700">
                                +91
                              </span>
                              <input
                                id="gw-otp-phone"
                                type="tel"
                                inputMode="tel"
                                value={phoneInput}
                                onChange={(e) => setPhoneInput(e.target.value)}
                                placeholder="9876543210"
                                className="block min-h-[44px] w-full rounded-r-lg border border-slate-300 bg-white px-3.5 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                              />
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={sendingOtp}
                            className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                          >
                            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {sendingOtp ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                            </span>
                          </button>
                        </form>
                      ) : (
                        <form
                          onSubmit={(e) => void handleVerifyOtp(e)}
                          noValidate
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-950">
                            <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                              <Smartphone
                                className="h-3.5 w-3.5 text-blue-700"
                                aria-hidden="true"
                              />
                              OTP sent to +91 {otpPhonePending}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setOtpInput('');
                                setLocalError(null);
                                resetCustomerOtpFlow();
                              }}
                              className="text-[11px] font-semibold text-blue-700 hover:underline"
                            >
                              Change
                            </button>
                          </div>

                          <div>
                            <label
                              htmlFor="gw-otp-code"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Enter 6-Digit OTP <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="gw-otp-code"
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={otpInput}
                              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                              placeholder="6-digit OTP"
                              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-center font-mono text-base font-bold tracking-[0.35em] tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={verifyingOtp}
                            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 whitespace-nowrap"
                          >
                            <span>
                              {verifyingOtp ? 'Verifying...' : 'Verify OTP & Enter'}
                            </span>
                          </button>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={resendCooldown > 0 || sendingOtp}
                              onClick={() => void handleResendOtp()}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline disabled:text-slate-400"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>
                                {resendCooldown > 0
                                  ? `Resend in ${resendCooldown}s`
                                  : 'Resend OTP'}
                              </span>
                            </button>
                          </div>
                        </form>
                      )}

                      <div ref={recaptchaContainerRef} className="hidden" aria-hidden="true" />

                      <div className="relative flex items-center py-0.5">
                        <div className="flex-grow border-t border-slate-200" />
                        <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400">
                          or continue with Google
                        </span>
                        <div className="flex-grow border-t border-slate-200" />
                      </div>

                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void signInWithGoogle('login')}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                      >
                        <UserCheck
                          className="h-4 w-4 shrink-0 text-blue-700"
                          aria-hidden="true"
                        />
                        <span>
                          {signingIn ? 'Opening Google...' : 'Continue with Google Account'}
                        </span>
                      </button>
                    </>
                  )}
                </motion.div>
              )}

              {/* TAB 2: SIGN UP (First Name, Last Name, Mobile No, Email ID, Password — NO Village) */}
              {activePortal === 'signup' && (
                <motion.div
                  key="panel-signup"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-5 space-y-4"
                >
                  <form
                    onSubmit={(e) => void handleCustomerSignUpSubmit(e)}
                    noValidate
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="gw-signup-first"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          First Name <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-signup-first"
                          type="text"
                          autoComplete="given-name"
                          value={signupFirstName}
                          onChange={(e) => setSignupFirstName(e.target.value)}
                          placeholder="e.g., Senthil"
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="gw-signup-last"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Last Name <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-signup-last"
                          type="text"
                          autoComplete="family-name"
                          value={signupLastName}
                          onChange={(e) => setSignupLastName(e.target.value)}
                          placeholder="e.g., Kumar"
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="gw-signup-phone"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Mobile Number <span className="text-red-600">*</span>
                        </label>
                        <div className="mt-1 flex">
                          <span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold tabular-nums text-slate-700">
                            +91
                          </span>
                          <input
                            id="gw-signup-phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            value={signupPhone}
                            onChange={(e) => setSignupPhone(e.target.value)}
                            placeholder="9876543210"
                            className="block min-h-[44px] w-full rounded-r-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="gw-signup-email"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Email ID <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-signup-email"
                          type="email"
                          autoComplete="email"
                          value={signupEmail}
                          onChange={(e) => setSignupEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="gw-signup-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Create Password (min 6 chars) <span className="text-red-600">*</span>
                      </label>
                      <div className="relative mt-1">
                        <input
                          id="gw-signup-password"
                          type={showSignupPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          placeholder="Choose a password"
                          className="block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword((prev) => !prev)}
                          aria-label={
                            showSignupPassword ? 'Hide password' : 'Show password'
                          }
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                        >
                          {showSignupPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      {signupPassword && (
                        <div className="mt-2 space-y-1">
                          <div className="grid grid-cols-3 gap-1.5">
                            {[1, 2, 3].map((step) => (
                              <span
                                key={step}
                                className={`h-1 rounded-full transition-colors ${
                                  signupStrength.level >= step
                                    ? signupStrength.barClass
                                    : 'bg-slate-200'
                                }`}
                              />
                            ))}
                          </div>
                          <p className="text-[11px] font-medium text-slate-600">
                            {signupStrength.label}
                          </p>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn}
                      className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                    >
                      <span>
                        {signingIn ? 'Creating Account...' : 'Create Account'}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>

                    <p className="text-center text-xs text-slate-600">
                      Already registered?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setLoginIdentifier(
                            (prev) => prev || signupPhone || signupEmail
                          );
                          switchPortal('login');
                        }}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        Login here
                      </button>
                    </p>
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
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                  >
                    <UserCheck
                      className="h-4 w-4 shrink-0 text-teal-700"
                      aria-hidden="true"
                    />
                    <span>
                      {signingIn ? 'Opening Google...' : 'Sign Up with Google Account'}
                    </span>
                  </button>
                </motion.div>
              )}

              {/* TAB 3: STAFF PORTAL */}
              {activePortal === 'staff' && (
                <motion.div
                  key="panel-staff"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-5 space-y-4"
                >
                  <div className="rounded-xl border border-cyan-200 bg-gradient-to-r from-emerald-50 to-cyan-50 p-3.5 text-xs text-emerald-950">
                    <p className="font-bold">Admin-Issued Staff Login Only</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-900">
                      Sign in with the Staff ID &amp; Password sent to your mobile by
                      Admin to mark attendance, download salary pay slips, and operate the
                      counter.
                    </p>
                  </div>

                  {shopServerAvailable === false ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                      <p className="font-bold">Staff login server is unavailable here</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-amber-900">
                        Deploy with full-stack Node hosting (<code>npm start</code>) so
                        staff accounts can be verified on the server.
                      </p>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void handleStaffLoginSubmit(e)}
                      noValidate
                      className="space-y-3.5"
                    >
                      {staffConfigured === false && (
                        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-[11px] leading-relaxed text-blue-950">
                          Staff access is locked until Admin creates a Staff ID &amp;
                          Password.{' '}
                          <button
                            type="button"
                            onClick={() => switchPortal('shop')}
                            className="font-bold underline"
                          >
                            Open Admin Portal
                          </button>{' '}
                          to issue Staff credentials first.
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="gw-staff-username"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Staff ID / Username <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-staff-username"
                          type="text"
                          autoComplete="username"
                          value={staffUsername}
                          onChange={(e) => setStaffUsername(e.target.value)}
                          placeholder="Enter admin-issued staff ID"
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="gw-staff-password"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Staff Password <span className="text-red-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <input
                            id="gw-staff-password"
                            type={showStaffPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={staffPassword}
                            onChange={(e) => setStaffPassword(e.target.value)}
                            placeholder="Enter staff password"
                            className="block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100"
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
                        className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                      >
                        <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn
                            ? 'Verifying Staff Login...'
                            : 'Sign In to Staff Portal'}
                        </span>
                      </button>
                    </form>
                  )}
                </motion.div>
              )}

              {/* TAB 4: ADMIN PORTAL (Admin Login + Forgot / Change Password) */}
              {activePortal === 'shop' && (
                <motion.div
                  key="panel-admin"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-5 space-y-4"
                >
                  <div className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-rose-50/70 p-3.5 text-xs text-slate-800">
                    <div className="flex items-center gap-2">
                      <ShieldCheck
                        className="h-4 w-4 text-rose-700"
                        aria-hidden="true"
                      />
                      <p className="font-bold text-slate-950">Shop Owner Admin Portal</p>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                      Issue Staff IDs (auto-messaged to staff mobile), manage attendance
                      &amp; salary payroll, billing, and cloud sync.
                    </p>
                  </div>

                  {adminResetStep === 'verify' ? (
                    <div className="space-y-3.5 rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <KeyRound
                            className="h-4 w-4 text-rose-700 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-sm font-bold text-slate-950">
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
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-950"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Back</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1 rounded-xl border border-rose-200 bg-white p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAdminForgotMethod('email');
                            setLocalError(null);
                            clearAuthError();
                          }}
                          className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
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
                          className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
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
                              htmlFor="gw-admin-forgot-email"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Verified Shop Owner Email ID{' '}
                              <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="gw-admin-forgot-email"
                              type="email"
                              value={forgotAdminEmail}
                              onChange={(e) => setForgotAdminEmail(e.target.value)}
                              placeholder={SHOP_OWNER_EMAIL}
                              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={signingIn}
                            onClick={() => void handleAdminForgotRequest(true)}
                            className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                          >
                            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {signingIn
                                ? 'Verifying Owner Google...'
                                : 'Verify Owner Email via Google & Get Reset Link'}
                            </span>
                          </button>

                          {emailDeliveryConfigured && (
                            <button
                              type="button"
                              disabled={signingIn}
                              onClick={() => void handleAdminForgotRequest(false)}
                              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-60 whitespace-nowrap"
                            >
                              <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Send Reset Link to {SHOP_OWNER_EMAIL}</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => void handleAdminChangeWithCurrentSubmit(e)}
                          noValidate
                          className="space-y-3"
                        >
                          <div>
                            <label
                              htmlFor="gw-admin-curr-user"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Current Admin Username <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="gw-admin-curr-user"
                              type="text"
                              autoComplete="username"
                              value={adminCurrentUsername}
                              onChange={(e) => setAdminCurrentUsername(e.target.value)}
                              placeholder="Enter current admin username"
                              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="gw-admin-curr-pass"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Current Admin Password <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="gw-admin-curr-pass"
                              type={showAdminNewPassword ? 'text' : 'password'}
                              autoComplete="current-password"
                              value={adminCurrentPassword}
                              onChange={(e) => setAdminCurrentPassword(e.target.value)}
                              placeholder="Enter current admin password"
                              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="gw-admin-new-user-opt"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              New Admin Username (optional)
                            </label>
                            <input
                              id="gw-admin-new-user-opt"
                              type="text"
                              value={adminNewUsername}
                              onChange={(e) => setAdminNewUsername(e.target.value)}
                              placeholder="Leave blank to keep current username"
                              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="gw-admin-curr-new-pass"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              New Password (min 6 chars){' '}
                              <span className="text-red-600">*</span>
                            </label>
                            <div className="relative mt-1">
                              <input
                                id="gw-admin-curr-new-pass"
                                type={showAdminNewPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={adminNewPassword}
                                onChange={(e) => setAdminNewPassword(e.target.value)}
                                placeholder="Enter new admin password"
                                className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                              />
                              <button
                                type="button"
                                onClick={() => setShowAdminNewPassword((prev) => !prev)}
                                aria-label={
                                  showAdminNewPassword ? 'Hide password' : 'Show password'
                                }
                                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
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
                              htmlFor="gw-admin-curr-confirm-pass"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Confirm New Password <span className="text-red-600">*</span>
                            </label>
                            <input
                              id="gw-admin-curr-confirm-pass"
                              type={showAdminNewPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={adminConfirmPassword}
                              onChange={(e) => setAdminConfirmPassword(e.target.value)}
                              placeholder="Re-enter new admin password"
                              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={signingIn}
                            className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                          >
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {signingIn
                                ? 'Updating Password...'
                                : 'Change Admin Password'}
                            </span>
                          </button>
                        </form>
                      )}
                    </div>
                  ) : adminResetStep === 'link-sent' ? (
                    <div className="space-y-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2
                            className="h-4 w-4 text-emerald-700 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-sm font-bold text-slate-950">
                            Owner Verified · Admin Reset Link Ready
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAdminResetStep('none')}
                          className="text-xs font-semibold text-slate-600 hover:underline"
                        >
                          Back
                        </button>
                      </div>

                      {adminResetDelivery === 'email' ? (
                        <p className="leading-relaxed text-slate-700">
                          Admin reset link sent to{' '}
                          <strong className="text-slate-950">{adminResetMaskedEmail}</strong>
                          . Open the link in your inbox to set a New Admin Password.
                        </p>
                      ) : (
                        <>
                          <p className="leading-relaxed text-slate-700">
                            Verified owner{' '}
                            <strong className="text-slate-950">
                              {adminResetMaskedEmail || SHOP_OWNER_EMAIL}
                            </strong>
                            . Open your reset link below to set a New Admin Password:
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalError(null);
                              clearAuthError();
                              setAdminResetStep('reset-form');
                            }}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:from-amber-700 hover:to-rose-700 whitespace-nowrap"
                          >
                            <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Open Admin Reset Password Link</span>
                            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  ) : adminResetStep === 'reset-form' ? (
                    <form
                      onSubmit={(e) => void handleAdminResetPasswordSubmit(e)}
                      noValidate
                      className="space-y-3.5 rounded-2xl border border-amber-200 bg-amber-50/40 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <KeyRound
                            className="h-4 w-4 text-rose-700 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-sm font-bold text-slate-950">
                            Reset Admin ID &amp; Password
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminResetStep('none');
                            setLocalError(null);
                          }}
                          className="text-xs font-semibold text-slate-600 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>

                      <div>
                        <label
                          htmlFor="gw-admin-reset-user"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Admin Username (optional — leave blank to keep current)
                        </label>
                        <input
                          id="gw-admin-reset-user"
                          type="text"
                          value={adminNewUsername}
                          onChange={(e) => setAdminNewUsername(e.target.value)}
                          placeholder="Enter admin username (optional)"
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="gw-admin-new-pass"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          New Admin Password (min 6 chars){' '}
                          <span className="text-red-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <input
                            id="gw-admin-new-pass"
                            type={showAdminNewPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={adminNewPassword}
                            onChange={(e) => setAdminNewPassword(e.target.value)}
                            placeholder="Enter new admin password"
                            className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminNewPassword((prev) => !prev)}
                            aria-label={
                              showAdminNewPassword ? 'Hide password' : 'Show password'
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                          >
                            {showAdminNewPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        {adminNewPassword && (
                          <div className="mt-2 space-y-1">
                            <div className="grid grid-cols-3 gap-1.5">
                              {[1, 2, 3].map((step) => (
                                <span
                                  key={step}
                                  className={`h-1 rounded-full transition-colors ${
                                    adminResetStrength.level >= step
                                      ? adminResetStrength.barClass
                                      : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                            <p className="text-[11px] font-medium text-slate-600">
                              {adminResetStrength.label}
                            </p>
                          </div>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="gw-admin-confirm-new-pass"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Confirm New Admin Password{' '}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-admin-confirm-new-pass"
                          type={showAdminNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={adminConfirmPassword}
                          onChange={(e) => setAdminConfirmPassword(e.target.value)}
                          placeholder="Re-enter new admin password"
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={signingIn}
                        className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn
                            ? 'Updating Admin Password...'
                            : 'Save New Admin Password'}
                        </span>
                      </button>
                    </form>
                  ) : shopAuthStatusLoading && shopAuthSetupRequired === null ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600">
                      Checking admin portal status...
                    </div>
                  ) : shopServerAvailable === false ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                      <p className="font-bold">Admin password server is offline on this host</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-amber-900">
                        Deploy with Cloud Run full-stack (<code>npm start</code>) for
                        password login, or authorize{' '}
                        <code className="rounded bg-white px-1 py-0.5 font-mono">
                          {currentHost || 'this domain'}
                        </code>{' '}
                        in Firebase and sign in with Google below.
                      </p>
                    </div>
                  ) : shopAuthSetupRequired ? (
                    <form
                      onSubmit={(e) => void handleAdminSetupSubmit(e)}
                      noValidate
                      className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4"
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
                          htmlFor="gw-admin-setup-user"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Admin Username <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-admin-setup-user"
                          type="text"
                          autoComplete="username"
                          value={adminUsername}
                          onChange={(e) => setAdminUsername(e.target.value)}
                          placeholder="Enter admin username"
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="gw-admin-setup-pass"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Admin Password <span className="text-red-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <input
                            id="gw-admin-setup-pass"
                            type={showAdminPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={adminPassword}
                            onChange={(e) => setAdminPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminPassword((prev) => !prev)}
                            aria-label={
                              showAdminPassword ? 'Hide password' : 'Show password'
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                          >
                            {showAdminPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="gw-admin-setup-confirm"
                          className="block text-[11px] font-semibold text-slate-700"
                        >
                          Confirm Password <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-admin-setup-confirm"
                          type={showAdminPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={adminPasswordConfirm}
                          onChange={(e) => setAdminPasswordConfirm(e.target.value)}
                          placeholder="Re-enter admin password"
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={signingIn}
                        className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                      >
                        <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn ? 'Saving Admin Login...' : 'Save Admin Login & Enter'}
                        </span>
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={(e) => void handleAdminLoginSubmit(e)}
                      noValidate
                      className="space-y-3.5"
                    >
                      <div>
                        <label
                          htmlFor="gw-admin-user"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Admin Username <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="gw-admin-user"
                          type="text"
                          autoComplete="username"
                          value={adminUsername}
                          onChange={(e) => setAdminUsername(e.target.value)}
                          placeholder="Enter admin username"
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="gw-admin-pass"
                            className="block text-xs font-semibold text-slate-700"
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
                            className="text-xs font-semibold text-rose-700 hover:underline"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <div className="relative mt-1">
                          <input
                            id="gw-admin-pass"
                            type={showAdminPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={adminPassword}
                            onChange={(e) => setAdminPassword(e.target.value)}
                            placeholder="Enter admin password"
                            className="block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminPassword((prev) => !prev)}
                            aria-label={
                              showAdminPassword ? 'Hide password' : 'Show password'
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                          >
                            {showAdminPassword ? (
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
                        className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-60 whitespace-nowrap ${meta.primaryBtnGradient}`}
                      >
                        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {signingIn ? 'Verifying Admin...' : 'Sign In to Admin Portal'}
                        </span>
                      </button>
                    </form>
                  )}

                  {adminResetStep === 'none' && (
                    <>
                      <div className="relative flex items-center py-0.5">
                        <div className="flex-grow border-t border-slate-200" />
                        <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400">
                          or Google Owner Sync
                        </span>
                        <div className="flex-grow border-t border-slate-200" />
                      </div>

                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={signingIn}
                          onClick={() => void signInWithGoogle('shop')}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                        >
                          <UserCheck
                            className="h-4 w-4 shrink-0 text-rose-700"
                            aria-hidden="true"
                          />
                          <span>
                            {signingIn
                              ? 'Verifying Google Owner...'
                              : `Google Sign-In (${SHOP_OWNER_EMAIL})`}
                          </span>
                        </button>

                        {isTopLevelWindow && (
                          <p className="text-center text-[11px] text-slate-500">
                            Popup blocked?{' '}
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
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
  );
}

export function LoginGatewayPage() {
  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F5F7FF] px-4 py-8 text-slate-900 sm:px-6 lg:px-8"
      style={{
        backgroundImage: [
          'radial-gradient(ellipse 60% 48% at 14% 12%, rgba(37, 99, 235, 0.24), transparent 62%)',
          'radial-gradient(ellipse 52% 45% at 88% 16%, rgba(13, 148, 136, 0.22), transparent 60%)',
          'radial-gradient(ellipse 55% 48% at 84% 88%, rgba(245, 158, 11, 0.24), transparent 60%)',
          'radial-gradient(ellipse 50% 44% at 12% 88%, rgba(225, 29, 72, 0.18), transparent 60%)',
          'radial-gradient(rgba(30, 41, 59, 0.085) 1px, transparent 1px)',
        ].join(', '),
        backgroundSize: '100% 100%, 100% 100%, 100% 100%, 100% 100%, 24px 24px',
      }}
    >
      <div className="relative z-10 mb-6 flex flex-col items-center text-center">
        <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-rose-600 font-display text-lg font-bold tracking-tight text-white shadow-lg ring-4 ring-white/80">
          AM
        </div>
        <h1 className="font-display mt-3.5 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl [text-wrap:balance]">
          <span className="bg-gradient-to-r from-blue-800 via-indigo-700 to-rose-700 bg-clip-text text-transparent">
            {BUSINESS_INFO.name}
          </span>
        </h1>
        <p className="mt-1 text-xs font-medium tracking-wide text-slate-600">
          <span>Punalvasal, Thanjavur</span>
          <span aria-hidden="true" className="mx-2 text-slate-400">
            ·
          </span>
          <span>e-Sevai &amp; Print Studio</span>
        </p>
      </div>

      <main className="w-full max-w-[540px]">
        <PortalLoginCard />
      </main>

      <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        {BUSINESS_INFO.phones.map((phone) => (
          <a
            key={phone.raw}
            href={phone.telHref}
            className="inline-flex items-center gap-1.5 font-medium tabular-nums transition-colors hover:text-slate-950"
          >
            <Phone className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            <span>{phone.display}</span>
          </a>
        ))}
        <span aria-hidden="true" className="hidden text-slate-400 sm:inline">
          ·
        </span>
        <span>{BUSINESS_INFO.shortLocation}</span>
      </div>
    </div>
  );
}
