import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS_CATALOG, filterTools } from '../data/toolsCatalog';
import { formatBytes, parsePageRanges, validateFileSelection } from './formatters';
import {
  calculatePrintSheetLayout,
  convertToMm,
  convertToPixels,
} from './imageEngine';
import {
  createDeviceSession,
  parseAndValidateWorkspaceImport,
  DEFAULT_SETTINGS,
} from './deviceWorkspace';
import { resolvePaperDimensionsMm, stripHtmlToParagraphs } from './documentEngine';

test('filterTools filters across names, descriptions, and keywords', () => {
  const passportMatches = filterTools(TOOLS_CATALOG, 'Passport');
  assert.equal(passportMatches.length, 1);
  assert.equal(passportMatches[0].id, 'passport-photo');

  const mergeMatches = filterTools(TOOLS_CATALOG, 'merge pdf');
  assert.ok(mergeMatches.some((t) => t.id === 'pdf-merge'));

  const categoryMatches = filterTools(TOOLS_CATALOG, '', 'pdf');
  assert.ok(categoryMatches.length >= 6);
  assert.ok(categoryMatches.every((t) => t.category === 'pdf'));
});

test('parsePageRanges parses single pages, ranges, and deduplicates', () => {
  assert.deepEqual(parsePageRanges('1-3, 5, 2', 8), [1, 2, 3, 5]);
  assert.deepEqual(parsePageRanges('', 4), [1, 2, 3, 4]);
  assert.throws(() => parsePageRanges('99', 5), /outside valid range/);
  assert.throws(() => parsePageRanges('abc', 5), /Invalid page number/);
  assert.throws(() => parsePageRanges('1-abc', 5), /Invalid page range/);
});

test('validateFileSelection enforces extension and file size limits', () => {
  const validPdf = { name: 'report.PDF', size: 1024 * 500 } as File;
  assert.equal(validateFileSelection(validPdf, ['pdf']).valid, true);

  const wrongType = { name: 'notes.exe', size: 1024 } as File;
  const wrongRes = validateFileSelection(wrongType, ['pdf']);
  assert.equal(wrongRes.valid, false);
  assert.match(wrongRes.error ?? '', /Unsupported file/);

  const tooBig = { name: 'huge.pdf', size: 200 * 1024 * 1024 } as File;
  assert.equal(validateFileSelection(tooBig, ['pdf'], 100).valid, false);
});

test('formatBytes formats sizes predictably', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(15 * 1024 * 1024), '15 MB');
});

test('unit conversion and passport print sheet layout math at 300 DPI', () => {
  assert.equal(convertToPixels(1, 'in', 300), 300);
  assert.equal(convertToPixels(25.4, 'mm', 300), 300);
  assert.equal(convertToPixels(2.54, 'cm', 300), 300);
  assert.equal(Math.round(convertToMm(300, 'px', 300) * 10) / 10, 25.4);

  // Bangladesh Passport 35x45mm portrait on A4 (210x297mm) with 8mm margins & 4mm gap
  const plan = calculatePrintSheetLayout({
    photoWidth: 35,
    photoHeight: 45,
    unit: 'mm',
    sheetWidthMm: 210,
    sheetHeightMm: 297,
    dpi: 300,
  });
  assert.equal(plan.cols, 5);
  assert.equal(plan.rows, 5);
  assert.equal(plan.maxCapacity, 25);
});

test('documentEngine resolves paper dimensions and strips HTML cleanly', () => {
  const portraitA4 = resolvePaperDimensionsMm({
    paperSize: 'A4',
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'portrait',
    marginMm: 20,
    fontSizePt: 11,
  });
  assert.deepEqual(portraitA4, [210, 297]);

  const landscapeA4 = resolvePaperDimensionsMm({
    paperSize: 'A4',
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'landscape',
    marginMm: 20,
    fontSizePt: 11,
  });
  assert.deepEqual(landscapeA4, [297, 210]);

  const lines = stripHtmlToParagraphs('<h1>Title</h1><p>Hello &amp; Welcome</p>');
  assert.deepEqual(lines.filter(Boolean), ['Title', 'Hello & Welcome']);
});

test('deviceWorkspace creates secure random session and validates workspace import JSON', () => {
  const s1 = createDeviceSession('Office Browser');
  const s2 = createDeviceSession('Office Browser');
  assert.equal(s1.active, true);
  assert.notEqual(s1.deviceId, s2.deviceId);
  assert.notEqual(s1.sessionToken, s2.sessionToken);
  assert.match(s1.recoveryCode, /^EE-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);

  const exported = JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    deviceSession: s1,
    settings: { ...DEFAULT_SETTINGS, theme: 'light' },
    favorites: ['pdf-editor'],
    recentTools: ['pdf-merge'],
    projects: [],
  });
  const imported = parseAndValidateWorkspaceImport(exported);
  assert.equal(imported.settings.theme, 'light');
  assert.equal(imported.deviceSession?.deviceId, s1.deviceId);
  assert.deepEqual(imported.favorites, ['pdf-editor']);

  assert.throws(() => parseAndValidateWorkspaceImport('{bad json'), /Invalid JSON/);
  assert.throws(() => parseAndValidateWorkspaceImport('{"version": 99}'), /Unsupported/);
});
