import type { CategoryDefinition, CategoryId, ToolDefinition } from '../types/workspace';

export const CATEGORIES: CategoryDefinition[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    description: 'Central workspace with quick actions, favorites, and recent projects',
    iconName: 'LayoutGrid',
  },
  {
    id: 'pdf',
    label: 'PDF Tools',
    shortLabel: 'PDF',
    description: 'View, edit, merge, split, compress, sign, protect, and organize PDFs',
    iconName: 'FileText',
  },
  {
    id: 'document',
    label: 'Document Tools',
    shortLabel: 'Docs',
    description: 'View DOCX files and convert TXT, HTML, or DOCX with full page setup',
    iconName: 'FileType2',
  },
  {
    id: 'image',
    label: 'Image & Photo Tools',
    shortLabel: 'Photo',
    description: 'Crop, resize, compress, adjust lighting, add borders, and convert formats',
    iconName: 'Image',
  },
  {
    id: 'passport',
    label: 'Passport & ID Photo Studio',
    shortLabel: 'Passport',
    description: 'Create Bangladesh Passport, NID, Visa, Student ID, and A4 print sheets',
    iconName: 'UserSquare2',
  },
  {
    id: 'ocr',
    label: 'OCR & Text Extraction',
    shortLabel: 'OCR',
    description: 'Extract editable text from images and scanned PDFs locally',
    iconName: 'ScanText',
  },
  {
    id: 'scan',
    label: 'Scan & Enhance',
    shortLabel: 'Scan',
    description: 'Capture from camera, correct perspective, clean shadows, and export PDF',
    iconName: 'Camera',
  },
  {
    id: 'print',
    label: 'Print Center',
    shortLabel: 'Print',
    description: 'Configure paper size, margins, scale, copies, and preview before printing',
    iconName: 'Printer',
  },
  {
    id: 'conversion',
    label: 'File Conversion',
    shortLabel: 'Convert',
    description: 'Convert between PDF, PNG, JPG, WEBP, TXT, HTML, and DOCX formats',
    iconName: 'ArrowLeftRight',
  },
  {
    id: 'batch',
    label: 'Batch Processing',
    shortLabel: 'Batch',
    description: 'Resize, compress, convert, or merge multiple files in one queue',
    iconName: 'Layers',
  },
  {
    id: 'projects',
    label: 'Recent Projects',
    shortLabel: 'Projects',
    description: 'Manage local workspace history, rename items, and export metadata',
    iconName: 'FolderClock',
  },
  {
    id: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    description: 'Theme, paper defaults, DPI, privacy controls, and workspace backup',
    iconName: 'SlidersHorizontal',
  },
];

