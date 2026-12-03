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

export type LoginTab = 'customer' | 'shop';

export interface MobileCustomerSession {
  id: string;
  name: string;
  phone: string;
  village: string;
  createdAt: string;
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
  isShopOwner: boolean;
  isFirebaseShopOwner: boolean;
  isPasswordShopOwner: boolean;
  shopBearerToken: string | null;
  shopAdminUsername: string | null;
  shopAuthSetupRequired: boolean | null;
  shopAuthMode: ShopAuthMode | null;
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
  const [shopAuthSetupRequired, setShopAuthSetupRequired] = useState<boolean | null>(null);
  const [shopAuthMode, setShopAuthMode] = useState<ShopAuthMode | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginModalTab, setLoginModalTab] = useState<LoginTab>('customer');

  const isFirebaseShopOwner = isShopOwnerUser(user);
  const isPasswordShopOwner = Boolean(shopBearerToken && !isFirebaseShopOwner);
  const isShopOwner = isFirebaseShopOwner || isPasswordShopOwner;
  const isGoogleCustomer = Boolean(user && !isShopOwner && user.emailVerified);
  const isPhoneOtpCustomer = Boolean(user && !isShopOwner && Boolean(user.phoneNumber));
  const isVerifiedFirebaseCustomer = isGoogleCustomer || isPhoneOtpCustomer;
  const isMobileCustomer = Boolean(
    !isShopOwner && !isVerifiedFirebaseCustomer && mobileCustomer
  );
  const isCustomer = isVerifiedFirebaseCustomer || isMobileCustomer;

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
        let intent: LoginTab = 'customer';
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

  const openLoginModal = (tab: LoginTab = 'customer') => {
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
      await otpConfirmation.confirm(cleanOtp);
      setOtpConfirmation(null);
      setOtpPhonePending(null);
      setLoginModalOpen(false);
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

  const refreshShopAuthStatus = async () => {
    try {
      const res = await fetch('/api/shop-auth/status');
      if (!res.ok) return;
      const data = (await res.json()) as {
        setupRequired?: boolean;
        mode?: ShopAuthMode;
      };
      setShopAuthSetupRequired(Boolean(data.setupRequired));
      setShopAuthMode(data.mode ?? null);
    } catch {
      // Keep previous status if offline
    }
  };

  useEffect(() => {
    if (loginModalOpen && loginModalTab === 'shop') {
      void refreshShopAuthStatus();
    }
  }, [loginModalOpen, loginModalTab]);

  const completePasswordShopLogin = (token: string, username: string) => {
    setShopBearerToken(token);
    setShopAdminUsername(username);
    setShopAuthSetupRequired(false);
    setMobileCustomer(null);
    setOtpConfirmation(null);
    setOtpPhonePending(null);
    try {
      localStorage.removeItem(MOBILE_SESSION_KEY);
    } catch {
      // Ignore storage error
    }
    setLoginModalOpen(false);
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
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        username?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Could not set up shop admin account.');
        await refreshShopAuthStatus();
        return false;
      }
      completePasswordShopLogin(data.token, data.username || username.trim());
      return true;
    } catch {
      setAuthError('Unable to reach the shop server. Please try again.');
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
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        username?: string;
        error?: string;
        setupRequired?: boolean;
      };
      if (data.setupRequired) {
        setShopAuthSetupRequired(true);
      }
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Incorrect shop username or password.');
        return false;
      }
      completePasswordShopLogin(data.token, data.username || username.trim());
      return true;
    } catch {
      setAuthError('Unable to reach the shop server. Please try again.');
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const signOutAccount = async () => {
    setAuthError(null);
    setShopBearerToken(null);
    setShopAdminUsername(null);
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
      isShopOwner,
      isFirebaseShopOwner,
      isPasswordShopOwner,
      shopBearerToken,
      shopAdminUsername,
      shopAuthSetupRequired,
      shopAuthMode,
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
      signInWithGoogle,
      signInWithGoogleRedirect,
      sendCustomerPhoneOtp,
      verifyCustomerPhoneOtp,
      resetCustomerOtpFlow,
      signInWithMobileCustomer,
      signOutAccount,
    }),
    [
      user,
      authReady,
      isShopOwner,
      isFirebaseShopOwner,
      isPasswordShopOwner,
      shopBearerToken,
      shopAdminUsername,
      shopAuthSetupRequired,
      shopAuthMode,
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
