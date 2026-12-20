import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useReducedMotion } from 'framer-motion';
import { Shop } from '../../types';
import { Phone, Clock, Star, ShieldCheck, Wrench, Sprout, Crosshair } from 'lucide-react';
import { shouldAnimate } from '../../utils/animationConfig';
import { useLanguage } from '../../context/LanguageContext';

// Custom Leaflet DivIcon factories
const createCustomIcon = (color: string) => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        border: 2px solid white;
        box-shadow: 0 4px 10px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="
          width: 10px;
          height: 10px;
          background-color: white;
          border-radius: 50%;
          transform: rotate(45deg);
        "></div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};

const farmIcon = createCustomIcon('#15803d'); // Green for Farm
const shopIcon = createCustomIcon('#0284c7'); // Blue for Shops
const machineryIcon = createCustomIcon('#d97706'); // Amber for Machinery
const labIcon = createCustomIcon('#7c3aed'); // Purple for Soil Lab

interface MapRecenterControllerProps {
  centerLat: number;
  centerLng: number;
  animate: boolean;
  onMapReady: (map: L.Map) => void;
  onViewChange?: (lat: number, lng: number) => void;
}

const MapRecenterController: React.FC<MapRecenterControllerProps> = ({
  centerLat,
  centerLng,
  animate,
  onMapReady,
  onViewChange,
}) => {
  const map = useMap();
  const prevCenterRef = useRef<[number, number] | null>(null);

  useEffect(() => {
    onMapReady(map);
  }, [map, onMapReady]);

  useEffect(() => {
    if (!Number.isFinite(centerLat) || !Number.isFinite(centerLng)) return;
    const prev = prevCenterRef.current;
    if (
      !prev ||
      Math.abs(prev[0] - centerLat) > 1e-6 ||
      Math.abs(prev[1] - centerLng) > 1e-6
    ) {
      map.setView([centerLat, centerLng], map.getZoom(), { animate });
      prevCenterRef.current = [centerLat, centerLng];
      onViewChange?.(centerLat, centerLng);
    }
  }, [map, centerLat, centerLng, animate, onViewChange]);

  useEffect(() => {
    if (!onViewChange) return;
    const handleMoveEnd = () => {
      const c = map.getCenter();
      onViewChange(c.lat, c.lng);
    };
    map.on('moveend', handleMoveEnd);
    return () => {
      map.off('moveend', handleMoveEnd);
    };
  }, [map, onViewChange]);

  return null;
};

interface AgriMapProps {
  centerLat?: number;
  centerLng?: number;
  shops?: Shop[];
  farmLat?: number;
  farmLng?: number;
  farmName?: string;
  onSelectShop?: (shop: Shop) => void;
}