export const TOOLS_CATALOG: ToolDefinition[] = [
  // Quick Actions + PDF Tools
  {
    id: 'pdf-editor',
    name: 'Edit & View PDF',
    description: 'View pages, search text, annotate, add text, images, and signatures.',
    category: 'pdf',
    studio: 'pdf',
    mode: 'viewer',
    keywords: ['edit pdf', 'pdf viewer', 'annotate', 'sign pdf', 'add text', 'read pdf'],
    iconName: 'FilePenLine',
    isQuickAction: true,
  },
  {
    id: 'pdf-merge',
    name: 'Merge PDF',
    description: 'Combine multiple PDF documents into a single ordered file.',
    category: 'pdf',
    studio: 'pdf',
    mode: 'merge',
    keywords: ['merge pdf', 'combine pdf', 'join pdf'],
    iconName: 'Files',
    isQuickAction: true,
  },
  {
    id: 'pdf-split',
    name: 'Split & Extract PDF',
    description: 'Split by page ranges or extract selected pages into a new PDF.',
    category: 'pdf',
    studio: 'pdf',
    mode: 'organize',
    keywords: ['split pdf', 'extract pages', 'delete pages', 'reorder pdf', 'duplicate'],
    iconName: 'Scissors',
  },
  {
    id: 'pdf-compress',
    name: 'Compress PDF',
    description: 'Optimize structure and reduce PDF file size locally.',
    category: 'pdf',
    studio: 'pdf',
    mode: 'compress',
    keywords: ['compress pdf', 'reduce size', 'optimize pdf', 'shrink pdf'],
    iconName: 'Minimize2',
    isQuickAction: true,
  },
  {
    id: 'pdf-organize',
    name: 'Organize & Rotate Pages',
    description: 'Reorder, rotate, duplicate, delete, resize, crop, or add blank pages.',
    category: 'pdf',
    studio: 'pdf',
    mode: 'organize',
    keywords: ['rotate pdf', 'reorder', 'crop pdf', 'resize pdf', 'blank page'],
    iconName: 'LayoutList',
  },
  {
    id: 'pdf-watermark',
    name: 'Watermark & Page Numbers',
    description: 'Stamp custom diagonal watermarks and sequential page numbers.',
    category: 'pdf',
    studio: 'pdf',
    mode: 'stamp',
    keywords: ['watermark', 'page numbers', 'stamp pdf', 'header', 'footer'],
    iconName: 'Stamp',
  },
  {
    id: 'pdf-protect',
    name: 'Protect & Unlock PDF',
    description: 'Encrypt a PDF with a password or unlock an authorized PDF.',
    category: 'pdf',
    studio: 'pdf',
    mode: 'security',
    keywords: ['password protect', 'encrypt pdf', 'unlock pdf', 'security', 'metadata'],
    iconName: 'Lock',
  },
  {
    id: 'pdf-images',
    name: 'PDF to Images & Back',
    description: 'Export PDF pages as PNG/JPG or assemble images into a PDF.',
    category: 'pdf',
    studio: 'pdf',
    mode: 'images',
    keywords: ['pdf to jpg', 'pdf to png', 'images to pdf', 'render pages'],
    iconName: 'ImagePlus',
  },

  // Document Tools
  {
    id: 'doc-viewer',
    name: 'DOCX Viewer & PDF Export',
    description: 'Open Word DOCX documents, preview formatting, and export to PDF.',
    category: 'document',
    studio: 'document',
    mode: 'docx',
    keywords: ['docx viewer', 'word to pdf', 'docx to pdf', 'document viewer'],
    iconName: 'FileText',
  },
  {
    id: 'doc-writer',
    name: 'Text & HTML to PDF',
    description: 'Convert plain text or HTML markup into formatted PDF documents.',
    category: 'document',
    studio: 'document',
    mode: 'text-html',
    keywords: ['txt to pdf', 'html to pdf', 'text to pdf', 'page setup', 'a4', 'margins'],
    iconName: 'FileCode2',
  },
  {
    id: 'pdf-to-docx',
    name: 'PDF to DOCX',
    description: 'Extract PDF text content into an editable Word DOCX file.',
    category: 'document',
    studio: 'document',
    mode: 'pdf-to-docx',
    keywords: ['pdf to docx', 'pdf to word', 'extract to word'],
    iconName: 'FileOutput',
  },

  // Image & Photo Tools
  {
    id: 'image-resize',
    name: 'Resize & Crop Image',
    description: 'Change dimensions, crop precisely, rotate, flip, and inspect DPI.',
    category: 'image',
    studio: 'image',
    mode: 'transform',
    keywords: ['resize image', 'crop image', 'rotate', 'flip', 'dpi', 'resolution'],
    iconName: 'Crop',
    isQuickAction: true,
  },
  {
    id: 'image-adjust',
    name: 'Enhance & Adjust Photo',
    description: 'Tune brightness, contrast, exposure, sharpness, borders, and text.',
    category: 'image',
    studio: 'image',
    mode: 'adjust',
    keywords: ['brightness', 'contrast', 'saturation', 'sharpness', 'blur', 'grayscale', 'watermark', 'border'],
    iconName: 'Sliders',
  },
  {
    id: 'image-compress',
    name: 'Compress & Convert Image',
    description: 'Compress photos and convert between JPG, PNG, and WEBP.',
    category: 'image',
    studio: 'image',
    mode: 'export',
    keywords: ['compress image', 'jpg to png', 'png to jpg', 'webp', 'image converter'],
    iconName: 'ImageDown',
  },

  // Passport & ID Photo Studio
  {
    id: 'passport-photo',
    name: 'Passport & ID Photo',
    description: 'Create Bangladesh Passport, NID, Visa, Student ID, and A4 print sheets.',
    category: 'passport',
    studio: 'passport',
    mode: 'bd-passport',
    keywords: ['passport photo', 'bangladesh passport', 'nid photo', 'visa photo', 'student id', '4r sheet', 'a4 sheet'],
    iconName: 'UserSquare2',
    isQuickAction: true,
  },

  // OCR & Text Extraction
  {
    id: 'ocr-extract',
    name: 'Extract Text (OCR)',
    description: 'Extract text from photos and scanned PDFs in English or Bengali.',
    category: 'ocr',
    studio: 'ocr',
    mode: 'ocr',
    keywords: ['extract text', 'ocr', 'image to text', 'pdf to text', 'scanned pdf', 'bengali ocr'],
    iconName: 'ScanText',
    isQuickAction: true,
  },

  // Scan & Enhance
  {
    id: 'scan-document',
    name: 'Scan & Enhance Document',
    description: 'Scan via camera or photo with perspective fix, B&W filter, and PDF export.',
    category: 'scan',
    studio: 'scan',
    mode: 'scan',
    keywords: ['scan document', 'camera scan', 'perspective', 'shadow reduction', 'black and white'],
    iconName: 'Camera',
    isQuickAction: true,
  },

  // Print Center
  {
    id: 'print-document',
    name: 'Print Document & Photo',
    description: 'Preview and print PDFs, images, and documents with exact paper setup.',
    category: 'print',
    studio: 'print',
    mode: 'print',
    keywords: ['print pdf', 'print image', 'print document', 'a4', 'a3', 'letter', 'legal', 'copies'],
    iconName: 'Printer',
    isQuickAction: true,
  },

  // File Conversion
  {
    id: 'convert-files',
    name: 'Convert Files',
    description: 'Convert JPG, PNG, WEBP, PDF, TXT, HTML, and DOCX in one place.',
    category: 'conversion',
    studio: 'conversion',
    mode: 'convert',
    keywords: ['convert files', 'jpg to pdf', 'png to pdf', 'webp to pdf', 'pdf to jpg', 'docx to pdf'],
    iconName: 'ArrowLeftRight',
    isQuickAction: true,
  },

  // Batch Processing
  {
    id: 'batch-process',
    name: 'Batch Processing',
    description: 'Process multiple images or PDFs together with per-file status tracking.',
    category: 'batch',
    studio: 'batch',
    mode: 'batch',
    keywords: ['batch resize', 'batch compress', 'batch convert', 'batch merge', 'bulk'],
    iconName: 'Layers',
  },
];

export function filterTools(
  tools: ToolDefinition[],
  query: string,
  category?: CategoryId
): ToolDefinition[] {
  const normalized = query.trim().toLowerCase();
  return tools.filter((tool) => {
    if (category && category !== 'dashboard' && category !== 'projects' && category !== 'settings') {
      if (tool.category !== category) return false;
    }
    if (!normalized) return true;
    const haystack = [tool.name, tool.description, tool.category, ...tool.keywords]
      .join(' ')
      .toLowerCase();
    return normalized.split(/\s+/).every((part) => haystack.includes(part));
  });
}
