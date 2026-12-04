import { memo, useEffect, type RefObject } from 'react';
import type maplibregl from 'maplibre-gl';
import { CircleHelp, Crosshair, QrCode } from 'lucide-react';
import ZoomButtons from '../../components/map/ZoomButtons';
import CompassButton from '../../components/map/CompassButton';
import { Tooltip } from '../../components/ui/tooltip';
import { useMapStore } from '../../stores/mapStore';
import { openInfoAt } from '../../lib/map/openInfoAt';
import { startTour, stopTour, useTourStep } from '../../lib/map/tour';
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
  // Discoverability tour: starts once the splash is gone, then hands off to
  // normal hover. Runs on every breakpoint; hidden triggers just skip their
  // step.
  const tourStep = useTourStep();
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const start = () => {
      // A modal owns the screen: wait for it, then tour.
      if (document.documentElement.dataset.icdModal) {
        window.addEventListener('icd:modal-closed', start, { once: true });
        return;
      }
      // Desktop has no visible help button, so its tour starts at Job Matcher.
      const desktop = !window.matchMedia('(max-width: 767px)').matches;
      startTour(desktop ? ['job-matcher', 'qr'] : undefined);
    };
    const halt = () => stopTour();
    window.addEventListener('icd:modal-open', halt);
    const win = window as Window & { __icdSplashDone?: boolean };
    if (win.__icdSplashDone) start();
    else window.addEventListener('icd:splash-done', start, { once: true });
    return () => {
      window.removeEventListener('icd:splash-done', start);
      window.removeEventListener('icd:modal-open', halt);
    };
  }, []);

  return (
    <div
      data-layout-tune="map-controls"
      className="absolute right-3 z-10 flex origin-bottom-right flex-col items-center gap-2 bottom-[246px] max-md:scale-[0.8] md:bottom-auto md:top-1/2 md:-translate-y-1/2"
    >
      {/* Mobile quick action: company QR posters, above the help/zoom stack. */}
      <Tooltip
        content="Lihat QR company disini"
        side="left"
        sideOffset={10}
        forceOpen={tourStep === 'qr'}
        contentClassName="z-[120]"
      >
        <button
          type="button"
          onClick={() => openInfoAt('company-directory')}
          aria-label="Lihat QR company disini"
          className="flex size-11 items-center justify-center rounded-full border border-[#34343a] bg-[#141416] text-white transition-[transform,colors] hover:border-[#4a4a52] active:scale-95 md:hidden"
        >
          <QrCode size={18} strokeWidth={1.8} />
        </button>
      </Tooltip>
      {/* Mobile quick action: registration flow, above the zoom stack. */}
      <Tooltip
        content="Lihat cara daftar disini!"
        side="left"
        sideOffset={10}
        forceOpen={tourStep === 'cara-daftar'}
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
