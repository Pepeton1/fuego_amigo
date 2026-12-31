import React, { useState } from 'react';
import { Flame } from 'lucide-react';

interface BrandLogoProps {
  size?: 'header' | 'tv-hero' | 'tv-lobby' | 'mobile';
  className?: string;
}

const LOGO_SRC = '/assets/aistudio/logo_fuego_amigo_ef7313d0.jpg';

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'tv-hero', className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    if (size === 'header') {
      return (
        <div
          className={`h-9 sm:h-10 aspect-[2.2/1] overflow-hidden rounded-lg border border-amber-500/20 bg-[#101823] shrink-0 ${className}`}
        >
          <img
            src={LOGO_SRC}
            alt="Fuego Amigo"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center scale-[1.75]"
          />
        </div>
      );
    }

    if (size === 'mobile') {
      return (
        <div
          className={`w-56 aspect-[2.1/1] mx-auto mb-3 overflow-hidden rounded-2xl border border-amber-500/25 bg-[#101823] shadow-lg shadow-orange-950/40 ${className}`}
        >
          <img
            src={LOGO_SRC}
            alt="Fuego Amigo"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center scale-[1.55]"
          />
        </div>
      );
    }

    if (size === 'tv-lobby') {
      return (
        <div
          className={`h-16 sm:h-20 lg:h-24 aspect-[2.1/1] mx-auto mb-1.5 overflow-hidden rounded-2xl border border-amber-500/25 bg-[#101823] shadow-[0_0_24px_rgba(249,115,22,0.25)] ${className}`}
        >
          <img
            src={LOGO_SRC}
            alt="Fuego Amigo"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center scale-[1.55]"
          />
        </div>
      );
    }

    // tv-hero
    return (
      <div
        className={`h-20 sm:h-24 lg:h-28 aspect-[2.1/1] mx-auto mb-1.5 overflow-hidden rounded-2xl border border-amber-500/25 bg-[#101823] shadow-[0_0_28px_rgba(249,115,22,0.3)] ${className}`}
      >
        <img
          src={LOGO_SRC}
          alt="Fuego Amigo"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center scale-[1.5]"
        />
      </div>
    );
  }

  // Fallback if image asset cannot be loaded
  if (size === 'header') {
    return (
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-amber-500 via-orange-600 to-red-700 flex items-center justify-center shadow-lg shadow-orange-950/50 border border-amber-400/30">
          <Flame className="w-5 h-5 text-white animate-pulse" />
        </div>
        <span className="font-black text-base sm:text-lg tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-400 to-red-500 uppercase font-serif">
          Fuego Amigo
        </span>
      </div>
    );
  }

  if (size === 'mobile') {
    return (
      <div className="mb-3">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-600 to-red-700 flex items-center justify-center mx-auto shadow-lg shadow-orange-950/50 mb-2 border border-amber-400/40">
          <Flame className="w-8 h-8 text-white animate-pulse" />
        </div>
        <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-400 to-red-500 font-serif uppercase tracking-tight">
          FUEGO AMIGO
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-3 mb-1">
      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-600 to-red-700 flex items-center justify-center shadow-lg shadow-orange-950/60 border border-amber-400/40 shrink-0">
        <Flame className="w-6 h-6 sm:w-7 sm:h-7 text-white animate-pulse" />
      </div>
      <h1 className="text-3xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-400 to-red-600 font-serif tracking-tight drop-shadow-md leading-none">
        FUEGO AMIGO
      </h1>
    </div>
  );
};
