import React, { useState, useEffect } from 'react';
import { db, auth } from './firebase';
import {
  ArrowLeft,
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
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  setDoc,
} from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import KbrLogo from './components/KbrLogo';
import WallCalendar from './components/WallCalendar';
import ContactBar, { INSTAGRAM_URL, CONTACT_NUMBERS } from './components/ContactBar';
import LoginPage from './components/LoginPage';
import AddBusesPage, { BusItem } from './components/AddBusesPage';
import TravelsPage from './components/TravelsPage';
import BusViewPage from './components/BusViewPage';
import HomePage from './components/HomePage';
import AdminBookingPage from './components/AdminBookingPage';
import LegalModal, { type LegalModalType } from './components/LegalModal';
import { parseRoute, useAppRouter } from './router';
import type { AppUser } from './types';

// Admin email - users logging in with this Google account get admin role
const ADMIN_EMAILS = ['kbrholidays@gmail.com'];
// Also keep the legacy admin username/password check
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'KBR@123';

const DEFAULT_BUSES: BusItem[] = [];
const DEFAULT_BOOKINGS: Record<string, string[]> = {};

export default function App() {
  const router = useAppRouter();
  const { navigate, back, current, screens, canGoBack } = router;
  const route = parseRoute(current.path);

  const [showContactModal, setShowContactModal] = useState<boolean>(false);
  const [activeLegalModal, setActiveLegalModal] = useState<LegalModalType>(null);
  const [selectedBusName, setSelectedBusName] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => {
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

  // Close overlays whenever the routed page changes.
  useEffect(() => {
    setIsMenuOpen(false);
    setShowContactModal(false);
    setActiveLegalModal(null);
    setSelectedBusName(null);
  }, [current.id]);

  // Close the drawer / contact / legal modals with Escape
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        setShowContactModal(false);
        setActiveLegalModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Prevent the page behind an overlay from scrolling
  useEffect(() => {
    if (!isMenuOpen && !showContactModal && !activeLegalModal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMenuOpen, showContactModal, activeLegalModal]);

  // Keep --kbr-header-h in sync so overlays can sit below the sticky header
  // even when the navigation wraps onto extra lines.
  useEffect(() => {
    const header = document.querySelector('header');
    if (!header) return;

    const syncHeaderHeight = () => {
      document.documentElement.style.setProperty(
        '--kbr-header-h',
        `${(header as HTMLElement).offsetHeight}px`
      );
    };

    syncHeaderHeight();
    const observer = new ResizeObserver(syncHeaderHeight);
    observer.observe(header);
    window.addEventListener('resize', syncHeaderHeight);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncHeaderHeight);
    };
  }, [route.name === 'login']);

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
    const currentDates = busBookings[busId] || [];
    const exists = currentDates.includes(dateStr);
    const updatedDates = exists
      ? currentDates.filter((d) => d !== dateStr)
      : [...currentDates, dateStr].sort();

    const nextBookings = { ...busBookings, [busId]: updatedDates };
    setBusBookings(nextBookings);
    try {
      localStorage.setItem('kbr_bus_bookings_v3', JSON.stringify(nextBookings));
    } catch {}

    try {
      await setDoc(doc(db, 'bookings', busId), { dates: updatedDates });
    } catch (error) {
      console.error('Error updating booking in Firestore:', error);
    }
  };

  const handleAddBus = async (newBus: Omit<BusItem, 'id' | 'createdAt'>) => {
    const id = 'bus-' + Date.now();
    const optimisticItem: BusItem = {
      ...newBus,
      id,
      photoUrl: newBus.photos[0] || '',
      createdAt: Date.now(),
    };

    const updated = [optimisticItem, ...buses];
    setBuses(updated);
    try {
      localStorage.setItem('kbr_fleet_buses', JSON.stringify(updated));
    } catch {}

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
        alert('Firestore Error: ' + (error?.message || 'Failed to save to Firestore'));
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

  const activeNav = route.name === 'bus' || route.name === 'calendar' ? 'travels' : route.name;
  const isLoginPage = route.name === 'login';

  const openContact = (busName?: string) => {
    setSelectedBusName(busName || null);
    setShowContactModal(true);
  };

  const renderScreen = (screen: (typeof screens)[number]) => {
    const screenRoute = parseRoute(screen.path);
    const isActive = screen.id === current.id;

    switch (screenRoute.name) {
      case 'home':
        return <HomePage currentUser={currentUser} isActive={isActive} />;

      case 'travels':
        return (
          <TravelsPage
            buses={buses}
            isAdmin={currentUser?.role === 'admin'}
            onOpenBus={(bus) => navigate(`/travels/${encodeURIComponent(bus.id)}`)}
            onGoToAddBuses={() => navigate('/add-buses')}
          />
        );

      case 'bus': {
        const bus = buses.find((item) => item.id === screenRoute.busId);
        if (!bus) {
          return (
            <div className="flex-1 flex flex-col items-center justify-center px-4 py-20 text-center">
              <h1 className="text-xl font-bold text-slate-900 mb-2">Bus not found</h1>
              <p className="text-sm text-slate-500 mb-5">
                This bus may have been removed from the fleet.
              </p>
              <button
                onClick={() => navigate('/travels')}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg cursor-pointer"
              >
                Back to Travels
              </button>
            </div>
          );
        }
        return (
          <BusViewPage
            bus={bus}
            isActive={isActive}
            onBack={() => back('/travels')}
            onOpenBookingDates={(selectedBus) =>
              navigate(`/calendar/${encodeURIComponent(selectedBus.id)}`)
            }
            onContactClick={() => openContact(bus.name)}
          />
        );
      }

      case 'calendar': {
        const calendarBus = screenRoute.busId
          ? buses.find((item) => item.id === screenRoute.busId)
          : undefined;
        return (
          <div className="py-4 sm:py-8">
            <WallCalendar
              busName={calendarBus?.name}
              bookedDates={calendarBus ? busBookings[calendarBus.id] || [] : []}
              isAdminMode={false}
              isActive={isActive}
              onBack={() => back(screenRoute.busId ? '/travels' : '/')}
              onContactClick={() => openContact(calendarBus?.name)}
            />
          </div>
        );
      }

      case 'add-buses':
        return (
          <AddBusesPage
            buses={buses}
            onAddBus={handleAddBus}
            onDeleteBus={handleDeleteBus}
            onGoToTravels={() => navigate('/travels')}
            isActive={isActive}
          />
        );

      case 'booking':
        return (
          <AdminBookingPage
            buses={buses}
            busBookings={busBookings}
            onToggleDateBooking={handleToggleDateBooking}
            isActive={isActive}
          />
        );

      case 'login':
        return (
          <LoginPage
            onBack={() => back('/')}
            onLoginSuccess={(user) => {
              setCurrentUser(user);
              try {
                localStorage.setItem('kbr_current_user', JSON.stringify(user));
              } catch {}
              navigate('/');
            }}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-800 antialiased selection:bg-blue-600 selection:text-white">
      {/* Top Bar Navigation */}
      <div style={{ display: isLoginPage ? 'none' : undefined }}>
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3">
            {/* Top Left: Back, Hamburger Menu & Brand Wordmark */}
            <div className="flex items-center gap-1 sm:gap-3">
              {canGoBack && (
                <button
                  onClick={() => back()}
                  aria-label="Go Back"
                  title="Go back to the previous page"
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}

              <button
                onClick={() => setIsMenuOpen(true)}
                aria-label="Open Menu"
                className="p-2 -ml-1 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              <button
                onClick={() => navigate('/')}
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

            {/* Navigation Tabs */}
            <nav className="hidden md:flex items-center gap-1.5">
              <button
                onClick={() => navigate('/')}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  activeNav === 'home'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                Home
              </button>

              <button
                onClick={() => navigate('/travels')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  activeNav === 'travels'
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
                    onClick={() => navigate('/add-buses')}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      activeNav === 'add-buses'
                        ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-300'
                        : 'text-amber-700 hover:text-amber-900 hover:bg-amber-50'
                    }`}
                  >
                    <PlusCircle className="w-4 h-4 text-amber-500" />
                    <span>Add Buses</span>
                  </button>

                  <button
                    onClick={() => navigate('/booking')}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      activeNav === 'booking'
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
                  onClick={() => navigate('/login')}
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-amber-600" />
                  <span>Sign In</span>
                </button>
              )}

              <button
                onClick={() => openContact()}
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
      </div>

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
                  <div className="text-[10px] text-slate-500 font-medium">Menu</div>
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
              {canGoBack && (
                <button
                  onClick={() => {
                    back();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              )}

              <button
                onClick={() => {
                  navigate('/');
                  setIsMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeNav === 'home'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <HomeIcon className="w-4 h-4" />
                <span>Home</span>
              </button>

              <button
                onClick={() => {
                  navigate('/travels');
                  setIsMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeNav === 'travels'
                    ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-300'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Bus className="w-4 h-4" />
                <span>Travels</span>
              </button>

              {/* Admin-only options in drawer */}
              {currentUser?.role === 'admin' && (
                <>
                  <button
                    onClick={() => {
                      navigate('/add-buses');
                      setIsMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                      activeNav === 'add-buses'
                        ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-300'
                        : 'text-amber-800 hover:bg-amber-50 hover:text-amber-900 font-bold'
                    }`}
                  >
                    <PlusCircle className="w-4 h-4 text-amber-500" />
                    <span>Add Buses</span>
                  </button>

                  <button
                    onClick={() => {
                      navigate('/booking');
                      setIsMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                      activeNav === 'booking'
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
                  openContact();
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
                    <a key={c.raw} href={`tel:${c.raw}`} className="block hover:text-blue-600 transition-colors">
                      {c.display}
                    </a>
                  ))}
                </div>
              </div>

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
                      navigate('/login');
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

      {/* Main Content Area - every visited page stays mounted with its own state */}
      <main className="flex-1 flex flex-col justify-start kbr-page-in">
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center px-4 py-16">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
            <span className="text-sm font-medium text-slate-500">Loading KBR Holidays...</span>
          </div>
        ) : (
          screens.map((screen) => (
            <div
              key={screen.id}
              className={`flex-1 flex flex-col ${
                screen.id === current.id ? 'kbr-page-in' : ''
              }`}
              style={{ display: screen.id === current.id ? 'flex' : 'none' }}
              aria-hidden={screen.id !== current.id}
            >
              {renderScreen(screen)}
            </div>
          ))
        )}
      </main>

      {/* Clean Minimal Footer */}
      <div style={{ display: isLoginPage ? 'none' : undefined }}>
        <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-500">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>© {new Date().getFullYear()} KBR Holidays. All rights reserved.</span>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:gap-x-4">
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
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveLegalModal('privacy')}
                className="hover:text-blue-700 transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveLegalModal('disclaimer')}
                className="hover:text-blue-700 transition-colors cursor-pointer"
              >
                Disclaimer
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Privacy Policy / Availability Disclaimer Modal */}
      <LegalModal type={activeLegalModal} onClose={() => setActiveLegalModal(null)} />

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
