import React, { useState, useEffect, useRef } from 'react';
import { db, auth } from './firebase'; 
import {
  Calendar as CalendarIcon,
  Phone,
  Instagram,
  Menu,
  X,
  Home as HomeIcon,
  Bus,
  LogIn,
  LogOut,
  ShieldCheck,
  PlusCircle,
} from 'lucide-react';

import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
} from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import KbrLogo from './components/KbrLogo';
import WallCalendar from './components/WallCalendar';
import ContactBar, { INSTAGRAM_URL, CONTACT_NUMBERS } from './components/ContactBar';
import LoginPage from './components/LoginPage';
import AddBusesPage, { BusItem } from './components/AddBusesPage';
import TravelsPage from './components/TravelsPage';
import AdminBookingPage from './components/AdminBookingPage';

// Admin email - users logging in with this Google account get admin role
const ADMIN_EMAILS = ['kbrholidays@gmail.com'];
// Also keep the legacy admin username/password check
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'KBR@123';

const DEFAULT_BUSES: BusItem[] = [];

const DEFAULT_BOOKINGS: Record<string, string[]> = {};

// Home hero video (KBR bus fleet at night) served from /public/assets/aistudio
const HOME_HERO_VIDEO = `${import.meta.env.BASE_URL}assets/aistudio/kbr_fleet_night.mp4`;
const HOME_HERO_POSTER = `${import.meta.env.BASE_URL}assets/aistudio/kbr_fleet_night_poster.jpg`;

