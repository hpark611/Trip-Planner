/**
 * EXTRACTOR — hosted careers-page job listings.
 *
 * Reference implementation of the factory extractor contract (see
 * /factory/template/src/extractors/listing.js for the annotated version). This is the
 * actor the harness, breakage generator and repair loop are proved against.
 *
 * Imports: ONLY the vendored zero-dependency engine. Nothing else, ever.
 */

import { extractList } from '../lib/extract-engine.js';

export const META = {
  slug: 'job-board-scraper',
  target: 'Self-hosted careers / job-board listing pages',
  lastVerified: '2026-07-31',
};

/* ---8<--- FACTORY:CONFIG-START — auto-repair rewrites this block verbatim; JSON only ---8<--- */
export const CONFIG = {
  "version": 1,
  "blockSignals": {
    "selectors": [
      "#challenge-form",
      ".g-recaptcha",
      "#cf-challenge-running"
    ],
    "textPatterns": [
      "access denied",
      "verify you are human",
      "enable javascript and cookies",
      "403 forbidden",
      "unusual traffic"
    ]
  },
  "emptyState": {
    "selectors": [
      ".no-results"
    ],
    "textPatterns": [
      "no roles match",
      "0 open positions"
    ]
  },
  "item": ".job-card",
  "fields": {
    "jobId": {
      "at": ":self",
      "attr": "data-job-id",
      "required": true
    },
    "title": {
      "at": ".job-title",
      "text": true,
      "required": true
    },
    "company": {
      "at": ".job-company",
      "text": true,
      "required": true
    },
    "location": {
      "at": ".job-location",
      "text": true,
      "required": false
    },
    "department": {
      "at": ".job-department",
      "text": true,
      "required": false
    },
    "url": {
      "at": "a.job-link",
      "attr": "href",
      "required": true
    }
  },
  "embedded": {
    "at": "script#__JOB_DATA__",
    "arrayPath": "jobs",
    "joinOn": {
      "itemField": "jobId",
      "jsonKey": "id"
    },
    "fields": {
      "salaryMin": "salary_min",
      "salaryMax": "salary_max",
      "employmentType": "employment_type"
    }
  }
};
/* ---8<--- FACTORY:CONFIG-END ---8<--- */

/** Output contract — must stay in sync with the README "Output" table. */
export const SCHEMA = {
  jobId: { type: 'string', required: true, description: 'Requisition id from the source page' },
  title: { type: 'string', required: true, description: 'Job title' },
  company: { type: 'string', required: true, description: 'Hiring company' },
  location: { type: 'string', required: false, description: 'Primary work location' },
  department: { type: 'string', required: false, description: 'Team / department' },
  url: { type: 'string', required: true, description: 'Absolute URL of the posting' },
  salaryMin: { type: 'number', required: false, description: 'Published salary floor' },
  salaryMax: { type: 'number', required: false, description: 'Published salary ceiling' },
  employmentType: { type: 'string', required: false, description: 'Full-time / Contract / ...' },
};

/**
 * @param {object} doc document adapter (/factory/lib/dom-adapter.js interface)
 * @param {{url?: string, statusCode?: number, scrapedAt?: string}} [ctx]
 * @param {object|null} [configOverride] trial config — used by the repair loop to evaluate
 *        candidate configs in-process before writing anything to disk. Production never
 *        passes this.
 */
export function extract(doc, ctx = {}, configOverride = null) {
  const { items, diagnostics } = extractList(doc, configOverride || CONFIG, ctx);
  const normalized = items.map((item) => ({
    ...item,
    url: absolutize(item.url, ctx.url),
  }));
  return { items: normalized, diagnostics };
}

function absolutize(href, base) {
  if (!href) return null;
  if (/^https?:\/\//i.test(href)) return href;
  if (!base) return href;
  try { return new URL(href, base).toString(); } catch { return href; }
}

export default { META, CONFIG, SCHEMA, extract };
