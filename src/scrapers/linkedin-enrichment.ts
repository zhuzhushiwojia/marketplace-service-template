import { proxyFetch, getProxy } from '../proxy';

// LinkedIn Person Profile Interface
export interface LinkedInPerson {
  name: string;
  headline: string;
  location: string;
  current_company?: {
    name: string;
    title: string;
    started?: string;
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
  meta?: {
    proxy?: {
      ip?: string;
      country?: string;
      carrier?: string;
    };
  };
}

// LinkedIn Company Profile Interface
export interface LinkedInCompany {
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
  meta?: {
    proxy?: {
      ip?: string;
      country?: string;
      carrier?: string;
    };
  };
}

// Search result interface
export interface LinkedInSearchResult {
  name: string;
  headline: string;
  location?: string;
  current_company?: string;
  profile_url: string;
}

// Mobile User-Agent for LinkedIn (mimics LinkedIn mobile app)
const MOBILE_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1 LinkedIn/17.0.1';

// Extract username from LinkedIn URL
function extractUsername(url: string): string | null {
  const match = url.match(/linkedin\.com\/in\/([^\/\?]+)/);
  return match ? match[1] : null;
}

// Extract company name from LinkedIn URL
function extractCompanyName(url: string): string | null {
  const match = url.match(/linkedin\.com\/company\/([^\/\?]+)/);
  return match ? match[1] : null;
}

// Safe HTML text extraction
function extractText(html: string, regex: RegExp): string {
  const match = html.match(regex);
  if (match && match[1]) {
    return match[1]
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return '';
}

// Parse JSON-LD from HTML
function parseJsonLd(html: string): any {
  try {
    const jsonLdMatch = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/);
    if (jsonLdMatch) {
      return JSON.parse(jsonLdMatch[1].replace(/&quot;/g, '"'));
    }
  } catch (e) {
    // Continue with HTML parsing
  }
  return {};
}

// Fetch LinkedIn public profile
export async function fetchLinkedInPerson(url: string): Promise<LinkedInPerson | null> {
  const username = extractUsername(url);
  if (!username) {
    throw new Error('Invalid LinkedIn profile URL');
  }

  try {
    const publicUrl = `https://www.linkedin.com/in/${username}`;
    
    const response = await proxyFetch(publicUrl, {
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent': MOBILE_USER_AGENT,
        'sec-ch-ua': '"Not/A)Brand";v="8", "Chromium";v="126", "Mobile";v="1"',
        'sec-ch-ua-mobile': '?1',
        'sec-ch-ua-platform': '"iOS"',
        'Upgrade-Insecure-Requests': '1',
      },
      timeoutMs: 45_000,
      maxRetries: 3,
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch profile: ${response.status} ${response.statusText}`);
    }

    const html = await response.text();
    
    // Check if LinkedIn blocked us
    if (html.includes('Access to this page has been denied') || 
        html.includes('captcha') ||
        html.includes('Verify you are human')) {
      console.error('LinkedIn blocked the request (captcha/rate limit)');
      return null;
    }

    return parseLinkedInPerson(html, url);
  } catch (error: any) {
    console.error('Error fetching LinkedIn profile:', error.message);
    return null;
  }
}

// Parse LinkedIn person profile from HTML
function parseLinkedInPerson(html: string, profileUrl: string): LinkedInPerson | null {
  try {
    const jsonLd = parseJsonLd(html);

    // Extract name from multiple sources
    const name = jsonLd.name || 
                 extractText(html, /<title>([^<]+)\.?\s*[-|]\s*LinkedIn<\/title>/i) ||
                 extractText(html, /"name":"([^"]+)"/) ||
                 'Unknown';

    // Extract headline
    const headline = jsonLd.description || 
                     extractText(html, /"headline":"([^"]+)"/) ||
                     extractText(html, /<meta name="description" content="([^"]+)"/)?.[1]?.split('.')[0] ||
                     '';

    // Extract location
    const location = jsonLd.address?.addressLocality || 
                     extractText(html, /"addressLocality":"([^"]+)"/) ||
                     extractText(html, /"address":{"@type":"PostalAddress","addressLocality":"([^"]+)"/) ||
                     '';

    // Extract current company from headline
    let current_company: LinkedInPerson['current_company'] = undefined;
    if (headline) {
      const currentMatch = headline.match(/at\s+(.+?)(?:\s*[-•|]|$)/i);
      if (currentMatch) {
        current_company = {
          name: currentMatch[1].trim(),
          title: headline.split(' at ')[0].trim(),
        };
        
        // Try to extract start date
        const dateMatch = html.match(/"startDate":{"month":(\d+),"year":(\d+)}/);
        if (dateMatch) {
          current_company.started = `${dateMatch[2]}-${String(dateMatch[1]).padStart(2, '0')}`;
        }
      }
    }

    // Extract previous companies (simplified parsing)
    const previous_companies: LinkedInPerson['previous_companies'] = [];
    const experienceMatch = html.match(/"experience":\[[\s\S]*?\]/);
    if (experienceMatch) {
      try {
        const expData = JSON.parse(experienceMatch[0].replace(/"experience":/, '[]'));
        if (Array.isArray(expData)) {
          for (const exp of expData) {
            if (exp && typeof exp === 'object' && exp.title && exp.companyName) {
              const period = exp.dateRange || 
                            (exp.startDate ? `${exp.startDate}${exp.endDate ? `-${exp.endDate}` : '-Present'}` : '');
              previous_companies.push({
                name: exp.companyName,
                title: exp.title,
                period: period || 'Unknown',
              });
            }
          }
        }
      } catch (e) {
        // Continue parsing
      }
    }

    // Extract education (simplified parsing)
    const education: LinkedInPerson['education'] = [];
    const educationMatch = html.match(/"education":\[[\s\S]*?\]/);
    if (educationMatch) {
      try {
        const eduData = JSON.parse(educationMatch[0].replace(/"education":/, '[]'));
        if (Array.isArray(eduData)) {
          for (const edu of eduData) {
            if (edu && typeof edu === 'object' && edu.schoolName) {
              education.push({
                school: edu.schoolName,
                degree: edu.degreeName || edu.fieldOfStudy || '',
              });
            }
          }
        }
      } catch (e) {
        // Continue parsing
      }
    }

    // Extract skills
    const skills: string[] = [];
    if (jsonLd.knowsAbout && Array.isArray(jsonLd.knowsAbout)) {
      skills.push(...jsonLd.knowsAbout.slice(0, 15));
    }

    // Extract connections count
    const connections = extractText(html, /(\d+)\+?\s*connections?/i) ||
                       extractText(html, /"connectionCount":(\d+)/) ||
                       '500+';

    return {
      name: name.replace(/\s+/g, ' ').trim(),
      headline: headline.trim(),
      location: location.trim(),
      current_company,
      previous_companies: previous_companies.length > 0 ? previous_companies : undefined,
      education: education.length > 0 ? education : undefined,
      skills: skills.length > 0 ? skills : undefined,
      connections,
      profile_url: profileUrl,
    };
  } catch (error: any) {
    console.error('Error parsing profile:', error.message);
    return null;
  }
}

// Fetch LinkedIn company profile
export async function fetchLinkedInCompany(url: string): Promise<LinkedInCompany | null> {
  const companyName = extractCompanyName(url);
  if (!companyName) {
    throw new Error('Invalid LinkedIn company URL');
  }

  try {
    const publicUrl = `https://www.linkedin.com/company/${companyName}`;
    
    const response = await proxyFetch(publicUrl, {
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent': MOBILE_USER_AGENT,
        'sec-ch-ua': '"Not/A)Brand";v="8", "Chromium";v="126", "Mobile";v="1"',
        'sec-ch-ua-mobile': '?1',
      },
      timeoutMs: 45_000,
      maxRetries: 3,
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch company: ${response.status} ${response.statusText}`);
    }

    const html = await response.text();
    
    // Check if LinkedIn blocked us
    if (html.includes('Access to this page has been denied') || 
        html.includes('captcha')) {
      console.error('LinkedIn blocked the request (captcha/rate limit)');
      return null;
    }

    return parseLinkedInCompany(html, url);
  } catch (error: any) {
    console.error('Error fetching LinkedIn company:', error.message);
    return null;
  }
}

// Parse LinkedIn company from HTML
function parseLinkedInCompany(html: string, companyUrl: string): LinkedInCompany | null {
  try {
    const jsonLd = parseJsonLd(html);

    const name = jsonLd.name ||
                 extractText(html, /<title>([^<]+)\.?\s*[-|]\s*LinkedIn<\/title>/i) ||
                 extractText(html, /"name":"([^"]+)"/) ||
                 'Unknown Company';

    const description = jsonLd.description ||
                        extractText(html, /<meta name="description" content="([^"]+)"/) ||
                        extractText(html, /"description":"([^"]+)"/) ||
                        '';

    const industry = jsonLd.industry ||
                     extractText(html, /"industry":"([^"]+)"/) ||
                     '';

    const headquarters = jsonLd.address?.addressLocality ||
                         extractText(html, /"addressLocality":"([^"]+)"/) ||
                         '';

    // Employee count
    const employee_count = extractText(html, /([\d,]+)\s*employees?/i) ||
                           extractText(html, /"employeeCount":"([^"]+)"/) ||
                           '';

    // Employee range (e.g., "1001-5000 employees")
    const employee_count_range = extractText(html, /(\d+-?\d*)\s*employees?/i) || '';

    // Follower count
    const follower_count = extractText(html, /(\d+)\s*followers?/i) ||
                           extractText(html, /"followerCount":(\d+)/) ||
                           '';

    // Website
    const website = jsonLd.url ||
                    extractText(html, /"website":"([^"]+)"/) ||
                    extractText(html, /companyPageUrl":"([^"]+)"/) ||
                    '';

    // Phone
    const phone = extractText(html, /"telephone":"([^"]+)"/) || '';

    // Specialties
    const specialties: string[] = [];
    const specialtiesMatch = html.match(/"specialties":\[(.*?)\]/);
    if (specialtiesMatch) {
      try {
        const specData = JSON.parse(`[${specialtiesMatch[1]}]`);
        if (Array.isArray(specData)) {
          specialties.push(...specData.slice(0, 20));
        }
      } catch (e) {
        // Fallback
      }
    }

    // Job openings
    const job_openings = parseInt(extractText(html, /(\d+)\s*jobs?/i) || '0') || undefined;

    // Founded year
    const founded_year = extractText(html, /"foundingDate":"(\d{4})/) ||
                         extractText(html, /Founded\s*(\d{4})/i) ||
                         '';

    // Company type
    const company_type = extractText(html, /"companyType":"([^"]+)"/) ||
                         extractText(html, /(Public|Private|Non-profit|Government|Educational)/i) ||
                         '';

    return {
      name: name.replace(/\s+/g, ' ').trim(),
      description: description.slice(0, 1000),
      industry,
      headquarters,
      employee_count,
      employee_count_range,
      follower_count,
      website,
      phone,
      specialties: specialties.length > 0 ? specialties : undefined,
      job_openings,
      founded_year,
      company_type,
      company_url: companyUrl,
    };
  } catch (error: any) {
    console.error('Error parsing company:', error.message);
    return null;
  }
}

// Search LinkedIn people using Google (more reliable than direct LinkedIn search)
export async function searchLinkedInPeople(
  title: string,
  location?: string,
  industry?: string,
  limit: number = 10
): Promise<LinkedInSearchResult[]> {
  try {
    // Build Google search query for LinkedIn profiles
    let query = `site:linkedin.com/in "${title}"`;
    if (location) query += ` "${location}"`;
    if (industry) query += ` "${industry}"`;
    
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=${limit * 2}&hl=en`;
    
    const response = await proxyFetch(searchUrl, {
      headers: {
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent': MOBILE_USER_AGENT,
      },
      timeoutMs: 30_000,
      maxRetries: 2,
    });

    if (!response.ok) {
      throw new Error(`Search failed: ${response.status}`);
    }

    const html = await response.text();
    return parseSearchResults(html, limit);
  } catch (error: any) {
    console.error('Error searching LinkedIn:', error.message);
    return [];
  }
}

// Parse Google search results for LinkedIn profiles
function parseSearchResults(html: string, limit: number): LinkedInSearchResult[] {
  const results: LinkedInSearchResult[] = [];
  
  try {
    // Extract LinkedIn profile URLs from search results
    const linkRegex = /<a[^>]*href="(https?:\/\/[^"]*linkedin\.com\/in\/[^"\/\?]+)[^"]*"[^>]*>/gi;
    const titleRegex = /<h3[^>]*>([^<]*(?:LinkedIn[^<]*)?)<\/h3>/gi;
    
    const links: string[] = [];
    let match;
    
    while ((match = linkRegex.exec(html)) !== null && links.length < limit * 2) {
      const url = match[1].replace('http://', 'https://');
      if (!links.includes(url)) {
        links.push(url);
      }
    }
    
    // Try to extract names/titles from search result snippets
    const snippetRegex = /<div[^>]*class="[^"]*VwiC3b[^"]*"[^>]*>([^<]+)<\/div>/gi;
    const snippets: string[] = [];
    while ((match = snippetRegex.exec(html)) !== null && snippets.length < limit * 2) {
      const text = match[1]
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&#39;/g, "'")
        .trim();
      if (text && text.length > 5 && text.length < 200) {
        snippets.push(text);
      }
    }
    
    for (let i = 0; i < Math.min(links.length, limit); i++) {
      const snippet = snippets[i] || '';
      const nameMatch = snippet.split(' - ')[0] || snippet.split(' | ')[0];
      
      results.push({
        name: nameMatch || `Profile ${i + 1}`,
        headline: snippet.includes(' - ') ? snippet.split(' - ')[1] || '' : '',
        location: '',
        current_company: snippet.match(/at\s+([^-|]+)/i)?.[1]?.trim(),
        profile_url: links[i],
      });
    }
  } catch (error) {
    console.error('Error parsing search results:', error);
  }
  
  return results;
}

// Search employees of a company
export async function searchCompanyEmployees(
  companyId: string,
  titleFilter?: string,
  limit: number = 10
): Promise<LinkedInSearchResult[]> {
  try {
    let query = `site:linkedin.com/in "${companyId}"`;
    if (titleFilter) query += ` "${titleFilter}"`;
    
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=${limit * 2}`;
    
    const response = await proxyFetch(searchUrl, {
      headers: {
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent': MOBILE_USER_AGENT,
      },
      timeoutMs: 30_000,
      maxRetries: 2,
    });

    if (!response.ok) {
      throw new Error(`Employee search failed: ${response.status}`);
    }

    const html = await response.text();
    return parseSearchResults(html, limit);
  } catch (error: any) {
    console.error('Error searching employees:', error.message);
    return [];
  }
}

// Export aliases for service.ts compatibility
export async function scrapeLinkedInPerson(username: string): Promise<LinkedInPerson | null> {
  const url = `https://linkedin.com/in/${username}`;
  return fetchLinkedInPerson(url);
}

export async function scrapeLinkedInCompany(companyName: string): Promise<LinkedInCompany | null> {
  const url = `https://linkedin.com/company/${companyName}`;
  return fetchLinkedInCompany(url);
}

export { searchCompanyEmployees as findCompanyEmployees };
