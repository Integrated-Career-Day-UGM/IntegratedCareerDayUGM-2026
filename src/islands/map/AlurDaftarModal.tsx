import { useMapStore } from '../../stores/mapStore';
import PosterGalleryModal from '../../components/map/PosterGalleryModal';
import { registration, registrationPosters } from '../../lib/data';

/**
 * "Cara Daftar" carousel. Lives in its own always-mounted island because the
 * triggers sit in different islands (map controls, Info bento, desktop
 * registration art); the shared store flag lets any of them open it, even
 * before this island hydrates.
 */
export default function AlurDaftarModal() {
  const open = useMapStore((s) => s.alurModalOpen);
  const setOpen = useMapStore((s) => s.setAlurModalOpen);

  if (!open) return null;

  return (
    <PosterGalleryModal
      items={registrationPosters}
      heading=""
      index={0}
      portrait
      showDownload={false}
      actions={[
        { label: registration.ugm.label, href: registration.ugm.url },
        { label: registration.nonUgm.label, href: registration.nonUgm.url },
      ]}
      onClose={() => setOpen(false)}
    />
  );
}