export const AgriMap: React.FC<AgriMapProps> = ({
  centerLat = 30.9010,
  centerLng = 75.8573,
  shops = [],
  farmLat = 30.9010,
  farmLng = 75.8573,
  farmName,
  onSelectShop,
}) => {
  const { t } = useLanguage();
  const displayFarmName = farmName || t('machinery.myFarmLocation', 'My Farm Location');
  const [filter, setFilter] = useState<string>('ALL');
  const [viewCenter, setViewCenter] = useState<[number, number]>([centerLat, centerLng]);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const initialCenterRef = useRef<[number, number]>([centerLat, centerLng]);
  const prefersReduced = useReducedMotion();
  const animate = !prefersReduced && shouldAnimate();

  const handleMapReady = useRef((map: L.Map) => {
    mapInstanceRef.current = map;
  }).current;

  const handleViewChange = useRef((lat: number, lng: number) => {
    setViewCenter([lat, lng]);
  }).current;

  const handleRecenter = () => {
    const targetLat = Number.isFinite(farmLat) ? farmLat : centerLat;
    const targetLng = Number.isFinite(farmLng) ? farmLng : centerLng;
    if (mapInstanceRef.current && Number.isFinite(targetLat) && Number.isFinite(targetLng)) {
      mapInstanceRef.current.setView([targetLat, targetLng], mapInstanceRef.current.getZoom(), { animate });
      setViewCenter([targetLat, targetLng]);
    }
  };

  const filteredShops = shops.filter((s) => {
    if (filter === 'ALL') return true;
    const type = s.shop_type.toLowerCase();
    if (filter === 'MACHINERY') return type.includes('machinery') || type.includes('drone');
    if (filter === 'INPUTS') return type.includes('seed') || type.includes('fertilizer');
    if (filter === 'SOIL') return type.includes('soil') || type.includes('clinic');
    return true;
  });

  return (
    <div
      className="w-full h-full min-h-[460px] flex flex-col rounded-3xl overflow-hidden border border-slate-200 shadow-sm bg-white"
      data-map-center={`${viewCenter[0].toFixed(4)},${viewCenter[1].toFixed(4)}`}
    >
      {/* Map Control Toolbar */}
      <div className="p-3 sm:p-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              filter === 'ALL' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t('machinery.allLocations', 'All Locations ({count})', { count: shops.length + 1 })}
          </button>
          <button
            type="button"
            onClick={() => setFilter('MACHINERY')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              filter === 'MACHINERY' ? 'bg-amber-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Wrench className="w-3 h-3" /> {t('machinery.machineryRentalsFilter', 'Machinery & Rentals')}
          </button>
          <button
            type="button"
            onClick={() => setFilter('INPUTS')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              filter === 'INPUTS' ? 'bg-sky-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Sprout className="w-3 h-3" /> {t('machinery.seedsNutrientsFilter', 'Seeds & Nutrients')}
          </button>
          <button
            type="button"
            onClick={() => setFilter('SOIL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
              filter === 'SOIL' ? 'bg-purple-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="w-3 h-3" /> {t('machinery.soilClinicsFilter', 'Soil Clinics')}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-3 text-xs text-slate-500 font-medium">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-700" /> {t('machinery.yourFarm', 'Your Farm')}</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-600" /> {t('machinery.supplyStore', 'Supply Store')}</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> {t('machinery.machineryHub', 'Machinery Hub')}</span>
          </div>
          <button
            type="button"
            onClick={handleRecenter}
            aria-label={t('machinery.centerMapAria', 'Center map on farm')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('machinery.recenter', 'Recenter')}</span>
          </button>
        </div>
      </div>

      {/* Leaflet Map Frame */}
      <div className="flex-1 w-full relative min-h-[400px]">
        <MapContainer
          center={initialCenterRef.current}
          zoom={13}
          scrollWheelZoom={false}
          className="w-full h-full"
        >
          <MapRecenterController
            centerLat={centerLat}
            centerLng={centerLng}
            animate={animate}
            onMapReady={handleMapReady}
            onViewChange={handleViewChange}
          />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Farmer Farm Marker */}
          {Number.isFinite(farmLat) && Number.isFinite(farmLng) && (
            <Marker position={[farmLat, farmLng]} icon={farmIcon}>
              <Popup>
                <div className="p-1 max-w-[200px]">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase bg-emerald-50 px-1.5 py-0.5 rounded">
                    {t('machinery.myFarmFallback', 'My Farm')}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm mt-1">{displayFarmName}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{t('machinery.primaryCoords', 'Primary Farm Coordinates')}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Shop / Hub Markers */}
          {filteredShops.map((shop) => {
            const type = shop.shop_type.toLowerCase();
            let iconToUse = shopIcon;
            if (type.includes('machinery') || type.includes('drone')) {
              iconToUse = machineryIcon;
            } else if (type.includes('soil')) {
              iconToUse = labIcon;
            }

            return (
              <Marker
                key={shop.id}
                position={[shop.latitude, shop.longitude]}
                icon={iconToUse}
              >
                <Popup>
                  <div className="p-1 max-w-[240px] space-y-2">
                    <div>
                      <span className="text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">
                        {shop.shop_type}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">{shop.shop_name}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">{shop.address}</p>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
                      <span className="flex items-center gap-1 font-semibold text-amber-600">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> {shop.rating}
                      </span>
                      {shop.distance_km && (
                        <span className="font-bold text-slate-800">
                          {t('common.kmAway', '{km} km away', { km: shop.distance_km })}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>{shop.opening_hours}</span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={`tel:${shop.contact_phone}`}
                        className="flex-1 inline-flex items-center justify-center gap-1 bg-slate-900 text-white text-xs font-semibold py-1.5 rounded-lg hover:bg-slate-800"
                      >
                        <Phone className="w-3 h-3" /> {t('machinery.call', 'Call')}
                      </a>
                      {onSelectShop && (
                        <button
                          type="button"
                          onClick={() => onSelectShop(shop)}
                          className="flex-1 inline-flex items-center justify-center text-xs font-semibold py-1.5 rounded-lg bg-agri-100 text-agri-800 hover:bg-agri-200"
                        >
                          {t('machinery.viewItems', 'View Items')}
                        </button>
                      )}
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
};
