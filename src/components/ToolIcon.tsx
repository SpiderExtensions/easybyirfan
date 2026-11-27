import {
  ArrowLeftRight,
  Camera,
  Crop,
  FileCode2,
  FileOutput,
  FilePenLine,
  FileText,
  FileType2,
  Files,
  FolderClock,
  Image,
  ImageDown,
  ImagePlus,
  Layers,
  LayoutGrid,
  LayoutList,
  Lock,
  Minimize2,
  Printer,
  ScanText,
  Scissors,
  Sliders,
  SlidersHorizontal,
  Stamp,
  UserSquare2,
  type LucideProps,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  ArrowLeftRight,
  Camera,
  Crop,
  FileCode2,
  FileOutput,
  FilePenLine,
  FileText,
  FileType2,
  Files,
  FolderClock,
  Image,
  ImageDown,
  ImagePlus,
  Layers,
  LayoutGrid,
  LayoutList,
  Lock,
  Minimize2,
  Printer,
  ScanText,
  Scissors,
  Sliders,
  SlidersHorizontal,
  Stamp,
  UserSquare2,
};

export function ToolIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? FileText;
  return <Icon className={className} aria-hidden="true" />;
}
