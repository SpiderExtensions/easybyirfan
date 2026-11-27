import { useEffect, useState } from 'react';
import { AlertTriangle, Download, FileText, Printer } from 'lucide-react';
import type { Orientation, PaperSize, ProjectRecord } from '../../types/workspace';
import {
  generateDocxFromPagesText,
  generatePdfFromText,
  parseDocxToHtmlAndText,
  stripHtmlToParagraphs,
  type DocumentPageSetup,
} from '../../utils/documentEngine';
import { extractPdfTextByPage } from '../../utils/pdfEngine';
import { formatBytes, triggerBlobDownload, validateFileSelection } from '../../utils/formatters';
import { FileDropzone } from '../FileDropzone';

type DocMode = 'docx' | 'text-html' | 'pdf-to-docx';

interface DocumentStudioProps {
  initialMode?: string;
  defaultPaperSize: PaperSize;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  onRecordProject: (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export function DocumentStudio({
  initialMode,
  defaultPaperSize,
  onNotify,
  onRecordProject,
}: DocumentStudioProps) {
  const [mode, setMode] = useState<DocMode>(
    initialMode === 'text-html' || initialMode === 'pdf-to-docx' ? initialMode : 'docx'
  );
  const [docName, setDocName] = useState('easy-enterprise-note');
  const [docxHtml, setDocxHtml] = useState('');
  const [docxWarnings, setDocxWarnings] = useState<string[]>([]);
  const [textContent, setTextContent] = useState(
    'Easy Enterprise Document Studio\n\nWrite or paste plain text or HTML here, customize your page setup (A4, A3, Letter, Legal, margins, orientation), and export cleanly to PDF or print directly.'
  );
  const [inputKind, setInputKind] = useState<'txt' | 'html'>('txt');

  const [setup, setSetup] = useState<DocumentPageSetup>({
    paperSize: defaultPaperSize,
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'portrait',
    marginMm: 20,
    fontSizePt: 11,
  });

  useEffect(() => {
    if (initialMode === 'docx' || initialMode === 'text-html' || initialMode === 'pdf-to-docx') {
      setMode(initialMode);
    }
  }, [initialMode]);

  const handleDocxUpload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const v = validateFileSelection(file, ['docx']);
    if (!v.valid) {
      onNotify('error', 'Invalid DOCX', v.error);
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      const res = await parseDocxToHtmlAndText(buf);
      setDocxHtml(res.html);
      setTextContent(res.text);
      setDocxWarnings(res.warnings);
      setDocName(file.name.replace(/\.docx$/i, ''));
      onNotify('success', 'DOCX loaded', `${file.name} (${formatBytes(file.size)})`);
    } catch (err) {
      onNotify('error', 'Failed to read DOCX', (err as Error).message);
    }
  };

  const handleExportPdf = () => {
    const bodyText =
      mode === 'docx'
        ? textContent
        : inputKind === 'html'
          ? stripHtmlToParagraphs(textContent).join('\n')
          : textContent;

    if (!bodyText.trim()) {
      onNotify('warning', 'Empty document', 'Add or upload document text before exporting.');
      return;
    }

    const pdfBytes = generatePdfFromText(bodyText, setup, docName);
    const outName = `${docName || 'document'}.pdf`;
    triggerBlobDownload(new Blob([pdfBytes.slice()], { type: 'application/pdf' }), outName);
    onRecordProject({
      name: outName,
      kind: 'document',
      action: `${mode === 'docx' ? 'DOCX' : inputKind.toUpperCase()} to PDF (${setup.paperSize})`,
      inputFormat: mode === 'docx' ? 'DOCX' : inputKind.toUpperCase(),
      outputFormat: 'PDF',
      sizeBytes: pdfBytes.byteLength,
    });
    onNotify('success', 'PDF exported', `${outName} (${formatBytes(pdfBytes.byteLength)})`);
  };

  const handlePdfToDocx = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const v = validateFileSelection(file, ['pdf']);
    if (!v.valid) {
      onNotify('error', 'Invalid PDF', v.error);
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { pagesText } = await extractPdfTextByPage(bytes);
      const docxBlob = await generateDocxFromPagesText(
        pagesText,
        file.name.replace(/\.pdf$/i, '')
      );
      const outName = file.name.replace(/\.pdf$/i, '.docx');
      triggerBlobDownload(docxBlob, outName);
      onRecordProject({
        name: outName,
        kind: 'document',
        action: 'PDF to DOCX (Text Extraction)',
        inputFormat: 'PDF',
        outputFormat: 'DOCX',
        sizeBytes: docxBlob.size,
      });
      onNotify('success', 'DOCX exported', `${outName} created from ${pagesText.length} page(s).`);
    } catch (err) {
      onNotify('error', 'PDF to DOCX failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            Document Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            View DOCX files, convert TXT/HTML/DOCX to PDF with custom paper setup, or export PDF text to DOCX.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print Document
          </button>
          {mode !== 'pdf-to-docx' && (
            <button
              type="button"
              onClick={handleExportPdf}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export PDF
            </button>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div role="tablist" className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
        {[
          { id: 'docx', label: 'DOCX Viewer & to PDF' },
          { id: 'text-html', label: 'TXT & HTML to PDF' },
          { id: 'pdf-to-docx', label: 'PDF to DOCX' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => setMode(tab.id as DocMode)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              mode === tab.id
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {mode === 'pdf-to-docx' ? (
        <div className="max-w-2xl space-y-4">
          <div className="p-4 rounded-xl border border-amber-300/60 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Formatting Notice:</strong> Browser-based PDF to DOCX extracts text paragraphs page by page. Complex multi-column layouts, embedded fonts, and floating tables cannot be preserved identically. For scanned image PDFs, run OCR first.
            </p>
          </div>
          <FileDropzone
            accept=".pdf,application/pdf"
            label="Upload a text-based PDF to convert to DOCX"
            hint="Extracts page text locally into a downloadable .docx Word document"
            onFiles={handlePdfToDocx}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Document Editor / Viewer */}
          <div className="lg:col-span-8 space-y-4">
            {mode === 'docx' && (
              <div className="space-y-3 no-print">
                <FileDropzone
                  accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  label="Upload a Word (.docx) document"
                  hint="Renders local preview and enables page-setup PDF conversion"
                  onFiles={handleDocxUpload}
                  compact
                />
                <div className="p-3 rounded-xl border border-amber-300/60 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    DOCX to PDF renders extracted document text cleanly using your chosen paper size and margins. Exact Word headers, shapes, or custom fonts may differ from Microsoft Word.
                  </span>
                </div>
              </div>
            )}

            {mode === 'text-html' && (
              <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInputKind('txt')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                      inputKind === 'txt'
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'border border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    Plain Text (.txt)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputKind('html');
                      if (!textContent.includes('<')) {
                        setTextContent(
                          '<h1>Easy Enterprise Report</h1>\n<p>Prepared locally in Document Studio.</p>\n<ul><li>Supports A4, A3, Letter, Legal & Custom</li><li>Configurable page margins</li></ul>'
                        );
                      }
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                      inputKind === 'html'
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'border border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    HTML Markup (.html)
                  </button>
                </div>

                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 cursor-pointer underline underline-offset-4">
                  Load .txt / .html file
                  <input
                    type="file"
                    accept=".txt,.html,.htm,text/plain,text/html"
                    className="sr-only"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const txt = await f.text();
                      setTextContent(txt);
                      setDocName(f.name.replace(/\.(txt|html|htm)$/i, ''));
                      setInputKind(f.name.toLowerCase().endsWith('.html') || f.name.toLowerCase().endsWith('.htm') ? 'html' : 'txt');
                    }}
                  />
                </label>
              </div>
            )}

            {/* Preview / Editor surface */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 print-area">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 no-print">
                <span className="flex items-center gap-1.5 font-medium">
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  {mode === 'docx' ? 'DOCX Document Preview' : 'Document Content Editor'}
                </span>
                <span className="font-mono tabular-nums">
                  {setup.paperSize} · {setup.orientation} · {setup.marginMm}mm margins
                </span>
              </div>

              {mode === 'docx' && docxHtml ? (
                <div
                  className="prose prose-sm dark:prose-invert max-w-none p-4 rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 min-h-[320px] overflow-auto"
                  dangerouslySetInnerHTML={{ __html: docxHtml }}
                />
              ) : (
                <textarea
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  rows={14}
                  aria-label="Document text content"
                  className="w-full p-4 text-sm leading-relaxed rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 font-sans focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-300"
                />
              )}

              {docxWarnings.length > 0 && (
                <p className="text-[11px] text-zinc-500">
                  Conversion notes: {docxWarnings.slice(0, 2).join(' · ')}
                </p>
              )}
            </div>
          </div>

          {/* Page Setup Panel */}
          <div className="lg:col-span-4 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4 h-fit no-print">
            <h2 className="text-sm font-display font-semibold">Document Page Setup</h2>

            <label className="block text-xs font-medium">
              Output Filename
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                className="w-full h-9 px-3 mt-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </label>

            <label className="block text-xs font-medium">
              Paper Size
              <select
                value={setup.paperSize}
                onChange={(e) =>
                  setSetup({ ...setup, paperSize: e.target.value as PaperSize })
                }
                className="w-full h-9 px-3 mt-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="A3">A3 (297 × 420 mm)</option>
                <option value="Letter">US Letter (215.9 × 279.4 mm)</option>
                <option value="Legal">US Legal (215.9 × 355.6 mm)</option>
                <option value="Custom">Custom Dimensions (mm)</option>
              </select>
            </label>

            {setup.paperSize === 'Custom' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-medium">
                  Width (mm)
                  <input
                    type="number"
                    min={50}
                    max={1000}
                    value={setup.customWidthMm}
                    onChange={(e) =>
                      setSetup({ ...setup, customWidthMm: Number(e.target.value) })
                    }
                    className="w-full h-9 px-2.5 mt-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </label>
                <label className="text-xs font-medium">
                  Height (mm)
                  <input
                    type="number"
                    min={50}
                    max={1500}
                    value={setup.customHeightMm}
                    onChange={(e) =>
                      setSetup({ ...setup, customHeightMm: Number(e.target.value) })
                    }
                    className="w-full h-9 px-2.5 mt-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </label>
              </div>
            )}

            <div>
              <span className="block text-xs font-medium mb-1.5">Orientation</span>
              <div className="grid grid-cols-2 gap-2">
                {(['portrait', 'landscape'] as Orientation[]).map((orient) => (
                  <button
                    key={orient}
                    type="button"
                    onClick={() => setSetup({ ...setup, orientation: orient })}
                    className={`py-2 text-xs font-medium rounded-lg border capitalize ${
                      setup.orientation === orient
                        ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                        : 'border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    {orient}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium">
                Margins (mm)
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={setup.marginMm}
                  onChange={(e) => setSetup({ ...setup, marginMm: Number(e.target.value) })}
                  className="w-full h-9 px-2.5 mt-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </label>
              <label className="text-xs font-medium">
                Font Size (pt)
                <input
                  type="number"
                  min={8}
                  max={24}
                  value={setup.fontSizePt}
                  onChange={(e) => setSetup({ ...setup, fontSizePt: Number(e.target.value) })}
                  className="w-full h-9 px-2.5 mt-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
