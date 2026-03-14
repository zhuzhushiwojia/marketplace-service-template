# LinkedIn People & Company Enrichment API

🔗 Professional data enrichment API with x402 micropayment integration.

## Overview

Extract business contacts with current job title, company, industry, location, and skills from LinkedIn public profiles. Also extracts company data: employee count, growth rate, job openings, and technology stack signals.

**B2B data enrichment is a $5B+ market.** This service provides ZoomInfo/Proxycurl-quality data at x402 micropayment prices accessible to any AI agent.

## Endpoints

### GET /api/linkedin/person

Enrich a person's profile from LinkedIn URL.

**Price:** $0.03 USDC

**Parameters:**
- `url` (required) - LinkedIn profile URL (e.g., `linkedin.com/in/username`)

**Example:**
```bash
curl "http://localhost:3000/api/linkedin/person?url=linkedin.com/in/satyanadella" \
  -H "Payment-Signature: <tx_hash>" \
  -H "X-Payment-Network: base"
```

**Response:**
```json
{
  "person": {
    "name": "Satya Nadella",
    "headline": "Chairman and CEO at Microsoft",
    "location": "Redmond, Washington, United States",
    "current_company": {
      "name": "Microsoft",
      "title": "Chairman and CEO",
      "started": "2014-02"
    },
    "previous_companies": [
      {
        "name": "Sun Microsystems",
        "title": "Member of Technical Staff",
        "period": "1990-1992"
      }
    ],
    "education": [
      {
        "school": "University of Chicago Booth School of Business",
        "degree": "MBA"
      }
    ],
    "skills": ["Cloud Computing", "Enterprise Software", "Strategy"],
    "connections": "500+",
    "profile_url": "https://linkedin.com/in/satyanadella",
    "meta": {
      "proxy": {
        "country": "US",
        "type": "mobile"
      }
    }
  },
  "payment": {
    "txHash": "0x...",
    "network": "base",
    "amount": 0.03,
    "settled": true
  }
}
```

### GET /api/linkedin/company

Enrich a company profile from LinkedIn URL.

**Price:** $0.05 USDC

**Parameters:**
- `url` (required) - LinkedIn company URL (e.g., `linkedin.com/company/microsoft`)

**Example:**
```bash
curl "http://localhost:3000/api/linkedin/company?url=linkedin.com/company/microsoft" \
  -H "Payment-Signature: <tx_hash>" \
  -H "X-Payment-Network: base"
```

**Response:**
```json
{
  "company": {
    "name": "Microsoft",
    "description": "Every company has a mission. What's ours? To empower every person and every organization on the planet to achieve more.",
    "industry": "Software Development",
    "headquarters": "Redmond, Washington",
    "employee_count": "221,000",
    "employee_count_range": "10001+",
    "follower_count": "20,000,000",
    "website": "https://www.microsoft.com",
    "specialties": ["Business Software", "Developer Tools", "Cloud Computing"],
    "job_openings": 5432,
    "founded_year": "1975",
    "company_type": "Public Company",
    "company_url": "https://linkedin.com/company/microsoft",
    "meta": {
      "proxy": {
        "country": "US",
        "type": "mobile"
      }
    }
  },
  "payment": {
    "txHash": "0x...",
    "network": "base",
    "amount": 0.05,
    "settled": true
  }
}
```

### GET /api/linkedin/search/people

Search for people by title, location, and industry.

**Price:** $0.10 USDC

**Parameters:**
- `title` (required) - Job title to search for
- `location` (optional) - Location filter
- `industry` (optional) - Industry filter
- `limit` (optional, default: 10, max: 20) - Max results

**Example:**
```bash
curl "http://localhost:3000/api/linkedin/search/people?title=CTO&location=San+Francisco&industry=SaaS" \
  -H "Payment-Signature: <tx_hash>" \
  -H "X-Payment-Network: base"
```

**Response:**
```json
{
  "results": [
    {
      "name": "Jane Smith",
      "headline": "Chief Technology Officer",
      "location": "San Francisco Bay Area",
      "current_company": "TechCorp",
      "profile_url": "https://linkedin.com/in/janesmith"
    }
  ],
  "meta": {
    "proxy": {
      "country": "US",
      "type": "mobile"
    }
  },
  "payment": {
    "txHash": "0x...",
    "network": "base",
    "amount": 0.10,
    "settled": true
  }
}
```

### GET /api/linkedin/company/:id/employees

Find employees at a specific company, optionally filtered by title.

**Price:** $0.10 USDC

