import React from 'react';
import { isSafeVehicleImageUrl } from '../lib/vehicleImage';
import { TacticalSymbolSvg, mapVehicleTypeToTacticalSymbol } from './TacticalSymbolSvg';

interface VehicleVisualProps {
  vehicleType: string;
  symbolType?: string;
  imageUrl?: string;
  badgeText?: string;
  size?: number;
  rotation?: number;
  variant?: 'list' | 'map' | 'preview';
  className?: string;
}

/**
 * Renders a vehicle's custom graphic (when configured) WITHOUT any tactical symbol box.
 * Falls back cleanly to the DIN/DV 102 TacticalSymbolSvg when no custom graphic is stored.
 */
export const VehicleVisual: React.FC<VehicleVisualProps> = ({
  vehicleType,
  symbolType,
  imageUrl,
  badgeText,
  size = 36,
  rotation = 0,
  variant = 'list',
  className = '',
}) => {
  if (isSafeVehicleImageUrl(imageUrl)) {
    const maxW =
      variant === 'preview'
        ? 136
        : variant === 'map'
          ? Math.round(size * 1.75)
          : Math.round(size * 1.6);
    const maxH =
      variant === 'preview'
        ? 78
        : variant === 'map'
          ? Math.round(size * 1.15)
          : Math.round(size * 1.05);

    return (
      <img
        src={imageUrl}
        alt={vehicleType || 'Fahrzeuggrafik'}
        draggable={false}
        className={`block object-contain select-none ${
          variant === 'map'
            ? 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]'
            : 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.55)]'
        } ${className}`}
        style={{
          maxWidth: `${maxW}px`,
          maxHeight: `${maxH}px`,
          width: 'auto',
          height: 'auto',
          transform: rotation ? `rotate(${rotation}deg)` : undefined,
        }}
      />
    );
  }

  return (
    <TacticalSymbolSvg
      symbolType={symbolType || mapVehicleTypeToTacticalSymbol(vehicleType)}
      badgeText={badgeText ?? vehicleType}
      size={size}
      rotation={rotation}
    />
  );
};
