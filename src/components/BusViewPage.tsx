import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bus,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  Phone,
} from 'lucide-react';
import { BusItem } from './AddBusesPage';
import { useSwipe } from '../hooks/useSwipe';

interface BusViewPageProps {
  bus: BusItem;
  isActive: boolean;
  onBack: () => void;
  onOpenBookingDates: (bus: BusItem) => void;
  onContactClick: () => void;
}

const DIRECT_NUMBERS = ['7812841999', '9025022792'];

export const BusViewPage: React.FC<BusViewPageProps> = ({
  bus,
  isActive,
  onBack,
  onOpenBookingDates,
  onContactClick,
}) => {
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);

  const busPhotos = bus.photos?.length ? bus.photos : bus.photoUrl ? [bus.photoUrl] : [];

  const handleNextPhoto = () => {
    if (busPhotos.length > 1) {
      setActivePhotoIndex((prev) => (prev + 1) % busPhotos.length);
    }
  };

  const handlePrevPhoto = () => {
    if (busPhotos.length > 1) {
      setActivePhotoIndex((prev) =>
        prev === 0 ? busPhotos.length - 1 : prev - 1
      );
    }
  };

  // Swipe left/right on the main photo to browse this bus gallery.
  const { onTouchStart, onTouchEnd, onTouchCancel, didSwipe } = useSwipe(
    handleNextPhoto,
    handlePrevPhoto,
    { enabled: busPhotos.length > 1 }
  );

  const handleCopy = (number: string) => {
    navigator.clipboard?.writeText(number);
    setCopiedNumber(number);
    window.setTimeout(() => setCopiedNumber(null), 2000);
  };

  // Keyboard shortcuts are active only while this page is on screen.
  useEffect(() => {
    if (!isActive) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onBack();
      } else if (event.key === 'ArrowRight') {
        handleNextPhoto();
      } else if (event.key === 'ArrowLeft') {
        handlePrevPhoto();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, onBack, busPhotos.length]);

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pt-4 pb-10 sm:pt-6">
      {/* Page navigation */}
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Travels</span>
      </button>

      {/* Page heading */}
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
          <Bus className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
            {bus.name}
          </h1>
          <span className="text-[11px] text-slate-500 font-medium">
            KBR Holidays Fleet · Bus View
          </span>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 space-y-4">
          {/* Photo Showcase Carousel */}
          <div>
            <div
              className="relative h-64 sm:h-80 md:h-96 rounded-2xl overflow-hidden bg-slate-900 flex items-center justify-center shadow-inner touch-pan-y select-none"
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              onTouchCancel={onTouchCancel}
              onClickCapture={(event) => {
                if (didSwipe()) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }}
            >
              {busPhotos.length > 0 ? (
                <img
                  key={busPhotos[activePhotoIndex]}
                  src={busPhotos[activePhotoIndex]}
                  alt={`${bus.name} - Photo ${activePhotoIndex + 1}`}
                  draggable={false}
                  className="w-full h-full object-contain sm:object-cover kbr-photo-in"
                />
              ) : (
                <span className="text-sm text-slate-400">No photos available</span>
              )}

              {busPhotos.length > 1 && (
                <>
                  <button
                    onClick={handlePrevPhoto}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-slate-900/70 hover:bg-slate-900 text-white rounded-full shadow-lg transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <button
                    onClick={handleNextPhoto}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-slate-900/70 hover:bg-slate-900 text-white rounded-full shadow-lg transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>

                  <div className="absolute bottom-3 right-3 px-3 py-1 bg-slate-900/80 backdrop-blur-xs text-white rounded-full text-xs font-bold">
                    {activePhotoIndex + 1} / {busPhotos.length}
                  </div>
                </>
              )}
            </div>

            {busPhotos.length > 1 && (
              <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1">
                {busPhotos.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    className={`relative rounded-xl overflow-hidden shrink-0 w-16 h-16 sm:w-20 sm:h-20 border-2 transition-all cursor-pointer ${
                      activePhotoIndex === idx
                        ? 'border-blue-600 ring-2 ring-blue-300'
                        : 'border-slate-200 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onOpenBookingDates(bus)}
              className="w-full flex items-center justify-center gap-2 py-2.5 sm:py-3 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-800 active:scale-[0.99] text-white font-bold text-sm sm:text-base rounded-xl shadow-md shadow-blue-600/20 transition-all cursor-pointer"
            >
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
              <span>Booking Dates</span>
            </button>

            <button
              type="button"
              onClick={onContactClick}
              className="w-full flex items-center justify-center gap-2 py-2.5 sm:py-3 px-4 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-bold text-sm sm:text-base rounded-xl shadow-md transition-all cursor-pointer"
            >
              <Phone className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
              <span>Contact Support</span>
            </button>
          </div>

          {/* Compact Contact Us Section */}
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
            <div className="text-center mb-2">
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-800">
                Contact Us for Bookings
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DIRECT_NUMBERS.map((number, idx) => (
                <div
                  key={number}
                  className="bg-white rounded-lg p-2 sm:p-2.5 border border-slate-200 flex items-center justify-between shadow-xs"
                >
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
                      {idx + 1}. Contact Number
                    </span>
                    <span className="text-sm sm:text-base font-bold text-slate-900 font-mono tracking-wide">
                      {number}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(number)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      copiedNumber === number
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {copiedNumber === number ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {busPhotos.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <Layers className="w-3.5 h-3.5" />
              <span>{busPhotos.length} photos · swipe to browse</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BusViewPage;
