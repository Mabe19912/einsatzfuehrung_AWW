import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, 'dist');
const indexHtml = path.join(distDir, 'index.html');

const BAM_ORIGIN = 'https://www.dgg.bam.de';
const BAM_BASE = `${BAM_ORIGIN}/dgginfo`;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 Minuten
const MAX_CACHE_ENTRIES = 300;
const FETCH_TIMEOUT_MS = 12000;

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

interface BamSearchItem {
  dggId: string;
  name: string;
  unNumber: string;
  adrClass: string;
  packingGroup: string;
  casNumber: string;
  bamNumber: string;
}

interface BamSearchPayload {
  query: string;
  mode: 'all' | 'dglist';
  allCount: number;
  dglistCount: number;
  results: BamSearchItem[];
  sourceUrl: string;
}

interface BamDangerLabelImage {
  url: string;
  caption: string;
}

interface BamSubstanceDetail {
  dggId: string;
  name: string;
  unNumber: string;
  adrCode: string;
  adrClass: string;
  adrClassDescription: string;
  classificationCode: string;
  classificationDescription: string;
  packingGroup: string;
  packingGroupDescription: string;
  casNumber: string;
  bamNumber: string;
  regulation: string;
  environmentallyHazardous: 'ja' | 'nein' | 'unbekannt';
  environmentallyHazardousText: string;
  tunnelRestrictionCode: string;
  tunnelRestrictionDescription: string;
  dangerLabels: string[];
  dangerLabelImages: BamDangerLabelImage[];
  specialProvisions: string[];
  sourceUrl: string;
  detailUrl: string;
}

const searchCache = new Map<string, CacheEntry<BamSearchPayload>>();
const detailCache = new Map<string, CacheEntry<BamSubstanceDetail>>();

function getFromCache<T>(cache: Map<string, CacheEntry<T>>, key: string): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

function setInCache<T>(cache: Map<string, CacheEntry<T>>, key: string, data: T): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&shy;/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCharCode(n) : '';
    });
}