export default function App() {
  const [activeTab, setActiveTab] = useState<'home' | 'travels' | 'add-buses' | 'booking' | 'calendar' | 'login'>('home');
  const [showContactModal, setShowContactModal] = useState<boolean>(false);
  const [selectedBusName, setSelectedBusName] = useState<string | null>(null);
  const [viewingCalendarBus, setViewingCalendarBus] = useState<BusItem | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<{ name: string; role: 'admin' | 'user'; email?: string; photoURL?: string } | null>(() => {
    try {
      const saved = localStorage.getItem('kbr_current_user');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });

  // Bus booking dates from Firestore with local fallback (default empty)
  const [busBookings, setBusBookings] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('kbr_bus_bookings_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        delete parsed['bus-1'];
        delete parsed['bus-2'];
        return parsed;
      }
    } catch {}
    return DEFAULT_BOOKINGS;
  });

  // Buses list from Firestore with local fallback (default empty)
  const [buses, setBuses] = useState<BusItem[]>(() => {
    try {
      const saved = localStorage.getItem('kbr_fleet_buses');
      if (saved) {
        const parsed: BusItem[] = JSON.parse(saved);
        const realOnly = parsed.filter((b) => b.id !== 'bus-1' && b.id !== 'bus-2');
        return realOnly;
      }
    } catch {}
    return DEFAULT_BUSES;
  });
  const [isLoading, setIsLoading] = useState(true);
  const homeVideoRef = useRef<HTMLVideoElement | null>(null);

  // Force the home hero video to autoplay (muted + inline) on every visit to Home
  useEffect(() => {
    const video = homeVideoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;

    const tryPlay = () => {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          /* Browser may still block autoplay; the video resumes on the next canplay/visibility event */
        });
      }
    };

    tryPlay();
    video.addEventListener('canplay', tryPlay);
    video.addEventListener('loadeddata', tryPlay);
    document.addEventListener('visibilitychange', tryPlay);

    return () => {
      video.removeEventListener('canplay', tryPlay);
      video.removeEventListener('loadeddata', tryPlay);
      document.removeEventListener('visibilitychange', tryPlay);
    };
  }, [activeTab, isLoading]);

  // Close the drawer / contact modal with Escape
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        setShowContactModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Prevent the page behind an overlay from scrolling
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    if (isMenuOpen || showContactModal) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMenuOpen, showContactModal]);

  // Start every page at the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  // Listen for Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const isAdmin = ADMIN_EMAILS.includes(firebaseUser.email?.toLowerCase() || '');
        setCurrentUser({
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
          role: isAdmin ? 'admin' : 'user',
          email: firebaseUser.email || undefined,
          photoURL: firebaseUser.photoURL || undefined,
        });
      }
    });
    return () => unsubscribe();
  }, []);

  // One-time cleanup: remove any old default sample bus documents from Firestore
  useEffect(() => {
    const cleanupDefaultBusesFromFirestore = async () => {
      try {
        await deleteDoc(doc(db, 'buses', 'bus-1')).catch(() => {});
        await deleteDoc(doc(db, 'buses', 'bus-2')).catch(() => {});
        await deleteDoc(doc(db, 'bookings', 'bus-1')).catch(() => {});
        await deleteDoc(doc(db, 'bookings', 'bus-2')).catch(() => {});
      } catch {}
    };
    cleanupDefaultBusesFromFirestore();
  }, []);

  // Listen for buses collection from Firestore (real-time)
  useEffect(() => {
    const q = query(collection(db, 'buses'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const busesData: BusItem[] = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...d.data(),
          }))
          .filter((b: any) => b.id !== 'bus-1' && b.id !== 'bus-2') as BusItem[];
        setBuses(busesData);
        try {
          localStorage.setItem('kbr_fleet_buses', JSON.stringify(busesData));
        } catch {}
        setIsLoading(false);
      },
      (error) => {
        console.warn('Firestore buses error, using cached data:', error);
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // Listen for bookings collection from Firestore (real-time)
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'bookings'),
      (snapshot) => {
        const bookingsData: Record<string, string[]> = {};
        snapshot.docs.forEach((d) => {
          if (d.id !== 'bus-1' && d.id !== 'bus-2') {
            bookingsData[d.id] = d.data().dates || [];
          }
        });
        setBusBookings(bookingsData);
        try {
          localStorage.setItem('kbr_bus_bookings_v3', JSON.stringify(bookingsData));
        } catch {}
      },
      (error) => {
        console.warn('Firestore bookings error, using cached data:', error);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleToggleDateBooking = async (busId: string, dateStr: string) => {
    const current = busBookings[busId] || [];
    const exists = current.includes(dateStr);
    const updatedDates = exists
      ? current.filter((d) => d !== dateStr)
      : [...current, dateStr].sort();

    const nextBookings = { ...busBookings, [busId]: updatedDates };
    // Optimistic update
    setBusBookings(nextBookings);
    try {
      localStorage.setItem('kbr_bus_bookings_v3', JSON.stringify(nextBookings));
    } catch {}

    // Persist to Firestore
    try {
      await setDoc(doc(db, 'bookings', busId), { dates: updatedDates });
    } catch (error) {
      console.error('Error updating booking in Firestore:', error);
    }
  };

  const handleAddBus = async (newBus: Omit<BusItem, 'id' | 'createdAt'>) => {
    const id = 'bus-' + Date.now();
    
    // 1. OPTIMISTIC UPDATE: Modal close aanadhum udane UI-la kaata
    const optimisticItem: BusItem = {
      ...newBus,
      id,
      photoUrl: newBus.photos[0] || '',
      createdAt: Date.now(),
    };
    
    const updated = [optimisticItem, ...buses];
    setBuses(updated); // Udane screen-la bus add aagidum
    try {
      localStorage.setItem('kbr_fleet_buses', JSON.stringify(updated));
    } catch {}

    // 2. FIRESTORE SAVE: Direct-aa Firestore-la save panrom (No Firebase Storage required - 100% Free!)
    try {
      await setDoc(doc(db, 'buses', id), {
        name: optimisticItem.name,
        photoUrl: optimisticItem.photoUrl,
        photos: optimisticItem.photos,
        createdAt: optimisticItem.createdAt,
      });
      console.log('✅ Bus saved to Firestore successfully:', id);
    } catch (error: any) {
      console.error('Firestore Error:', error);
      if (error?.code === 'permission-denied') {
        alert("Firestore Permission Denied! Firebase Console-la Firestore Rules-la 'allow read, write: if true;' nu set panna vendum.");
      } else {
        alert("Firestore Error: " + (error?.message || 'Failed to save to Firestore'));
      }
    }
  };

  const handleDeleteBus = async (id: string) => {
    const updated = buses.filter((b) => b.id !== id);
    setBuses(updated);
    try {
      localStorage.setItem('kbr_fleet_buses', JSON.stringify(updated));
    } catch {}

    try {
      await deleteDoc(doc(db, 'buses', id));
      await deleteDoc(doc(db, 'bookings', id)).catch(() => {});
    } catch (error) {
      console.error('Error deleting bus from Firestore:', error);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Error signing out:', error);
    }
    try {
      localStorage.removeItem('kbr_current_user');
    } catch {}
    setCurrentUser(null);
  };

  if (activeTab === 'login') {
    return (
      <LoginPage
        onBack={() => setActiveTab('home')}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          try {
            localStorage.setItem('kbr_current_user', JSON.stringify(user));
          } catch {}
          setActiveTab('home');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-800 antialiased selection:bg-blue-600 selection:text-white">
      {/* Top Bar Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3">
          {/* Top Left: Hamburger Menu & Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setIsMenuOpen(true)}
              aria-label="Open Menu"
              className="p-2 -ml-1 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <button
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <KbrLogo size={36} className="shrink-0" />
              <div>
                <span className="text-base sm:text-xl font-bold tracking-tight text-slate-900 group-hover:text-blue-700 transition-colors">
                  KBR Holidays
                </span>
                <span className="hidden sm:block text-[11px] text-slate-500 font-medium -mt-0.5">
                  Journey Beyond Dreams
                </span>
              </div>
            </button>
          </div>

          {/* Navigation Tabs: Home, Travels & (if Admin) Add Buses */}
          <nav className="hidden md:flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('home')}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'home'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Home
            </button>

            <button
              onClick={() => setActiveTab('travels')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'travels'
                  ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-300'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Bus className="w-4 h-4" />
              <span>Travels</span>
            </button>

            {/* Admin-only "Add Buses" and "Booking" tabs */}
            {currentUser?.role === 'admin' && (
              <>
                <button
                  onClick={() => setActiveTab('add-buses')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'add-buses'
                      ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-300'
                      : 'text-amber-700 hover:text-amber-900 hover:bg-amber-50'
                  }`}
                >
                  <PlusCircle className="w-4 h-4 text-amber-500" />
                  <span>Add Buses</span>
                </button>

                <button
                  onClick={() => setActiveTab('booking')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'booking'
                      ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-300'
                      : 'text-indigo-700 hover:text-indigo-900 hover:bg-indigo-50'
                  }`}
                >
                  <CalendarIcon className="w-4 h-4 text-indigo-500" />
                  <span>Booking</span>
                </button>
              </>
            )}
          </nav>

          {/* Quick Contact CTA & Sign In */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {currentUser ? (
              <button
                onClick={handleSignOut}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-amber-100/80 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors cursor-pointer"
                title="Click to sign out"
              >
                {currentUser.photoURL ? (
                  <img src={currentUser.photoURL} alt="" className="w-5 h-5 rounded-full" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>{currentUser.name}</span>
              </button>
            ) : (
              <button
                onClick={() => setActiveTab('login')}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-600" />
                <span>Sign In</span>
              </button>
            )}

            <button
              onClick={() => setShowContactModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-lg shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Contact</span>
            </button>

            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="p-2 text-slate-600 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors cursor-pointer"
            >
              <Instagram className="w-4 h-4" />
            </a>
          </div>
        </div>
      </header>

      {/* Slide-out Hamburger Drawer */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            key="menu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setIsMenuOpen(false)}
          />
        )}
        {isMenuOpen && (
          <motion.div
            key="menu-panel"
            role="dialog"
            aria-modal="true"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'tween', duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 left-0 bottom-0 w-72 max-w-[85vw] bg-white shadow-2xl flex flex-col z-50"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2.5">
                <KbrLogo size={32} />
                <div>
                  <div className="font-bold text-slate-900 text-sm leading-tight">
                    KBR Holidays
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium">
                    Menu
                  </div>
                </div>
              </div>
              <button
                onClick={() => setIsMenuOpen(false)}
                aria-label="Close Menu"
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Navigation Links */}
            <nav className="p-4 space-y-1.5 flex-1">
              <button
                onClick={() => {
                  setActiveTab('home');
                  setIsMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'home'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <HomeIcon className="w-4 h-4" />
                <span>Home</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab('travels');
                  setIsMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'travels'
                    ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-300'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Bus className="w-4 h-4" />
                <span>Travels</span>
              </button>

              {/* Admin-only "Add Buses" and "Booking" options in drawer */}
              {currentUser?.role === 'admin' && (
                <>
                  <button
                    onClick={() => {
                      setActiveTab('add-buses');
                      setIsMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                      activeTab === 'add-buses'
                        ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-300'
                        : 'text-amber-800 hover:bg-amber-50 hover:text-amber-900 font-bold'
                    }`}
                  >
                    <PlusCircle className="w-4 h-4 text-amber-500" />
                    <span>Add Buses</span>
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab('booking');
                      setIsMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                      activeTab === 'booking'
                        ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-300'
                        : 'text-indigo-800 hover:bg-indigo-50 hover:text-indigo-900 font-bold'
                    }`}
                  >
                    <CalendarIcon className="w-4 h-4 text-indigo-500" />
                    <span>Booking</span>
                  </button>
                </>
              )}

              <div className="pt-3 pb-1 border-t border-slate-200 my-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-4">
                  Quick Actions
                </span>
              </div>

              <button
                onClick={() => {
                  setShowContactModal(true);
                  setIsMenuOpen(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-all cursor-pointer"
              >
                <Phone className="w-4 h-4 text-blue-600" />
                <span>Contact Details</span>
              </button>

              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMenuOpen(false)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-pink-50 hover:text-pink-600 transition-all"
              >
                <Instagram className="w-4 h-4 text-pink-500" />
                <span>Instagram Profile</span>
              </a>
            </nav>

            {/* Drawer Footer with Direct Booking Lines & Sign In Button */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 text-xs space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Direct Booking Lines
                </div>
                <div className="space-y-1 font-mono text-slate-700 font-medium">
                  {CONTACT_NUMBERS.map((c) => (
                    <a
                      key={c.raw}
                      href={`tel:${c.raw}`}
                      className="block hover:text-blue-600 transition-colors"
                    >
                      {c.display}
                    </a>
                  ))}
                </div>
              </div>

              {/* Sign In / User Status Button at Sidebar Bottom */}
              <div className="pt-2 border-t border-slate-200">
                {currentUser ? (
                  <div className="flex items-center justify-between p-2.5 bg-amber-50 border border-amber-200 rounded-xl">
                    <div className="flex items-center gap-2">
                      {currentUser.photoURL ? (
                        <img src={currentUser.photoURL} alt="" className="w-6 h-6 rounded-full" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-amber-600" />
                      )}
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {currentUser.name}
                          {currentUser.role === 'admin' ? ' (Admin)' : ''}
                        </div>
                        <div className="text-[10px] text-amber-700 font-medium">Logged In</div>
                      </div>
                    </div>
                    <button
                      onClick={handleSignOut}
                      className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setActiveTab('login');
                      setIsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-r from-amber-700 via-yellow-600 to-amber-700 hover:from-amber-800 hover:to-amber-800 active:scale-95 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md shadow-amber-900/15 transition-all cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-amber-200" />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main
        key={isLoading ? 'loading' : activeTab}
        className="flex-1 flex flex-col justify-center kbr-page-in"
      >
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center px-4 py-16">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
            <span className="text-sm font-medium text-slate-500">Loading KBR Holidays...</span>
          </div>
        ) : activeTab === 'home' ? (
          /* Home: live bus-fleet video behind the logo, fading into white at the bottom */
          <div className="flex-1 flex flex-col bg-white">
            <div className="relative w-full flex-1 flex flex-col overflow-hidden bg-white min-h-[600px] sm:min-h-[680px]">
              {/* Auto-playing, looping, muted background video */}
              <video
                ref={homeVideoRef}
                src={HOME_HERO_VIDEO}
                poster={HOME_HERO_POSTER}
                className="absolute inset-0 w-full h-full object-cover"
                style={{
                  WebkitMaskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 90%)',
                  maskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 90%)',
                }}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                disablePictureInPicture
                aria-hidden="true"
                tabIndex={-1}
              />

              {/* Gentle tint so the white logo and text stay crisp over the sky */}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/45 via-slate-950/10 to-transparent"
                aria-hidden="true"
              />

              {/* Brand content over the video */}
              <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 pt-10 pb-4 text-center">
                {/* Admin Badge if logged in as Admin */}
                {currentUser?.role === 'admin' && (
                  <div className="mb-4 inline-flex items-center gap-2 px-4 py-1.5 bg-slate-950/50 backdrop-blur-sm border border-amber-300/60 text-amber-200 rounded-full text-xs font-bold shadow-sm">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>Admin Session Active · KBR Holidays</span>
                  </div>
                )}

                <div className="transform hover:scale-[1.02] transition-transform duration-300">
                  <KbrLogo size="clamp(190px, 34vw, 280px)" className="drop-shadow-2xl" />
                </div>

                <h1 className="mt-4 text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight drop-shadow-lg">
                  KBR Holidays
                </h1>

                <p className="text-sm sm:text-base text-white/90 mt-2 font-medium italic drop-shadow">
                  Journey Beyond Dreams
                </p>
              </div>

              {/* Business Information Section sitting on the white fade */}
              <div className="relative z-10 px-4 pb-7 sm:pb-8">
                <div className="max-w-3xl mx-auto flex flex-col items-center gap-2 text-center">
                  <span className="text-xs uppercase tracking-widest text-slate-600 font-bold">
                    Business
                  </span>
                  <span className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-wider uppercase">
                    TOUR AGENCY
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-0.5 rounded-full">
                    Trusted &amp; Verified Travel Partner
                  </span>
                  <div className="text-xs sm:text-sm font-bold text-slate-800 tracking-wider mt-1">
                    COLLEGE || SCHOOL || FAMILY
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-800 mt-0.5">
                    <span>CORPORATE Tours contact </span>
                    <span className="font-mono font-bold text-blue-700">
                      <a href="tel:9025022792" className="hover:underline">9025022792</a>
                      {', '}
                      <a href="tel:9080439187" className="hover:underline">9080439187</a>
                      {', '}
                      <a href="tel:8925389065" className="hover:underline">8925389065</a>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'travels' ? (
          /* Travels Page - displays fleet of all added buses with click-to-view gallery, Booking Dates, & direct contact */
          <TravelsPage
            buses={buses}
            isAdmin={currentUser?.role === 'admin'}
            busBookings={busBookings}
            onOpenBookingDates={(bus) => {
              setViewingCalendarBus(bus);
              setActiveTab('calendar');
            }}
          />
        ) : activeTab === 'add-buses' ? (
          /* Admin Add Buses Page */
          <AddBusesPage
            buses={buses}
            onAddBus={handleAddBus}
            onDeleteBus={handleDeleteBus}
          />
        ) : activeTab === 'booking' ? (
          /* Admin Booking Allocation Page */
          <AdminBookingPage
            buses={buses}
            busBookings={busBookings}
            onToggleDateBooking={handleToggleDateBooking}
          />
        ) : (
          /* Calendar View for Normal Users showing allocated booking dates for the bus or general calendar */
          <div className="py-4 sm:py-8">
            <WallCalendar
              busName={viewingCalendarBus?.name}
              bookedDates={viewingCalendarBus ? busBookings[viewingCalendarBus.id] || [] : []}
              isAdminMode={false}
              onBack={
                viewingCalendarBus
                  ? () => {
                      setActiveTab('travels');
                      setViewingCalendarBus(null);
                    }
                  : undefined
              }
              onContactClick={() => {
                if (viewingCalendarBus) {
                  setSelectedBusName(viewingCalendarBus.name);
                }
                setShowContactModal(true);
              }}
            />
          </div>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} KBR Holidays. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <a href={`tel:${CONTACT_NUMBERS[0].raw}`} className="hover:text-slate-800 transition-colors">
              Call Support
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-800 transition-colors"
            >
              @kbr__holidays
            </a>
          </div>
        </div>
      </footer>

      {/* Contact Modal */}
      <AnimatePresence>
        {showContactModal && (
          <motion.div
            key="contact-modal"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => {
              setShowContactModal(false);
              setSelectedBusName(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <KbrLogo size={28} />
                <div>
                  <span className="font-bold text-slate-900 text-sm block">KBR Holidays Support</span>
                  {selectedBusName && (
                    <span className="text-[11px] text-blue-700 font-semibold block">
                      Bus: {selectedBusName}
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => {
                  setShowContactModal(false);
                  setSelectedBusName(null);
                }}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <ContactBar />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
