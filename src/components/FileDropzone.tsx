import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

interface FileDropzoneProps {
  accept: string;
  multiple?: boolean;
  label: string;
  hint: string;
  onFiles: (files: File[]) => void;
  capture?: 'environment' | 'user';
  compact?: boolean;
}

export function FileDropzone({
  accept,
  multiple = false,
  label,
  hint,
  onFiles,
  capture,
  compact = false,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFileList = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onFiles(Array.from(list));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFileList(e.dataTransfer.files);
      }}
      className={`border border-dashed rounded-xl transition-colors text-center ${
        compact ? 'p-4' : 'p-6 sm:p-8'
      } ${
        dragging
          ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-800/70'
          : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-900/50'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        capture={capture}
        className="sr-only"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = '';
        }}
        aria-label={label}
      />
      <div className="flex flex-col items-center justify-center gap-2.5">
        <div className="w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-center text-zinc-700 dark:text-zinc-300">
          <Upload className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{label}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{hint}</p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-1 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500 whitespace-nowrap"
        >
          Browse Files
        </button>
      </div>
    </div>
  );
}
