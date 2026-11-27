import React, { useEffect, useRef } from 'react';
import { ShieldCheck } from 'lucide-react';
import KbrLogo from './KbrLogo';
import type { AppUser } from '../types';

const HOME_HERO_VIDEO = `${import.meta.env.BASE_URL}assets/aistudio/kbr_fleet_night.mp4`;
const HOME_HERO_POSTER = `${import.meta.env.BASE_URL}assets/aistudio/kbr_fleet_night_poster.jpg`;

interface HomePageProps {
  currentUser: AppUser | null;
  isActive: boolean;
}

export const HomePage: React.FC<HomePageProps> = ({ currentUser, isActive }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Autoplay the hero only while Home is the visible page. Pausing it in the
  // background keeps returning to Home instant and preserves video state.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;

    if (!isActive) {
      video.pause();
      return;
    }

    const tryPlay = () => {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          /* Autoplay may still be blocked; retry on the next media event. */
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
  }, [isActive]);

  return (
    <div className="flex-1 flex flex-col bg-white">
      <div className="relative w-full flex-1 flex flex-col overflow-hidden bg-white min-h-[600px] sm:min-h-[680px]">
        {/* Auto-playing, looping, muted background video */}
        <video
          ref={videoRef}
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
  );
};

export default HomePage;
