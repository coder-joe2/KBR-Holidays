import React from 'react';
import { Bus, Layers, Plus } from 'lucide-react';
import { BusItem } from './AddBusesPage';

interface TravelsPageProps {
  buses: BusItem[];
  isAdmin: boolean;
  onOpenBus: (bus: BusItem) => void;
  onGoToAddBuses?: () => void;
}

export const TravelsPage: React.FC<TravelsPageProps> = ({
  buses,
  isAdmin,
  onOpenBus,
  onGoToAddBuses,
}) => {
  return (
    <div className="w-full max-w-6xl mx-auto px-4 pt-4 pb-8 sm:pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 border border-blue-200 text-blue-900 rounded-full text-xs font-bold mb-2">
            <Bus className="w-3.5 h-3.5 text-blue-600" />
            <span>KBR Luxury Fleet</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Our Travels Fleet
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Click on any bus to open its own page with all photos and contact numbers.
          </p>
        </div>
      </div>

      {/* Buses Grid */}
      {buses.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-md mx-auto shadow-sm">
          <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <Bus className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 mb-1">
            No Buses in Fleet Yet
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            Buses added by the administrator will be displayed right here.
          </p>
          {isAdmin && (
            <button
              onClick={onGoToAddBuses}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Your First Bus</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {buses.map((bus, index) => {
            const photoCount = bus.photos?.length || 1;
            return (
              <div
                key={bus.id}
                onClick={() => onOpenBus(bus)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onOpenBus(bus);
                  }
                }}
                style={{ animationDelay: `${Math.min(index * 55, 330)}ms` }}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group cursor-pointer kbr-rise-in"
              >
                {/* Bus Photo */}
                <div className="relative h-56 sm:h-64 bg-slate-100 overflow-hidden">
                  <img
                    src={bus.photoUrl}
                    alt={bus.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />

                  {photoCount > 1 && (
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 bg-slate-900/80 backdrop-blur-xs text-white rounded-lg text-xs font-semibold shadow-md">
                      <Layers className="w-3.5 h-3.5" />
                      <span>{photoCount} Photos</span>
                    </div>
                  )}

                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h2 className="text-base sm:text-lg font-bold drop-shadow-md line-clamp-1">
                      {bus.name}
                    </h2>
                    <span className="text-[11px] text-blue-200 font-medium">
                      Click to open bus page
                    </span>
                  </div>
                </div>

                {/* Footer bar */}
                <div className="p-4 flex items-center justify-between gap-2 bg-white">
                  <div className="flex items-center gap-2 text-xs text-slate-700 font-semibold">
                    <Bus className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="line-clamp-1">{bus.name}</span>
                  </div>
                  <span className="text-xs font-bold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                    View &rarr;
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TravelsPage;
