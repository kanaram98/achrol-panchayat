// Icons named in data (e.g. scheme.icon = "house") resolve through this map.
// Keeping an explicit list keeps the bundle small; unknown names fall back to a dot.
import {
  Ambulance, Archive, Baby, Bath, BookOpen, Bus, Circle, Droplets, FileMinus, Flame, FolderLock,
  GraduationCap, HandHeart, Heart, HeartHandshake, HeartPulse, Hospital, House, IdCard, KeyRound,
  Landmark, Map, Megaphone, Package, PawPrint, School, ScrollText, Shield, Shovel, Siren, Store,
  Tent, Wheat, Zap, type LucideIcon, type LucideProps,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  ambulance: Ambulance, archive: Archive, baby: Baby, bath: Bath, 'book-open': BookOpen, bus: Bus,
  droplets: Droplets, 'file-minus': FileMinus, flame: Flame, 'folder-lock': FolderLock,
  'graduation-cap': GraduationCap, 'hand-heart': HandHeart, heart: Heart, 'heart-handshake': HeartHandshake,
  'heart-pulse': HeartPulse, hospital: Hospital, house: House, 'id-card': IdCard, 'key-round': KeyRound,
  landmark: Landmark, map: Map, megaphone: Megaphone, package: Package, 'paw-print': PawPrint,
  school: School, 'scroll-text': ScrollText, shield: Shield, shovel: Shovel, siren: Siren, store: Store,
  tent: Tent, wheat: Wheat, zap: Zap,
};

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Circle;
  return <C aria-hidden {...props} />;
}

/** CSS tone class for an `.ico` tile. */
export const toneClass = (tone: string | undefined) => (tone && tone !== 'green' ? tone : '');