**Parameters:**
- `id` (required, in URL path) - LinkedIn company ID
- `title` (optional) - Job title filter
- `limit` (optional, default: 10, max: 20) - Max results

**Example:**
```bash
curl "http://localhost:3000/api/linkedin/company/microsoft/employees?title=engineer" \
  -H "Payment-Signature: <tx_hash>" \
  -H "X-Payment-Network: base"
```

## Pricing

| Endpoint | Price (USDC) |
|----------|--------------|
| Person Profile | $0.03 |
| Company Profile | $0.05 |
| People Search | $0.10 |
| Employee Search | $0.10 |

**Market Comparison:**
- ZoomInfo: $15,000-25,000/year
- Proxycurl: $0.01-0.03/profile
- Apollo.io: $49-99/month
- **This service: $0.03/profile via x402 micropayment**

## Why Mobile Proxies?

LinkedIn has the most aggressive anti-scraping measures of any major platform:

- Actively monitors IP usage patterns
- Enforces strict rate limiting
- Uses advanced device fingerprinting
- Blocks known residential proxy ranges (Bright Data, ProxyEmpire)

**Only real 4G/5G carrier IPs from actual cell towers blend with legitimate LinkedIn mobile app usage.** This service routes all requests through Proxies.sx mobile proxies to ensure reliable access.

## Technical Features

- ✅ Mobile proxy rotation (Proxies.sx)
- ✅ LinkedIn mobile app User-Agent simulation
- ✅ JSON-LD structured data extraction
- ✅ Fallback HTML parsing
- ✅ Rate limiting with exponential backoff
- ✅ Captcha/rate limit detection
- ✅ x402 payment verification
- ✅ Comprehensive error handling

## Testing

### Run Tests
```bash
bun test tests/linkedin-endpoints.test.ts
```

### Run Proof Script
```bash
# Configure your .env first with Proxies.sx credentials
bun run proof:linkedin
```

The proof script demonstrates 10+ consecutive successful profile extractions as required for bounty submission.

## Configuration

Add to your `.env` file:

```env
# Wallet for receiving USDC payments
WALLET_ADDRESS=6eUdVwsPArTxwVqEARYGCh4S2qwW2zCs7jSEDRpxydnv

# Proxies.sx mobile proxy credentials
PROXY_HOST=your.proxy.host
PROXY_HTTP_PORT=port
PROXY_USER=your_username
PROXY_PASS=your_password
PROXY_COUNTRY=US

# Optional: Multiple proxies (semicolon-separated)
# PROXY_LIST=host1:port:user:pass:US;host2:port:user:pass:US
```

## Rate Limiting

To respect LinkedIn's terms and avoid blocking:

- Maximum 20 requests per minute per IP
- Automatic exponential backoff on failures
- 2-4 second delays between profile fetches
- Proxy rotation for high-volume usage

## Error Handling

The API returns appropriate HTTP status codes:

- `200` - Success
- `400` - Invalid parameters (e.g., malformed LinkedIn URL)
- `402` - Payment required or verification failed
- `429` - Rate limit exceeded
- `502` - LinkedIn blocked the request (captcha/rate limit)

## Submission Requirements (Bounty #77)

✅ Live deployment URL  
✅ Real profile data for 10+ LinkedIn profiles  
✅ Company data for 3+ companies  
✅ Search working with filters  
✅ x402 payment flow  
✅ Solana USDC wallet address  

## Use Cases

- **B2B Lead Generation** - Enrich contact lists with current job data
- **Recruiting** - Find candidates by title and company
- **Sales Intelligence** - Research prospects before outreach
- **Market Research** - Analyze company sizes and industries
- **AI Agent Integration** - Programmatic access to professional data

## API Schema

### Person Profile Schema
```typescript
interface LinkedInPerson {
  name: string;
  headline: string;
  location: string;
  current_company?: {
    name: string;
    title: string;
    started?: string; // YYYY-MM
  };
  previous_companies?: Array<{
    name: string;
    title: string;
    period: string;
  }>;
  education?: Array<{
    school: string;
    degree?: string;
  }>;
  skills?: string[];
  connections?: string;
  profile_url: string;
}
```

### Company Profile Schema
```typescript
interface LinkedInCompany {
  name: string;
  description?: string;
  industry?: string;
  headquarters?: string;
  employee_count?: string;
  employee_count_range?: string;
  follower_count?: string;
  website?: string;
  phone?: string;
  specialties?: string[];
  job_openings?: number;
  founded_year?: string;
  company_type?: string;
  company_url: string;
}
```

## License

MIT
