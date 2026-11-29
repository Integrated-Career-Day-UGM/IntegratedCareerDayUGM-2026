import { memo, useEffect, useState, type RefObject } from 'react';
import type maplibregl from 'maplibre-gl';
import { CircleHelp, Crosshair } from 'lucide-react';
import ZoomButtons from '../../components/map/ZoomButtons';
import CompassButton from '../../components/map/CompassButton';
import { Tooltip } from '../../components/ui/tooltip';
import { useMapStore } from '../../stores/mapStore';
import { ui } from '../../lib/data';

type MapControlsProps = {
  mapRef: RefObject<maplibregl.Map | null>;
  compassNeedleRef: RefObject<SVGGElement | null>;
  fitHall: () => void;
};

/**
 * Map camera controls. Kept behind `memo` with only stable props (refs and
 * the fit callback) so tooltip/hover and selection renders never reconcile
 * this subtree.
 */
function MapControls({ mapRef, compassNeedleRef, fitHall }: MapControlsProps) {
  // One-shot intro: opens 100ms after the splash is done (mobile only) so it
  // never fights the intro art, then falls back to normal hover.
  const [hintOpen, setHintOpen] = useState(false);
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !window.matchMedia('(max-width: 767px)').matches
    ) {
      return;
    }
    let showTimer = 0;
    let hideTimer = 0;
    const start = () => {
      showTimer = window.setTimeout(() => {
        setHintOpen(true);
        hideTimer = window.setTimeout(() => setHintOpen(false), 4500);
      }, 100);
    };
    const win = window as Window & { __icdSplashDone?: boolean };
    if (win.__icdSplashDone) start();
    else window.addEventListener('icd:splash-done', start, { once: true });
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
      window.removeEventListener('icd:splash-done', start);
    };
  }, []);

  return (
    <div
      data-layout-tune="map-controls"
      className="absolute right-3 z-10 flex origin-bottom-right flex-col items-center gap-2 bottom-[246px] max-md:scale-[0.8] md:bottom-auto md:top-1/2 md:-translate-y-1/2"
    >
      {/* Mobile quick action: registration flow, above the zoom stack. */}
      <Tooltip
        content="Lihat cara daftar disini!"
        side="left"
        sideOffset={10}
        forceOpen={hintOpen ? true : undefined}
        contentClassName="z-[120]"
      >
        <button
          type="button"
          onClick={() => useMapStore.getState().setAlurModalOpen(true)}
          aria-label="Cara daftar"
          className="flex size-11 items-center justify-center rounded-full border border-[#34343a] bg-[#141416] text-white transition-[transform,colors] hover:border-[#4a4a52] active:scale-95 md:hidden"
        >
          <CircleHelp size={18} strokeWidth={1.8} />
        </button>
      </Tooltip>
      <ZoomButtons
        onZoomIn={() => mapRef.current?.zoomIn({ duration: 200 })}
        onZoomOut={() => mapRef.current?.zoomOut({ duration: 200 })}
        zoomInLabel={ui.map.zoomInLabel}
        zoomOutLabel={ui.map.zoomOutLabel}
      />
      <CompassButton
        onClick={() => mapRef.current?.rotateTo(0, { duration: 300 })}
        label={ui.map.compassLabel}
        needleRef={compassNeedleRef}
      />
      <button
        type="button"
        onClick={fitHall}
        aria-label={ui.map.recenterLabel}
        title={ui.map.recenterLabel}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-[#34343a] bg-[#141416] text-white transition-[transform,colors] hover:border-[#4a4a52] active:scale-95 md:h-10 md:w-10"
      >
        <Crosshair size={16} strokeWidth={1.7} />
      </button>
    </div>
  );
}

export default memo(MapControls);
