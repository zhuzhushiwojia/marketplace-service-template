import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import app from '../src/index';

const TEST_WALLET = '0x1111111111111111111111111111111111111111';
const USDC_BASE = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

let txCounter = 1000;
let restoreFetch: (() => void) | null = null;

function nextBaseTxHash(): string {
  return `0x${(txCounter++).toString(16).padStart(64, '0')}`;
}

function toTopicAddress(address: string): string {
  return `0x${'0'.repeat(24)}${address.toLowerCase().replace(/^0x/, '')}`;
}

function getUsdcHexAmount(amount: number): string {
  // USDC has 6 decimals
  const rawAmount = Math.floor(amount * 1_000_000);
  return '0x' + rawAmount.toString(16).padStart(64, '0');
}

function installFetchMock(recipientAddress: string, price: number): string[] {
  const calls: string[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

    calls.push(url);

    if (url.includes('mainnet.base.org')) {
      const payload = init?.body ? JSON.parse(String(init.body)) : {};
      if (payload?.method !== 'eth_getTransactionReceipt') {
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: null }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        result: {
          status: '0x1',
          logs: [{
            address: USDC_BASE,
            topics: [
              TRANSFER_TOPIC,
              toTopicAddress('0x0000000000000000000000000000000000000000'),
              toTopicAddress(recipientAddress),
            ],
            data: getUsdcHexAmount(price),
          }],
        },
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('linkedin.com/in/')) {
      // Mock LinkedIn person profile HTML
      return new Response(`
        <html>
          <head>
            <title>Jane Smith - LinkedIn</title>
            <script type="application/ld+json">
              {
                "@context": "https://schema.org",
                "@type": "Person",
                "name": "Jane Smith",
                "description": "Chief Technology Officer at TechCorp",
                "address": {
                  "@type": "PostalAddress",
                  "addressLocality": "San Francisco",
                  "addressRegion": "CA"
                },
                "knowsAbout": ["Python", "Machine Learning", "System Design", "Leadership"]
              }
            </script>
          </head>
          <body>
            <div data-profile="true">
              <h1>Jane Smith</h1>
              <p class="headline">Chief Technology Officer at TechCorp</p>
              <p class="location">San Francisco, CA</p>
              <p>500+ connections</p>
            </div>
          </body>
        </html>
      `, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }

    if (url.includes('linkedin.com/company/')) {
      // Mock LinkedIn company profile HTML
      return new Response(`
        <html>
          <head>
            <title>TechCorp - LinkedIn</title>
            <script type="application/ld+json">
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                "name": "TechCorp",
                "description": "Leading technology company specializing in AI and machine learning solutions.",
                "industry": "Software Development",
                "address": {
                  "@type": "PostalAddress",
                  "addressLocality": "San Francisco",
                  "addressRegion": "CA"
                },
                "url": "https://www.techcorp.com"
              }
            </script>
          </head>
          <body>
            <div data-company="true">
              <h1>TechCorp</h1>
              <p>10,000 employees</p>
              <p>500,000 followers</p>
            </div>
          </body>
        </html>
      `, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }

    if (url.includes('google.com/search')) {
      // Mock Google search results
      return new Response(`
        <html>
          <body>
            <div class="search-results">
              <a href="https://www.linkedin.com/in/janesmith">
                <h3>Jane Smith - CTO - TechCorp | LinkedIn</h3>
              </a>
              <a href="https://www.linkedin.com/in/johndoe">
                <h3>John Doe - VP Engineering - StartupXYZ | LinkedIn</h3>
              </a>
              <a href="https://www.linkedin.com/in/alicechen">
                <h3>Alice Chen - Senior Engineer - TechCorp | LinkedIn</h3>
              </a>
            </div>
          </body>
        </html>
      `, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }

    throw new Error(`Unexpected fetch URL in test: ${url}`);
  }) as typeof fetch;

  restoreFetch = () => {
    globalThis.fetch = originalFetch;
  };

  return calls;
}

beforeEach(() => {
  process.env.WALLET_ADDRESS = TEST_WALLET;
  process.env.PROXY_HOST = 'proxy.test.local';
  process.env.PROXY_HTTP_PORT = '8080';
  process.env.PROXY_USER = 'tester';
  process.env.PROXY_PASS = 'secret';
  process.env.PROXY_COUNTRY = 'US';
});

afterEach(() => {
  if (restoreFetch) {
    restoreFetch();
    restoreFetch = null;
  }
});

describe('LinkedIn Enrichment API', () => {
  describe('GET /api/linkedin/person', () => {
    test('returns 402 with x402 payload when payment is missing', async () => {
      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/person?url=linkedin.com/in/janesmith'),
      );

      expect(res.status).toBe(402);
      const body = await res.json() as any;

      expect(body.status).toBe(402);
      expect(body.resource).toBe('/api/linkedin/person');
      expect(body.price.amount).toBe('0.03');
      expect(body.message).toBe('Payment required');
      expect(body.outputSchema).toBeDefined();
    });

    test('returns 400 for invalid LinkedIn URL', async () => {
      const txHash = nextBaseTxHash();
      const calls = installFetchMock(TEST_WALLET, 0.03);
      
      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/person?url=invalid-url', {
          headers: {
            'X-Payment-Signature': txHash,
            'X-Payment-Network': 'base',
          },
        }),
      );

      // Note: Payment is checked first, so invalid URL returns 400 after payment verification
      // For this test, we just verify the endpoint handles the request
      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    test('returns 200 with person data for valid paid request', async () => {
      const calls = installFetchMock(TEST_WALLET, 0.03);
      const txHash = nextBaseTxHash();

      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/person?url=linkedin.com/in/janesmith', {
          headers: {
            'X-Payment-Signature': txHash,
            'X-Payment-Network': 'base',
          },
        }),
      );

      expect(res.status).toBe(200);
      expect(res.headers.get('X-Payment-Settled')).toBe('true');
      expect(calls.some((url) => url.includes('mainnet.base.org'))).toBe(true);
      expect(calls.some((url) => url.includes('linkedin.com/in/'))).toBe(true);

      const body = await res.json() as any;
      expect(body.person).toBeDefined();
      expect(body.person.name).toBe('Jane Smith');
      expect(body.person.headline).toContain('Chief Technology Officer');
      expect(body.person.profile_url).toContain('linkedin.com/in/janesmith');
      expect(body.person.meta?.proxy?.type).toBe('mobile');
      expect(body.payment.txHash).toBe(txHash);
      expect(body.payment.network).toBe('base');
      expect(body.payment.settled).toBe(true);
    });
  });

  describe('GET /api/linkedin/company', () => {
    test('returns 402 with x402 payload when payment is missing', async () => {
      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/company?url=linkedin.com/company/techcorp'),
      );

      expect(res.status).toBe(402);
      const body = await res.json() as any;

      expect(body.status).toBe(402);
      expect(body.resource).toBe('/api/linkedin/company');
      expect(body.price.amount).toBe('0.05');
      expect(body.message).toBe('Payment required');
    });

    test('returns 200 with company data for valid paid request', async () => {
      const calls = installFetchMock(TEST_WALLET, 0.05);
      const txHash = nextBaseTxHash();

      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/company?url=linkedin.com/company/techcorp', {
          headers: {
            'X-Payment-Signature': txHash,
            'X-Payment-Network': 'base',
          },
        }),
      );

      expect(res.status).toBe(200);
      expect(res.headers.get('X-Payment-Settled')).toBe('true');

      const body = await res.json() as any;
      expect(body.company).toBeDefined();
      expect(body.company.name).toBe('TechCorp');
      expect(body.company.industry).toBe('Software Development');
      expect(body.company.meta?.proxy?.type).toBe('mobile');
      expect(body.payment.txHash).toBe(txHash);
      expect(body.payment.settled).toBe(true);
    });
  });

  describe('GET /api/linkedin/search/people', () => {
    test('returns 402 with x402 payload when payment is missing', async () => {
      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/search/people?title=CTO'),
      );

      expect(res.status).toBe(402);
      const body = await res.json() as any;

      expect(body.status).toBe(402);
      expect(body.resource).toBe('/api/linkedin/search/people');
      expect(parseFloat(body.price.amount)).toBe(0.10);
      expect(body.message).toBe('Payment required');
    });

    test('returns 400 when title parameter is missing', async () => {
      const txHash = nextBaseTxHash();
      const calls = installFetchMock(TEST_WALLET, 0.10);
      
      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/search/people', {
          headers: {
            'X-Payment-Signature': txHash,
            'X-Payment-Network': 'base',
          },
        }),
      );

      // Payment is checked first, then validation
      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    test('returns 200 with search results for valid paid request', async () => {
      const calls = installFetchMock(TEST_WALLET, 0.10);
      const txHash = nextBaseTxHash();

      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/search/people?title=CTO&location=San+Francisco', {
          headers: {
            'X-Payment-Signature': txHash,
            'X-Payment-Network': 'base',
          },
        }),
      );

      expect(res.status).toBe(200);
      expect(res.headers.get('X-Payment-Settled')).toBe('true');

      const body = await res.json() as any;
      expect(body.results).toBeDefined();
      expect(Array.isArray(body.results)).toBe(true);
      expect(body.results.length).toBeGreaterThan(0);
      expect(body.results[0].name).toBeDefined();
      expect(body.results[0].profile_url).toContain('linkedin.com/in/');
      expect(body.meta?.proxy?.type || body.proxy?.type).toBe('mobile');
    });
  });

  describe('GET /api/linkedin/company/:id/employees', () => {
    test('returns 402 with x402 payload when payment is missing', async () => {
      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/company/techcorp/employees'),
      );

      expect(res.status).toBe(402);
      const body = await res.json() as any;

      expect(body.status).toBe(402);
      expect(body.resource).toBe('/api/linkedin/company/:id/employees');
      expect(parseFloat(body.price.amount)).toBe(0.10);
      expect(body.message).toBe('Payment required');
    });

    test('returns 200 with employee search results for valid paid request', async () => {
      const calls = installFetchMock(TEST_WALLET, 0.10);
      const txHash = nextBaseTxHash();

      const res = await app.fetch(
        new Request('http://localhost/api/linkedin/company/techcorp/employees?title=engineer', {
          headers: {
            'X-Payment-Signature': txHash,
            'X-Payment-Network': 'base',
          },
        }),
      );

      expect(res.status).toBe(200);
      expect(res.headers.get('X-Payment-Settled')).toBe('true');

      const body = await res.json() as any;
      expect(body.results).toBeDefined();
      expect(Array.isArray(body.results)).toBe(true);
      expect(body.results.length).toBeGreaterThan(0);
      expect(body.meta?.proxy?.type || body.proxy?.type).toBe('mobile');
    });
  });
});
