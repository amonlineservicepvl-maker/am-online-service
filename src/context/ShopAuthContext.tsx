import {
  getRedirectResult,
  onAuthStateChanged,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  auth,
  googleProvider,
  isShopOwnerUser,
  SHOP_OWNER_EMAIL,
} from '../firebase';
import {
  subscribeToOwnCustomerProfile,
  type CustomerProfile,
} from '../utils/customerAccounts';

export type LoginTab = 'login' | 'signup' | 'staff' | 'shop';
export type ShopRole = 'admin' | 'staff';

export interface MobileCustomerSession {
  id: string;
  firstName?: string;
  lastName?: string;
  name: string;
  phone: string;
  email?: string;
  village: string;
  createdAt: string;
}

export interface LoginWelcomeState {
  visible: boolean;
  name: string;
  roleLabel: string;
}

export interface PendingResetLink {
  token: string;
  type: 'customer' | 'admin';
}

const MOBILE_SESSION_KEY = 'am_mobile_customer_session_v1';
const GOOGLE_REDIRECT_INTENT_KEY = 'am_google_redirect_intent_v1';

function loadSavedMobileSession(): MobileCustomerSession | null {
  try {
    const raw = localStorage.getItem(MOBILE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MobileCustomerSession>;
    if (
      typeof parsed.phone === 'string' &&
      /^[6-9]\d{9}$/.test(parsed.phone) &&
      typeof parsed.name === 'string' &&
      parsed.name.trim().length >= 2
    ) {
      return {
        id: typeof parsed.id === 'string' ? parsed.id : `mob-${parsed.phone}`,
        name: parsed.name.trim(),
        phone: parsed.phone,
        village: typeof parsed.village === 'string' ? parsed.village : '',
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : 'Today',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function isPhoneSetupRequiredCode(code: string): boolean {
  return (
    code.includes('operation-not-allowed') ||
    code.includes('configuration-not-found') ||
    code.includes('billing-not-enabled') ||
    code.includes('quota-exceeded') ||
    code.includes('unauthorized-domain')
  );
}

function mapPhoneAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: string }).message)
      : '';

  if (code.includes('operation-not-allowed') && message.toLowerCase().includes('region')) {
    return 'Phone Auth is enabled, but SMS for India (+91) is not allowed yet in Firebase Console -> Authentication -> Settings -> SMS region policy. Use Quick Mobile Login below right now.';
  }
  if (code.includes('operation-not-allowed') || code.includes('configuration-not-found')) {
    return "Phone OTP is not enabled yet in Firebase Console for this project. Use Quick Mobile Login below right now, or enable Phone under Authentication -> Sign-in method in Firebase Console.";
  }
  if (code.includes('billing-not-enabled') || code.includes('quota-exceeded')) {
    return 'Live SMS OTP billing/quota is not active on this Firebase project. Use Quick Mobile Login below right now, or add Test Phone Numbers in Firebase Console.';
  }
  if (code.includes('unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' && window.location.hostname
        ? window.location.hostname
        : 'this domain';
    return `Domain "${host}" is not listed under Firebase Console -> Authentication -> Settings -> Authorized domains. You can use Quick Mobile Login below right now.`;
  }
  if (code.includes('invalid-phone-number')) {
    return 'Please enter a valid 10-digit Indian mobile number.';
  }
  if (code.includes('too-many-requests')) {
    return 'Too many OTP requests right now. Please wait a few minutes or use Quick Mobile Login below.';
  }
  if (code.includes('invalid-verification-code')) {
    return 'Incorrect 6-digit OTP. Please check your SMS and try again.';
  }
  if (code.includes('code-expired') || code.includes('session-expired')) {
    return 'That OTP has expired. Please tap Resend OTP to get a new code.';
  }
  if (code.includes('captcha-check-failed')) {
    return 'Security check could not verify. Please refresh or use Quick Mobile Login below.';
  }
  return 'Could not send or verify OTP right now. Please try again or use Quick Mobile Login below.';
}

function mapGoogleAuthError(error: unknown): {
  message: string;
  needsNewTab: boolean;
  unauthorizedHost: string | null;
} {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  const currentHost =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : null;

  if (code.includes('popup-blocked')) {
    return {
      message:
        'Google Sign-In popup was blocked by your browser or embedded preview. Allow popups or tap "Open in New Tab" below and sign in.',
      needsNewTab: true,
      unauthorizedHost: null,
    };
  }
  if (code.includes('cancelled-popup-request')) {
    return {
      message:
        'A Google Sign-In window is already open or was cancelled. Please close extra popups and try once more.',
      needsNewTab: false,
      unauthorizedHost: null,
    };
  }
  if (code.includes('unauthorized-domain')) {
    return {
      message: `Domain "${currentHost ?? 'this domain'}" is not listed under Firebase Console -> Authentication -> Settings -> Authorized domains.`,
      needsNewTab: false,
      unauthorizedHost: currentHost,
    };
  }
  if (code.includes('operation-not-allowed')) {
    return {
      message:
        'Google Sign-In is disabled in Firebase Console -> Authentication -> Sign-in method. Please enable Google and click Save.',
      needsNewTab: false,
      unauthorizedHost: null,
    };
  }
  if (code.includes('network-request-failed')) {
    return {
      message:
        'Network error during Google Sign-In. Please check your internet connection and try again.',
      needsNewTab: false,
      unauthorizedHost: null,
    };
  }
  return {
    message: code
      ? `Google sign-in could not be completed (${code}). Try opening in a new tab if popups are restricted.`
      : 'Google sign-in could not be completed. Try opening in a new tab if popups are restricted.',
    needsNewTab: true,
    unauthorizedHost: null,
  };
}

export type ShopAuthMode = 'env' | 'claimed' | 'setup';

interface ShopAuthContextValue {
  user: User | null;
  authReady: boolean;
  isAuthenticated: boolean;
  isShopOwner: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  shopRole: ShopRole | null;
  isFirebaseShopOwner: boolean;
  isPasswordShopOwner: boolean;
  shopBearerToken: string | null;
  shopAdminUsername: string | null;
  shopStaffFullName: string | null;
  shopAuthSetupRequired: boolean | null;
  staffConfigured: boolean | null;
  shopAuthStatusLoading: boolean;
  shopServerAvailable: boolean | null;
  shopAuthMode: ShopAuthMode | null;
  emailDeliveryConfigured: boolean;
  loginWelcome: LoginWelcomeState | null;
  dismissLoginWelcome: () => void;
  pendingResetLink: PendingResetLink | null;
  clearPendingResetLink: () => void;
  isCustomer: boolean;
  isPhoneOtpCustomer: boolean;
  isMobileCustomer: boolean;
  mobileCustomer: MobileCustomerSession | null;
  customerProfile: CustomerProfile | null;
  profileLoading: boolean;
  signingIn: boolean;
  sendingOtp: boolean;
  verifyingOtp: boolean;
  otpPhonePending: string | null;
  phoneOtpNeedsSetup: boolean;
  googleSignInNeedsNewTab: boolean;
  unauthorizedDomainHost: string | null;
  authError: string | null;
  loginModalOpen: boolean;
  loginModalTab: LoginTab;
  openLoginModal: (tab?: LoginTab) => void;
  closeLoginModal: () => void;
  setLoginModalTab: (tab: LoginTab) => void;
  clearAuthError: () => void;
  refreshShopAuthStatus: () => Promise<void>;
  setupShopAdminCredentials: (username: string, password: string) => Promise<boolean>;
  signInWithShopCredentials: (username: string, password: string) => Promise<boolean>;
  signInWithStaffCredentials: (username: string, password: string) => Promise<boolean>;
  signInWithGoogle: (intent: LoginTab) => Promise<void>;
  signInWithGoogleRedirect: (intent: LoginTab) => Promise<void>;
  sendCustomerPhoneOtp: (
    phone10Digits: string,
    verifier: RecaptchaVerifier
  ) => Promise<boolean>;
  verifyCustomerPhoneOtp: (otpCode: string) => Promise<boolean>;
  resetCustomerOtpFlow: () => void;
  signInWithMobileCustomer: (input: {
    name: string;
    phone: string;
    village?: string;
  }) => MobileCustomerSession;
  signUpCustomerAccount: (input: {
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<{
    ok: boolean;
    alreadyExists?: boolean;
    customer?: {
      id: string;
      firstName?: string;
      lastName?: string;
      name: string;
      phone: string;
      email?: string;
      createdAt?: string;
    };
  }>;
  loginCustomerAccount: (input: {
    identifier: string;
    password: string;
  }) => Promise<boolean>;
  requestCustomerPasswordReset: (input: {
    email: string;
    phone: string;
  }) => Promise<{
    ok: boolean;
    delivery?: 'email' | 'preview';
    maskedEmail?: string;
    resetToken?: string;
  }>;
  requestAdminPasswordReset: (input: {
    email: string;
    useGoogleVerification?: boolean;
  }) => Promise<{
    ok: boolean;
    delivery?: 'email' | 'verified-google';
    maskedEmail?: string;
    resetToken?: string;
    requiresGoogleVerification?: boolean;
  }>;
  verifyResetToken: (
    token: string,
    type: 'customer' | 'admin'
  ) => Promise<{
    valid: boolean;
    maskedEmail?: string;
    accountType?: 'customer' | 'admin';
    error?: string;
  }>;
  completeCustomerPasswordReset: (input: {
    token: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<{ ok: boolean; phone?: string; email?: string }>;
  completeAdminPasswordReset: (input: {
    token: string;
    newUsername?: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<{ ok: boolean; username?: string }>;
  changeAdminPassword: (input: {
    currentUsername?: string;
    currentPassword: string;
    newUsername?: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<{ ok: boolean; username?: string }>;
  signOutAccount: () => Promise<void>;
}

const ShopAuthContext = createContext<ShopAuthContextValue | null>(null);

export function ShopAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [mobileCustomer, setMobileCustomer] = useState<MobileCustomerSession | null>(
    () => loadSavedMobileSession()
  );
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [otpPhonePending, setOtpPhonePending] = useState<string | null>(null);
  const [phoneOtpNeedsSetup, setPhoneOtpNeedsSetup] = useState(false);
  const [googleSignInNeedsNewTab, setGoogleSignInNeedsNewTab] = useState(false);
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);
  const [shopBearerToken, setShopBearerToken] = useState<string | null>(null);
  const [shopAdminUsername, setShopAdminUsername] = useState<string | null>(null);
  const [shopStaffFullName, setShopStaffFullName] = useState<string | null>(null);
  const [serverShopRole, setServerShopRole] = useState<ShopRole | null>(null);
  const [shopAuthSetupRequired, setShopAuthSetupRequired] = useState<boolean | null>(null);
  const [staffConfigured, setStaffConfigured] = useState<boolean | null>(null);
  const [shopAuthStatusLoading, setShopAuthStatusLoading] = useState(false);
  const [shopServerAvailable, setShopServerAvailable] = useState<boolean | null>(null);
  const [shopAuthMode, setShopAuthMode] = useState<ShopAuthMode | null>(null);
  const [emailDeliveryConfigured, setEmailDeliveryConfigured] = useState<boolean>(false);
  const [loginWelcome, setLoginWelcome] = useState<LoginWelcomeState | null>(null);
  const [pendingResetLink, setPendingResetLink] = useState<PendingResetLink | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('resetToken')?.trim() ?? '';
    const type = params.get('type') === 'admin' ? 'admin' : 'customer';
    return token ? { token, type } : null;
  });
  const [authError, setAuthError] = useState<string | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginModalTab, setLoginModalTab] = useState<LoginTab>('login');

  const dismissLoginWelcome = () => setLoginWelcome(null);
  const clearPendingResetLink = () => {
    setPendingResetLink(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('resetToken') || url.searchParams.has('type')) {
        url.searchParams.delete('resetToken');
        url.searchParams.delete('type');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    }
  };

  const isFirebaseShopOwner = isShopOwnerUser(user);
  const isPasswordShopOwner = Boolean(shopBearerToken && !isFirebaseShopOwner);
  const shopRole: ShopRole | null = isFirebaseShopOwner
    ? 'admin'
    : shopBearerToken
      ? (serverShopRole ?? 'admin')
      : null;
  const isAdmin = shopRole === 'admin';
  const isStaff = shopRole === 'staff';
  const isShopOwner = isAdmin || isStaff;
  const isGoogleCustomer = Boolean(user && !isShopOwner && user.emailVerified);
  const isPhoneOtpCustomer = Boolean(user && !isShopOwner && Boolean(user.phoneNumber));
  const isVerifiedFirebaseCustomer = isGoogleCustomer || isPhoneOtpCustomer;
  const isMobileCustomer = Boolean(
    !isShopOwner && !isVerifiedFirebaseCustomer && mobileCustomer
  );
  const isCustomer = isVerifiedFirebaseCustomer || isMobileCustomer;
  const isAuthenticated = isShopOwner || isCustomer;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCustomerProfile(null);
        setProfileLoading(false);
        setAuthError(null);
      } else if (!nextUser.emailVerified && !nextUser.phoneNumber) {
        setAuthError('Please sign in with a verified mobile OTP or Google account.');
      } else {
        setMobileCustomer(null);
        setOtpConfirmation(null);
        setOtpPhonePending(null);
        try {
          localStorage.removeItem(MOBILE_SESSION_KEY);
        } catch {
          // Ignore storage error
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((result) => {
        if (!active || !result?.user) return;
        let intent: LoginTab = 'login';
        try {
          const saved = sessionStorage.getItem(GOOGLE_REDIRECT_INTENT_KEY);
          sessionStorage.removeItem(GOOGLE_REDIRECT_INTENT_KEY);
          if (saved === 'shop') intent = 'shop';
        } catch {
          // Ignore storage error
        }

        const signedInUser = result.user;
        if (intent === 'shop' && !isShopOwnerUser(signedInUser)) {
          setLoginModalTab('shop');
          setLoginModalOpen(true);
          setAuthError(
            `Signed in as ${signedInUser.email ?? 'customer'} (Customer Mode). Only ${SHOP_OWNER_EMAIL} can unlock the Shop Billing Counter.`
          );
          return;
        }

        setLoginModalOpen(false);
        setLoginWelcome({
          visible: true,
          name: signedInUser.displayName || signedInUser.email || 'Member',
          roleLabel: isShopOwnerUser(signedInUser) ? 'Admin Portal' : 'Customer Portal',
        });
        setTimeout(() => {
          const targetId = isShopOwnerUser(signedInUser) ? 'billing' : 'customer-portal';
          document.getElementById(targetId)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }, 150);
      })
      .catch((error) => {
        if (!active) return;
        try {
          sessionStorage.removeItem(GOOGLE_REDIRECT_INTENT_KEY);
        } catch {
          // Ignore storage error
        }
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: string }).code)
            : '';
        if (code && !code.includes('popup-closed-by-user')) {
          const mapped = mapGoogleAuthError(error);
          setAuthError(mapped.message);
          setGoogleSignInNeedsNewTab(mapped.needsNewTab);
          setUnauthorizedDomainHost(mapped.unauthorizedHost);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user || !isVerifiedFirebaseCustomer) {
      setCustomerProfile(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    const unsubProfile = subscribeToOwnCustomerProfile(user.uid, (profile) => {
      setCustomerProfile(profile);
      setProfileLoading(false);
    });
    return () => unsubProfile();
  }, [user, isVerifiedFirebaseCustomer]);

  const openLoginModal = (tab: LoginTab = 'login') => {
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    setLoginModalTab(tab);
    setLoginModalOpen(true);
  };

  const closeLoginModal = () => {
    setLoginModalOpen(false);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
  };

  const resetCustomerOtpFlow = () => {
    setOtpConfirmation(null);
    setOtpPhonePending(null);
    setAuthError(null);
  };

  const sendCustomerPhoneOtp = async (
    phone10Digits: string,
    verifier: RecaptchaVerifier
  ): Promise<boolean> => {
    const cleanPhone = phone10Digits.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setAuthError('Please enter a valid 10-digit Indian mobile number.');
      return false;
    }

    setSendingOtp(true);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    try {
      await verifier.render();
      const confirmation = await signInWithPhoneNumber(
        auth,
        `+91${cleanPhone}`,
        verifier
      );
      setOtpConfirmation(confirmation);
      setOtpPhonePending(cleanPhone);
      return true;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      if (isPhoneSetupRequiredCode(code)) {
        setPhoneOtpNeedsSetup(true);
      }
      if (code.includes('unauthorized-domain') && typeof window !== 'undefined') {
        setUnauthorizedDomainHost(window.location.hostname || null);
      }
      setAuthError(mapPhoneAuthError(error));
      return false;
    } finally {
      setSendingOtp(false);
    }
  };

  const verifyCustomerPhoneOtp = async (otpCode: string): Promise<boolean> => {
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setAuthError('Please enter the 6-digit OTP sent to your mobile.');
      return false;
    }
    if (!otpConfirmation) {
      setAuthError('OTP session expired. Please request a new OTP.');
      return false;
    }

    setVerifyingOtp(true);
    setAuthError(null);
    try {
      const credential = await otpConfirmation.confirm(cleanOtp);
      setOtpConfirmation(null);
      setOtpPhonePending(null);
      setLoginModalOpen(false);
      setLoginWelcome({
        visible: true,
        name: credential.user.phoneNumber || 'Customer',
        roleLabel: 'Customer Portal',
      });
      setTimeout(() => {
        document.getElementById('customer-portal')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 150);
      return true;
    } catch (error) {
      setAuthError(mapPhoneAuthError(error));
      return false;
    } finally {
      setVerifyingOtp(false);
    }
  };

  const signInWithMobileCustomer = (input: {
    name: string;
    phone: string;
    village?: string;
  }): MobileCustomerSession => {
    const cleanPhone = input.phone.replace(/\D/g, '').slice(-10);
    const session: MobileCustomerSession = {
      id: `mob-${cleanPhone}`,
      name: input.name.trim(),
      phone: cleanPhone,
      village: (input.village ?? '').trim(),
      createdAt: new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date()),
    };
    setMobileCustomer(session);
    setAuthError(null);
    setLoginModalOpen(false);
    try {
      localStorage.setItem(MOBILE_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage error
    }
    setTimeout(() => {
      document.getElementById('customer-portal')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 150);
    return session;
  };

  const applyCustomerAccountSession = (customer: {
    id: string;
    firstName?: string;
    lastName?: string;
    name: string;
    phone: string;
    email?: string;
    village?: string;
    createdAt?: string;
  }) => {
    const session: MobileCustomerSession = {
      id: customer.id || `cust-${customer.phone}`,
      firstName: customer.firstName,
      lastName: customer.lastName,
      name: customer.name.trim(),
      phone: customer.phone,
      email: customer.email,
      village: (customer.village ?? '').trim(),
      createdAt: customer.createdAt || 'Today',
    };
    setMobileCustomer(session);
    setAuthError(null);
    setLoginModalOpen(false);
    setLoginWelcome({
      visible: true,
      name: session.name,
      roleLabel: 'Customer Portal',
    });
    try {
      localStorage.setItem(MOBILE_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage error
    }
    setTimeout(() => {
      document.getElementById('customer-portal')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 150);
  };

  const signUpCustomerAccount = async (input: {
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    password: string;
  }): Promise<{
    ok: boolean;
    alreadyExists?: boolean;
    customer?: {
      id: string;
      firstName?: string;
      lastName?: string;
      name: string;
      phone: string;
      email?: string;
      createdAt?: string;
    };
  }> => {
    setSigningIn(true);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    try {
      const res = await fetch('/api/customer-auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          phone: input.phone,
          email: input.email.trim(),
          password: input.password,
        }),
      });
      if (!isJsonResponse(res)) {
        setShopServerAvailable(false);
        setAuthError(
          'Account signup server is offline on this host. Please sign up with Google or Mobile SMS OTP below.'
        );
        return { ok: false };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        customer?: {
          id: string;
          firstName?: string;
          lastName?: string;
          name: string;
          phone: string;
          email?: string;
          createdAt?: string;
        };
        error?: string;
        alreadyExists?: boolean;
      };
      if (!res.ok || !data.customer) {
        setAuthError(data.error || 'Could not create customer account.');
        return { ok: false, alreadyExists: Boolean(data.alreadyExists) };
      }
      // Do NOT auto-login; return created customer so UI shows ID & Password and switches to Login
      return { ok: true, customer: data.customer };
    } catch {
      setAuthError('Unable to reach the signup server. Please try again.');
      return { ok: false };
    } finally {
      setSigningIn(false);
    }
  };

  const loginCustomerAccount = async (input: {
    identifier: string;
    password: string;
  }): Promise<boolean> => {
    setSigningIn(true);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    try {
      const res = await fetch('/api/customer-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: input.identifier.trim(),
          password: input.password,
        }),
      });
      if (!isJsonResponse(res)) {
        setShopServerAvailable(false);
        setAuthError(
          'Login server is offline on this host. Please sign in with Google or Mobile SMS OTP below.'
        );
        return false;
      }
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        customer?: {
          id: string;
          firstName?: string;
          lastName?: string;
          name: string;
          phone: string;
          email?: string;
          village?: string;
          createdAt?: string;
        };
        error?: string;
      };
      if (!res.ok || !data.token || !data.customer) {
        setAuthError(data.error || 'Invalid Mobile Number / Email ID or password.');
        return false;
      }
      applyCustomerAccountSession(data.customer);
      return true;
    } catch {
      setAuthError('Unable to reach the login server. Please try again.');
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const requestCustomerPasswordReset = async (input: {
    email: string;
    phone: string;
  }): Promise<{
    ok: boolean;
    delivery?: 'email' | 'preview';
    maskedEmail?: string;
    resetToken?: string;
  }> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/customer-auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: input.email.trim(),
          phone: input.phone.trim(),
        }),
      });
      if (!isJsonResponse(res)) {
        setAuthError('Password reset server is unavailable on this host.');
        return { ok: false };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        delivery?: 'email' | 'preview';
        maskedEmail?: string;
        resetToken?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Could not verify your Email ID and Mobile Number.');
        return { ok: false };
      }
      return {
        ok: true,
        delivery: data.delivery,
        maskedEmail: data.maskedEmail,
        resetToken: data.resetToken,
      };
    } catch {
      setAuthError('Unable to reach the password reset server. Please try again.');
      return { ok: false };
    } finally {
      setSigningIn(false);
    }
  };

  const requestAdminPasswordReset = async (input: {
    email: string;
    useGoogleVerification?: boolean;
  }): Promise<{
    ok: boolean;
    delivery?: 'email' | 'verified-google';
    maskedEmail?: string;
    resetToken?: string;
    requiresGoogleVerification?: boolean;
  }> => {
    setSigningIn(true);
    setAuthError(null);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    try {
      let firebaseIdToken = '';
      if (input.useGoogleVerification) {
        if (auth.currentUser && isShopOwnerUser(auth.currentUser)) {
          firebaseIdToken = await auth.currentUser.getIdToken();
        } else {
          const credential = await signInWithPopup(auth, googleProvider);
          const signedInUser = credential.user;
          if (!isShopOwnerUser(signedInUser)) {
            setAuthError(
              `Signed in as ${signedInUser.email ?? 'other account'}. Please verify using ${SHOP_OWNER_EMAIL}.`
            );
            return { ok: false };
          }
          firebaseIdToken = await signedInUser.getIdToken();
        }
      }

      const res = await fetch('/api/shop-auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: input.email.trim(),
          ...(firebaseIdToken ? { firebaseIdToken } : {}),
        }),
      });
      if (!isJsonResponse(res)) {
        setAuthError('Admin password reset server is unavailable on this host.');
        return { ok: false };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        delivery?: 'email' | 'verified-google';
        maskedEmail?: string;
        resetToken?: string;
        requiresGoogleVerification?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Unable to verify Admin Email ID.');
        return {
          ok: false,
          requiresGoogleVerification: Boolean(data.requiresGoogleVerification),
        };
      }
      return {
        ok: true,
        delivery: data.delivery,
        maskedEmail: data.maskedEmail,
        resetToken: data.resetToken,
      };
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      if (code && !code.includes('popup-closed-by-user')) {
        const mapped = mapGoogleAuthError(error);
        setAuthError(mapped.message);
        setGoogleSignInNeedsNewTab(mapped.needsNewTab);
        setUnauthorizedDomainHost(mapped.unauthorizedHost);
      } else {
        setAuthError('Unable to process Admin password reset right now.');
      }
      return { ok: false };
    } finally {
      setSigningIn(false);
    }
  };

  const verifyResetToken = async (
    token: string,
    type: 'customer' | 'admin'
  ): Promise<{
    valid: boolean;
    maskedEmail?: string;
    accountType?: 'customer' | 'admin';
    error?: string;
  }> => {
    try {
      const res = await fetch(
        `/api/auth/verify-reset-token?token=${encodeURIComponent(token)}&type=${encodeURIComponent(type)}`,
        { cache: 'no-store' }
      );
      if (!isJsonResponse(res)) {
        return { valid: false, error: 'Verification service is offline.' };
      }
      const data = (await res.json().catch(() => ({}))) as {
        valid?: boolean;
        maskedEmail?: string;
        accountType?: 'customer' | 'admin';
        error?: string;
      };
      return {
        valid: Boolean(res.ok && data.valid),
        maskedEmail: data.maskedEmail,
        accountType: data.accountType,
        error: data.error,
      };
    } catch {
      return { valid: false, error: 'Unable to verify reset link.' };
    }
  };

  const completeCustomerPasswordReset = async (input: {
    token: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ ok: boolean; phone?: string; email?: string }> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/customer-auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!isJsonResponse(res)) {
        setAuthError('Password reset server is unavailable.');
        return { ok: false };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        phone?: string;
        email?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Could not update password.');
        return { ok: false };
      }
      return { ok: true, phone: data.phone, email: data.email };
    } catch {
      setAuthError('Unable to reach the server to reset password.');
      return { ok: false };
    } finally {
      setSigningIn(false);
    }
  };

  const completeAdminPasswordReset = async (input: {
    token: string;
    newUsername?: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ ok: boolean; username?: string }> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/shop-auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!isJsonResponse(res)) {
        setAuthError('Admin password reset server is unavailable.');
        return { ok: false };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        username?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Could not update admin password.');
        return { ok: false };
      }
      await refreshShopAuthStatus();
      return { ok: true, username: data.username };
    } catch {
      setAuthError('Unable to reach the server to reset admin password.');
      return { ok: false };
    } finally {
      setSigningIn(false);
    }
  };

  const changeAdminPassword = async (input: {
    currentUsername?: string;
    currentPassword: string;
    newUsername?: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ ok: boolean; username?: string }> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (shopBearerToken) {
        headers.Authorization = `Bearer ${shopBearerToken}`;
      }
      const res = await fetch('/api/shop-auth/change-password', {
        method: 'POST',
        headers,
        body: JSON.stringify(input),
      });
      if (!isJsonResponse(res)) {
        setAuthError('Admin password change server is unavailable.');
        return { ok: false };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        username?: string;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Could not update admin password.');
        return { ok: false };
      }
      if (data.token && data.username) {
        setShopBearerToken(data.token);
        setShopAdminUsername(data.username);
      }
      await refreshShopAuthStatus();
      return { ok: true, username: data.username };
    } catch {
      setAuthError('Unable to reach the server to change admin password.');
      return { ok: false };
    } finally {
      setSigningIn(false);
    }
  };

  const signInWithGoogleRedirect = async (intent: LoginTab) => {
    setSigningIn(true);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    try {
      try {
        sessionStorage.setItem(GOOGLE_REDIRECT_INTENT_KEY, intent);
      } catch {
        // Ignore storage error
      }
      await signInWithRedirect(auth, googleProvider);
    } catch (error) {
      const mapped = mapGoogleAuthError(error);
      setAuthError(mapped.message);
      setGoogleSignInNeedsNewTab(mapped.needsNewTab);
      setUnauthorizedDomainHost(mapped.unauthorizedHost);
      setSigningIn(false);
    }
  };

  const signInWithGoogle = async (intent: LoginTab) => {
    setSigningIn(true);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const signedInUser = credential.user;

      if (intent === 'shop') {
        if (isShopOwnerUser(signedInUser)) {
          setLoginModalOpen(false);
          setLoginWelcome({
            visible: true,
            name: signedInUser.displayName || 'Shop Owner',
            roleLabel: 'Admin Portal',
          });
          setTimeout(() => {
            document.getElementById('billing')?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            });
          }, 150);
        } else {
          setAuthError(
            `Signed in as ${signedInUser.email ?? 'customer'} (Customer Mode). Only ${SHOP_OWNER_EMAIL} can unlock the Shop Billing Counter.`
          );
        }
      } else {
        setLoginModalOpen(false);
        setLoginWelcome({
          visible: true,
          name: signedInUser.displayName || signedInUser.email || 'Member',
          roleLabel: isShopOwnerUser(signedInUser) ? 'Admin Portal' : 'Customer Portal',
        });
        setTimeout(() => {
          const targetId = isShopOwnerUser(signedInUser) ? 'billing' : 'customer-portal';
          document.getElementById(targetId)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }, 150);
      }
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      const isTopLevelWindow =
        typeof window !== 'undefined' && window.self === window.top;

      if (code.includes('popup-blocked') && isTopLevelWindow) {
        try {
          sessionStorage.setItem(GOOGLE_REDIRECT_INTENT_KEY, intent);
        } catch {
          // Ignore storage error
        }
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectError) {
          const mapped = mapGoogleAuthError(redirectError);
          setAuthError(mapped.message);
          setGoogleSignInNeedsNewTab(mapped.needsNewTab);
          setUnauthorizedDomainHost(mapped.unauthorizedHost);
        }
      } else if (!code.includes('popup-closed-by-user')) {
        const mapped = mapGoogleAuthError(error);
        setAuthError(mapped.message);
        setGoogleSignInNeedsNewTab(mapped.needsNewTab);
        setUnauthorizedDomainHost(mapped.unauthorizedHost);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const isJsonResponse = (res: Response): boolean => {
    const contentType = res.headers.get('content-type') ?? '';
    return contentType.toLowerCase().includes('application/json');
  };

  const refreshShopAuthStatus = async () => {
    setShopAuthStatusLoading(true);
    try {
      const res = await fetch('/api/shop-auth/status', { cache: 'no-store' });
      if (!res.ok || !isJsonResponse(res)) {
        setShopServerAvailable(false);
        return;
      }
      const data = (await res.json()) as {
        setupRequired?: boolean;
        mode?: ShopAuthMode;
        staffConfigured?: boolean;
        emailDeliveryConfigured?: boolean;
      };
      setShopServerAvailable(true);
      setShopAuthSetupRequired(Boolean(data.setupRequired));
      setStaffConfigured(
        typeof data.staffConfigured === 'boolean' ? data.staffConfigured : null
      );
      setShopAuthMode(data.mode ?? null);
      setEmailDeliveryConfigured(Boolean(data.emailDeliveryConfigured));
    } catch {
      setShopServerAvailable(false);
    } finally {
      setShopAuthStatusLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || (loginModalOpen && (loginModalTab === 'shop' || loginModalTab === 'staff'))) {
      void refreshShopAuthStatus();
    }
  }, [isAuthenticated, loginModalOpen, loginModalTab]);

  const completePasswordShopLogin = (
    token: string,
    username: string,
    role: ShopRole,
    fullName?: string
  ) => {
    setShopBearerToken(token);
    setShopAdminUsername(username);
    setShopStaffFullName(fullName || username);
    setServerShopRole(role);
    if (role === 'admin') {
      setShopAuthSetupRequired(false);
    }
    setShopServerAvailable(true);
    setMobileCustomer(null);
    setOtpConfirmation(null);
    setOtpPhonePending(null);
    try {
      localStorage.removeItem(MOBILE_SESSION_KEY);
    } catch {
      // Ignore storage error
    }
    setLoginModalOpen(false);
    setLoginWelcome({
      visible: true,
      name: fullName || username,
      roleLabel: role === 'admin' ? 'Admin Portal' : 'Staff Counter Portal',
    });
    setTimeout(() => {
      document.getElementById('billing')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 150);
  };

  const setupShopAdminCredentials = async (
    username: string,
    password: string
  ): Promise<boolean> => {
    setSigningIn(true);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    try {
      const res = await fetch('/api/shop-auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (!isJsonResponse(res)) {
        setShopServerAvailable(false);
        setAuthError(
          'Shop login server (/api/shop-auth) is not running on this published host. Deploy with full-stack Node hosting (npm start) or use Google Owner Sign-In below.'
        );
        return false;
      }
      setShopServerAvailable(true);
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        username?: string;
        role?: ShopRole;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Could not set up shop admin account.');
        await refreshShopAuthStatus();
        return false;
      }
      completePasswordShopLogin(
        data.token,
        data.username || username.trim(),
        data.role === 'staff' ? 'staff' : 'admin'
      );
      return true;
    } catch {
      setShopServerAvailable(false);
      setAuthError('Unable to reach the shop login server. Please try again.');
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const signInWithShopCredentials = async (
    username: string,
    password: string
  ): Promise<boolean> => {
    setSigningIn(true);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    try {
      const res = await fetch('/api/shop-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (!isJsonResponse(res)) {
        setShopServerAvailable(false);
        setAuthError(
          'Shop login server (/api/shop-auth) is not active on this published URL. Deploy with full-stack Node hosting (npm start) or use Google Owner Sign-In below.'
        );
        return false;
      }
      setShopServerAvailable(true);
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        username?: string;
        role?: ShopRole;
        error?: string;
        setupRequired?: boolean;
      };
      if (data.setupRequired) {
        setShopAuthSetupRequired(true);
      }
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Incorrect admin username or password.');
        return false;
      }
      completePasswordShopLogin(
        data.token,
        data.username || username.trim(),
        data.role === 'staff' ? 'staff' : 'admin'
      );
      return true;
    } catch {
      setShopServerAvailable(false);
      setAuthError('Unable to reach the shop login server. Please try again.');
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const signInWithStaffCredentials = async (
    username: string,
    password: string
  ): Promise<boolean> => {
    setSigningIn(true);
    setAuthError(null);
    setPhoneOtpNeedsSetup(false);
    setGoogleSignInNeedsNewTab(false);
    setUnauthorizedDomainHost(null);
    try {
      const res = await fetch('/api/shop-auth/staff-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (!isJsonResponse(res)) {
        setShopServerAvailable(false);
        setAuthError(
          'Staff login server (/api/shop-auth/staff-login) is not active on this published URL. Deploy with full-stack Node hosting (npm start).'
        );
        return false;
      }
      setShopServerAvailable(true);
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        username?: string;
        fullName?: string;
        role?: ShopRole;
        error?: string;
        staffSetupRequired?: boolean;
      };
      if (data.staffSetupRequired) {
        setStaffConfigured(false);
      }
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Incorrect staff username or password.');
        return false;
      }
      completePasswordShopLogin(
        data.token,
        data.username || username.trim(),
        'staff',
        data.fullName || data.username || username.trim()
      );
      return true;
    } catch {
      setShopServerAvailable(false);
      setAuthError('Unable to reach the staff login server. Please try again.');
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const signOutAccount = async () => {
    setAuthError(null);
    setLoginWelcome(null);
    setShopBearerToken(null);
    setShopAdminUsername(null);
    setShopStaffFullName(null);
    setServerShopRole(null);
    setMobileCustomer(null);
    setOtpConfirmation(null);
    setOtpPhonePending(null);
    try {
      localStorage.removeItem(MOBILE_SESSION_KEY);
    } catch {
      // Ignore storage error
    }
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
      setCustomerProfile(null);
    } catch {
      setAuthError('Unable to sign out right now.');
    }
  };

  const value = useMemo<ShopAuthContextValue>(
    () => ({
      user,
      authReady,
      isAuthenticated,
      isShopOwner,
      isAdmin,
      isStaff,
      shopRole,
      isFirebaseShopOwner,
      isPasswordShopOwner,
      shopBearerToken,
      shopAdminUsername,
      shopStaffFullName,
      shopAuthSetupRequired,
      staffConfigured,
      shopAuthStatusLoading,
      shopServerAvailable,
      shopAuthMode,
      emailDeliveryConfigured,
      loginWelcome,
      dismissLoginWelcome,
      pendingResetLink,
      clearPendingResetLink,
      isCustomer,
      isPhoneOtpCustomer,
      isMobileCustomer,
      mobileCustomer,
      customerProfile,
      profileLoading,
      signingIn,
      sendingOtp,
      verifyingOtp,
      otpPhonePending,
      phoneOtpNeedsSetup,
      googleSignInNeedsNewTab,
      unauthorizedDomainHost,
      authError,
      loginModalOpen,
      loginModalTab,
      openLoginModal,
      closeLoginModal,
      setLoginModalTab,
      clearAuthError: () => {
        setAuthError(null);
        setPhoneOtpNeedsSetup(false);
        setGoogleSignInNeedsNewTab(false);
        setUnauthorizedDomainHost(null);
      },
      refreshShopAuthStatus,
      setupShopAdminCredentials,
      signInWithShopCredentials,
      signInWithStaffCredentials,
      signInWithGoogle,
      signInWithGoogleRedirect,
      sendCustomerPhoneOtp,
      verifyCustomerPhoneOtp,
      resetCustomerOtpFlow,
      signInWithMobileCustomer,
      signUpCustomerAccount,
      loginCustomerAccount,
      requestCustomerPasswordReset,
      requestAdminPasswordReset,
      verifyResetToken,
      completeCustomerPasswordReset,
      completeAdminPasswordReset,
      changeAdminPassword,
      signOutAccount,
    }),
    [
      user,
      authReady,
      isAuthenticated,
      isShopOwner,
      isAdmin,
      isStaff,
      shopRole,
      isFirebaseShopOwner,
      isPasswordShopOwner,
      shopBearerToken,
      shopAdminUsername,
      shopStaffFullName,
      shopAuthSetupRequired,
      staffConfigured,
      shopAuthStatusLoading,
      shopServerAvailable,
      shopAuthMode,
      emailDeliveryConfigured,
      loginWelcome,
      pendingResetLink,
      isCustomer,
      isPhoneOtpCustomer,
      isMobileCustomer,
      mobileCustomer,
      customerProfile,
      profileLoading,
      signingIn,
      sendingOtp,
      verifyingOtp,
      otpPhonePending,
      phoneOtpNeedsSetup,
      googleSignInNeedsNewTab,
      unauthorizedDomainHost,
      authError,
      loginModalOpen,
      loginModalTab,
    ]
  );

  return (
    <ShopAuthContext.Provider value={value}>{children}</ShopAuthContext.Provider>
  );
}

export function useShopAuth(): ShopAuthContextValue {
  const ctx = useContext(ShopAuthContext);
  if (!ctx) {
    throw new Error('useShopAuth must be used inside ShopAuthProvider');
  }
  return ctx;
}