function stripTagsToText(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCookies(response: globalThis.Response): string {
  const headersWithGetSetCookie = response.headers as unknown as {
    getSetCookie?: () => string[];
  };
  const setCookies =
    typeof headersWithGetSetCookie.getSetCookie === 'function'
      ? headersWithGetSetCookie.getSetCookie()
      : response.headers.get('set-cookie')
        ? [response.headers.get('set-cookie') as string]
        : [];

  return setCookies
    .map((c) => c.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

/**
 * Fetches strictly from BAM DGG-Info origin (https://www.dgg.bam.de),
 * preserving session cookies across same-origin redirects (up to 3 hops).
 */
async function fetchBamHtml(pathWithQuery: string): Promise<string> {
  if (!pathWithQuery.startsWith('/dgginfo/')) {
    throw new Error('Ungültiger Zielpfad');
  }

  let currentUrl = new URL(pathWithQuery, BAM_ORIGIN);
  let cookieHeader = '';

  for (let hop = 0; hop < 4; hop++) {
    if (currentUrl.origin !== BAM_ORIGIN || !currentUrl.pathname.startsWith('/dgginfo')) {
      throw new Error('Unzulässige Weiterleitung blockiert');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'de-DE,de;q=0.9',
          'User-Agent': 'Einsatzfuehrung-Amt-Warnow-West/1.0 (Feuerwehr-Gefahrgutinfo)',
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
      });
      clearTimeout(timer);

      const newCookies = extractCookies(res);
      if (newCookies) {
        cookieHeader = newCookies;
      }

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          throw new Error(`BAM Redirect ohne Ziel (${res.status})`);
        }
        currentUrl = new URL(location, BAM_ORIGIN);
        continue;
      }

      if (!res.ok) {
        throw new Error(`BAM DGG-Info antwortete mit HTTP ${res.status}`);
      }

      return await res.text();
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  throw new Error('Zu viele Weiterleitungen bei BAM DGG-Info');
}

function parseBamSearchHtml(
  html: string,
  query: string,
  mode: 'all' | 'dglist'
): BamSearchPayload {
  const allCountMatch = html.match(/id="allResultsCount"[^>]*>(\d+)</i);
  const dglistCountMatch = html.match(/id="dglistResultsCount"[^>]*>(\d+)</i);

  const tableMatch = html.match(/<table[^>]*id="searchResultTable"[\s\S]*?<\/table>/i);
  const results: BamSearchItem[] = [];
  const seenIds = new Set<string>();

  if (tableMatch) {
    const tbodyMatch = tableMatch[0].match(/<tbody[\s\S]*?<\/tbody>/i);
    const bodyHtml = tbodyMatch ? tbodyMatch[0] : tableMatch[0];
    const rowRegex = /<tr[\s\S]*?<\/tr>/gi;
    let rowMatch: RegExpExecArray | null;

    while ((rowMatch = rowRegex.exec(bodyHtml)) !== null) {
      const row = rowMatch[0];
      const idMatch = row.match(/href="\/dgginfo\/shortinfo\/adr\/([a-z0-9]{4,24})"/i);
      if (!idMatch) continue;
      const dggId = idMatch[1].toLowerCase();
      if (seenIds.has(dggId)) continue;
      seenIds.add(dggId);

      const tdMatches = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (tdMatches.length < 7) continue;

      const linkTextMatch = tdMatches[1].match(
        /<a[^>]*class="icon-shortinfo-link"[^>]*>([\s\S]*?)<\/a>/i
      );
      const name = linkTextMatch
        ? stripTagsToText(linkTextMatch[1])
        : stripTagsToText(tdMatches[1]).replace(/\bDetailinfo\b/g, '').trim();

      const unNumber = stripTagsToText(tdMatches[2]).replace(/[^0-9]/g, '');
      const adrClass = stripTagsToText(tdMatches[3]);
      const packingGroup = stripTagsToText(tdMatches[4]);
      const casNumber = stripTagsToText(tdMatches[5]);
      const bamNumber = stripTagsToText(tdMatches[6]).replace(/[^0-9]/g, '');

      results.push({
        dggId,
        name,
        unNumber,
        adrClass,
        packingGroup,
        casNumber,
        bamNumber,
      });

      if (results.length >= 120) break;
    }
  }

  return {
    query,
    mode,
    allCount: allCountMatch ? Number(allCountMatch[1]) : results.length,
    dglistCount: dglistCountMatch ? Number(dglistCountMatch[1]) : results.length,
    results,
    sourceUrl: `${BAM_BASE}/search/query?value=${encodeURIComponent(query)}&partialWord=true&results=${mode}&lang=de`,
  };
}

function parseBamShortinfoHtml(html: string, dggId: string): BamSubstanceDetail {
  let name = '';
  let unNumber = '';
  let adrCode = '';
  let adrClass = '';
  let adrClassDescription = '';
  let packingGroup = '';
  let packingGroupDescription = '';
  let casNumber = '';
  let bamNumber = '';
  let regulation = 'ADR';
  let specialProvisions: string[] = [];
  const dangerLabelImages: BamDangerLabelImage[] = [];

  // 1. Parse Schema.org JSON-LD block
  const ldJsonMatch = html.match(
    /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i
  );
  if (ldJsonMatch) {
    try {
      const ld = JSON.parse(ldJsonMatch[1]) as {
        name?: string;
        about?: Array<{
          name?: string;
          image?: Array<{ url?: string; caption?: string }>;
          additionalProperty?: Array<{ name?: string; value?: string }>;
        }>;
      };
      const about = ld.about?.[0];
      const rawName = about?.name || ld.name || '';
      name = rawName.replace(/\s*\(Kurzinfo[^)]*\)\s*$/i, '').trim();

      if (Array.isArray(about?.image)) {
        for (const img of about.image) {
          if (
            typeof img.url === 'string' &&
            img.url.startsWith('https://www.dgg.bam.de/dgginfo/image/')
          ) {
            dangerLabelImages.push({
              url: img.url,
              caption: typeof img.caption === 'string' ? img.caption : 'Gefahrzettel',
            });
          }
        }
      }

      if (Array.isArray(about?.additionalProperty)) {
        for (const prop of about.additionalProperty) {
          const val = typeof prop.value === 'string' ? prop.value.trim() : '';
          if (!val) continue;
          if (prop.name === 'Gefahrgutvorschrift') regulation = val;
          if (prop.name === 'BAM-Nummer') bamNumber = val;
          if (prop.name === 'CAS-Nummer') casNumber = val;
          if (prop.name === 'UN-Nummer') unNumber = val.replace(/[^0-9]/g, '');
          if (prop.name === 'Gefahrgutklasse') {
            const m = val.match(/^([^\s(]+)\s*(?:\((.+)\))?$/);
            adrClass = m ? m[1].trim() : val;
            adrClassDescription = m?.[2]?.trim() || '';
          }
          if (prop.name === 'Verpackungsgruppe') {
            const m = val.match(/^([^\s(]+)\s*(?:\((.+)\))?$/);
            packingGroup = m ? m[1].trim() : val;
            packingGroupDescription = m?.[2]?.trim() || '';
          }
          if (prop.name === 'Sondervorschriften') {
            specialProvisions = val
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
          }
        }
      }
    } catch {
      // Fall back to meta & DOM parsing below
    }
  }

  // 2. Meta description fallback for name / UN / Gefahrnummer
  const metaDescMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
  const metaDesc = metaDescMatch ? decodeHtmlEntities(metaDescMatch[1]) : '';
  if (!adrCode) {
    const kemlerFromMeta = metaDesc.match(/Gefahrnummer\s+(X?[0-9]{2,3})/i);
    if (kemlerFromMeta) adrCode = kemlerFromMeta[1].toUpperCase();
  }
  if (!unNumber) {
    const unFromMeta = metaDesc.match(/UN\s*(\d{4})/i);
    if (unFromMeta) unNumber = unFromMeta[1];
  }

  // 3. Orange plate exact alt text (authoritative Kemler number)
  const orangePlateMatch = html.match(
    /alt="Orangefarbene Tafel:\s*Gefahrnummer\s*([^,"]+),\s*UN-Nummer\s*(\d{4})"/i
  );
  if (orangePlateMatch) {
    const parsedKemler = orangePlateMatch[1].trim().toUpperCase();
    if (/^X?[0-9]{2,3}$/.test(parsedKemler)) {
      adrCode = parsedKemler;
    }
    if (!unNumber) {
      unNumber = orangePlateMatch[2];
    }
  }

  // 4. Classification code & description
  let classificationCode = '';
  let classificationDescription = '';
  const classCodeModal = html.match(
    /id="modalClassificationClassificationCodeLabel"[^>]*>([^<]+)<\/h5>[\s\S]*?<div[^>]*class="modal-body[^"]*"[^>]*>([\s\S]*?)<\/div>/i
  );
  if (classCodeModal) {
    classificationCode = stripTagsToText(classCodeModal[1])
      .replace(/^Klassifizierungscode\s*/i, '')
      .trim();
    classificationDescription = stripTagsToText(classCodeModal[2]);
  }

  // 5. Environmentally hazardous flag
  let environmentallyHazardous: 'ja' | 'nein' | 'unbekannt' = 'unbekannt';
  let environmentallyHazardousText = '';
  const envModal = html.match(
    /id="modalClassificationEnvironmentalHazardLabel"[^>]*>([^<]+)<\/h5>[\s\S]*?<div[^>]*class="modal-body[^"]*"[^>]*>([\s\S]*?)<\/div>/i
  );
  if (envModal) {
    const envTitle = stripTagsToText(envModal[1]).toLowerCase();
    if (envTitle.includes('- ja') || envTitle.endsWith(' ja')) {
      environmentallyHazardous = 'ja';
    } else if (envTitle.includes('- nein')) {
      environmentallyHazardous = 'nein';
    }
    environmentallyHazardousText = stripTagsToText(envModal[2]);
  }

  // 6. Tunnel restriction code & description
  let tunnelRestrictionCode = '';
  let tunnelRestrictionDescription = '';
  const tunnelBtn = html.match(/id="modalTunnelRestrictionCodeButton"[^>]*>([^<]+)<\/button>/i);
  if (tunnelBtn) {
    tunnelRestrictionCode = stripTagsToText(tunnelBtn[1]);
  }
  const tunnelModal = html.match(
    /id="modalTunnelRestrictionCodeLabel"[^>]*>[^<]*<\/h5>[\s\S]*?<div[^>]*class="modal-body[^"]*"[^>]*>([\s\S]*?)<\/div>/i
  );
  if (tunnelModal) {
    tunnelRestrictionDescription = stripTagsToText(tunnelModal[1]);
  }

  // 7. Danger Labels
  const dangerLabelMatches = [
    ...html.matchAll(/id="modalLabellingLabel\d+Label"[^>]*>([^<]+)<\/h5>/gi),
  ];
  const dangerLabels = Array.from(
    new Set(
      dangerLabelMatches
        .map((m) => stripTagsToText(m[1]).replace(/^Gefahrzettel\s*/i, '').trim())
        .filter(Boolean)
    )
  );
  if (environmentallyHazardous === 'ja' && !dangerLabels.includes('Umwelt')) {
    dangerLabels.push('Umwelt');
  }
  if (dangerLabels.length === 0 && adrClass) {
    dangerLabels.push(adrClass);
  }

  // Fallback title from <title>
  if (!name) {
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    if (titleMatch) {
      name = stripTagsToText(titleMatch[1])
        .replace(/^UN\s*\d{4}\s*/i, '')
        .replace(/,\s*ADR,\s*Kurzinfo.*$/i, '')
        .trim();
    }
  }

  return {
    dggId,
    name: name || `UN ${unNumber || dggId}`,
    unNumber,
    adrCode,
    adrClass,
    adrClassDescription,
    classificationCode,
    classificationDescription,
    packingGroup,
    packingGroupDescription,
    casNumber,
    bamNumber,
    regulation,
    environmentallyHazardous,
    environmentallyHazardousText,
    tunnelRestrictionCode,
    tunnelRestrictionDescription,
    dangerLabels,
    dangerLabelImages,
    specialProvisions,
    sourceUrl: `${BAM_BASE}/shortinfo/adr/${dggId}`,
    detailUrl: `${BAM_BASE}/detailinfo/adr/${dggId}`,
  };
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  // Live Search Proxy -> BAM Datenbank GEFAHRGUT (DGG-Info)
  app.get('/api/dgg/search', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rawMode = req.query.mode === 'dglist' ? 'dglist' : 'all';

    if (!rawQuery || rawQuery.length < 2 || rawQuery.length > 80) {
      res.status(400).json({
        error: 'Bitte geben Sie mindestens 2 bis maximal 80 Zeichen ein.',
      });
      return;
    }

    // Reject control characters
    if (/[\x00-\x1F\x7F]/.test(rawQuery)) {
      res.status(400).json({ error: 'Ungültige Zeichen im Suchbegriff.' });
      return;
    }

    // Strip optional "UN " prefix when searching a 4-digit UN number
    const normalizedForBam = rawQuery.replace(/^UN\s*(\d{4})$/i, '$1');
    const cacheKey = `${rawMode}:${normalizedForBam.toLowerCase()}`;
    const cached = getFromCache(searchCache, cacheKey);
    if (cached) {
      res.status(200).json({ ...cached, fromCache: true });
      return;
    }

    try {
      const targetPath = `/dgginfo/search/query?value=${encodeURIComponent(
        normalizedForBam
      )}&partialWord=true&results=${rawMode}&lang=de`;
      const html = await fetchBamHtml(targetPath);
      const parsed = parseBamSearchHtml(html, normalizedForBam, rawMode);
      setInCache(searchCache, cacheKey, parsed);
      res.status(200).json({ ...parsed, fromCache: false });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'BAM DGG-Info ist momentan nicht erreichbar.';
      res.status(502).json({ error: msg });
    }
  });

  // Live Substance Detail Proxy -> BAM DGG-Info Kurzinfo (ADR)
  app.get('/api/dgg/substance/:dggId', async (req: Request, res: Response) => {
    const rawId = typeof req.params.dggId === 'string' ? req.params.dggId.trim().toLowerCase() : '';
    if (!/^[a-z0-9]{4,24}$/.test(rawId)) {
      res.status(400).json({ error: 'Ungültige BAM-Stoff-ID.' });
      return;
    }

    const cached = getFromCache(detailCache, rawId);
    if (cached) {
      res.status(200).json({ ...cached, fromCache: true });
      return;
    }

    try {
      const html = await fetchBamHtml(`/dgginfo/shortinfo/adr/${rawId}`);
      const detail = parseBamShortinfoHtml(html, rawId);
      setInCache(detailCache, rawId, detail);
      res.status(200).json({ ...detail, fromCache: false });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Stoffdetails konnten nicht von BAM DGG-Info geladen werden.';
      res.status(502).json({ error: msg });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.get('*', (_req: Request, res: Response) => {
      if (!fs.existsSync(indexHtml)) {
        res.status(503).send('Build nicht gefunden. Bitte zuerst "npm run build" ausführen.');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Einsatzführung Amt Warnow West läuft auf http://0.0.0.0:${port}`);
  });
}

void startServer();
