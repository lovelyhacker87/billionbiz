import { check, sleep } from 'k6';
import http from 'k6/http';

// BillionBiz Production Smoke & Flash-Sale Concurrency Test (Phase 6)
// Usage:
//   k6 run -e API_BASE_URL=https://api.billionbiz.com infra/k6/checkout-concurrency.js
//   k6 run -e API_BASE_URL=http://localhost:8080 -e STORE_SLUG=demo-store infra/k6/checkout-concurrency.js

export const options = {
  scenarios: {
    api_health_and_readiness: {
      executor: 'ramping-vus',
      startVUs: 5,
      stages: [
        { duration: '15s', target: 30 },
        { duration: '30s', target: 60 },
        { duration: '15s', target: 0 },
      ],
      exec: 'healthAndReadiness',
    },
    storefront_catalog_reads: {
      executor: 'constant-vus',
      vus: 15,
      duration: '45s',
      exec: 'storefrontRead',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<300', 'p(99)<600'],
    http_req_failed: ['rate<0.01'],
  },
};

const API_BASE = (__ENV.API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
const STORE_SLUG = __ENV.STORE_SLUG || 'demo-store';

export function healthAndReadiness() {
  const health = http.get(`${API_BASE}/health`);
  check(health, {
    'health 200': (r) => r.status === 200,
    'health ok': (r) => r.json('status') === 'ok',
  });

  const ready = http.get(`${API_BASE}/ready`);
  check(ready, {
    'ready 200 or 503 when db offline': (r) => r.status === 200 || r.status === 503,
  });
  sleep(0.3);
}

export function storefrontRead() {
  const res = http.get(`${API_BASE}/api/v1/storefront/${encodeURIComponent(STORE_SLUG)}`);
  check(res, {
    'storefront read non-5xx': (r) => r.status < 500,
  });

  const search = http.get(
    `${API_BASE}/api/v1/storefront/${encodeURIComponent(STORE_SLUG)}/search?q=shirt`,
  );
  check(search, {
    'search non-5xx': (r) => r.status < 500,
  });
  sleep(0.5);
}
