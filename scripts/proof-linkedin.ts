#!/usr/bin/env bun
/**
 * LinkedIn Enrichment API - Proof Script
 * 
 * Demonstrates 10+ consecutive successful profile extractions
 * for bounty submission #77.
 * 
 * Usage:
 *   bun run proof:linkedin
 * 
 * Requirements:
 *   - PROXY_HOST, PROXY_HTTP_PORT, PROXY_USER, PROXY_PASS set in .env
 *   - Mobile proxies from Proxies.sx
 */

import { 
  fetchLinkedInPerson, 
  fetchLinkedInCompany, 
  searchLinkedInPeople,
  searchCompanyEmployees 
} from './src/scrapers/linkedin-enrichment';

// Test data - Real LinkedIn profiles for demonstration
const TEST_PROFILES = [
  'satyanadella',      // Satya Nadella - Microsoft CEO
  'sundarpichai',      // Sundar Pichai - Google CEO
  'timcook',           // Tim Cook - Apple CEO
  'jeffweiner08',      // Jeff Weiner - LinkedIn Executive Chairman
  'reidhoffman',       // Reid Hoffman - LinkedIn Co-founder
  'elonmusk',          // Elon Musk - Tesla/SpaceX CEO
  'billgates',         // Bill Gates - Microsoft Co-founder
  'markzuckerberg',    // Mark Zuckerberg - Meta CEO
  'sherylsandberg',    // Sheryl Sandberg - Former Meta COO
  'jeffbezos',         // Jeff Bezos - Amazon Founder
  'warrenbuffett',     // Warren Buffett - Berkshire Hathaway
  'richardbranson',    // Richard Branson - Virgin Group
];

const TEST_COMPANIES = [
  'microsoft',
  'google',
  'apple',
  'amazon',
  'meta',
  'tesla-motors',
];

interface TestResult {
  success: boolean;
  type: 'person' | 'company' | 'search' | 'employees';
  identifier: string;
  data?: any;
  error?: string;
  duration: number;
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testPersonProfile(username: string): Promise<TestResult> {
  const start = Date.now();
  try {
    const result = await fetchLinkedInPerson(`https://linkedin.com/in/${username}`);
    const duration = Date.now() - start;
    
    if (result) {
      return {
        success: true,
        type: 'person',
        identifier: username,
        data: {
          name: result.name,
          headline: result.headline,
          location: result.location,
          connections: result.connections,
        },
        duration,
      };
    } else {
      return {
        success: false,
        type: 'person',
        identifier: username,
        error: 'Profile returned null (possibly private or blocked)',
        duration,
      };
    }
  } catch (error: any) {
    return {
      success: false,
      type: 'person',
      identifier: username,
      error: error.message,
      duration: Date.now() - start,
    };
  }
}

async function testCompanyProfile(companyName: string): Promise<TestResult> {
  const start = Date.now();
  try {
    const result = await fetchLinkedInCompany(`https://linkedin.com/company/${companyName}`);
    const duration = Date.now() - start;
    
    if (result) {
      return {
        success: true,
        type: 'company',
        identifier: companyName,
        data: {
          name: result.name,
          industry: result.industry,
          employee_count: result.employee_count,
          headquarters: result.headquarters,
        },
        duration,
      };
    } else {
      return {
        success: false,
        type: 'company',
        identifier: companyName,
        error: 'Company returned null (possibly blocked)',
        duration,
      };
    }
  } catch (error: any) {
    return {
      success: false,
      type: 'company',
      identifier: companyName,
      error: error.message,
      duration: Date.now() - start,
    };
  }
}

async function testPeopleSearch(title: string, location?: string): Promise<TestResult> {
  const start = Date.now();
  try {
    const results = await searchLinkedInPeople(title, location, undefined, 5);
    const duration = Date.now() - start;
    
    return {
      success: results.length > 0,
      type: 'search',
      identifier: `${title}${location ? ` in ${location}` : ''}`,
      data: {
        count: results.length,
        sample: results.slice(0, 2).map(r => r.name),
      },
      duration,
    };
  } catch (error: any) {
    return {
      success: false,
      type: 'search',
      identifier: `${title}${location ? ` in ${location}` : ''}`,
      error: error.message,
      duration: Date.now() - start,
    };
  }
}

async function testEmployeeSearch(companyId: string, title?: string): Promise<TestResult> {
  const start = Date.now();
  try {
    const results = await searchCompanyEmployees(companyId, title, 5);
    const duration = Date.now() - start;
    
    return {
      success: results.length > 0,
      type: 'employees',
      identifier: `${companyId}${title ? ` - ${title}` : ''}`,
      data: {
        count: results.length,
        sample: results.slice(0, 2).map(r => r.name),
      },
      duration,
    };
  } catch (error: any) {
    return {
      success: false,
      type: 'employees',
      identifier: `${companyId}${title ? ` - ${title}` : ''}`,
      error: error.message,
      duration: Date.now() - start,
    };
  }
}

async function runProof(): Promise<void> {
  console.log('🔗 LinkedIn Enrichment API - Proof Script');
  console.log('══════════════════════════════════════════\n');
  
  const results: TestResult[] = [];
  let successCount = 0;
  let failCount = 0;
  
  // Check proxy configuration
  if (!process.env.PROXY_HOST) {
    console.error('❌ Error: PROXY_HOST not configured');
    console.error('Please set up your .env file with Proxies.sx credentials');
    process.exit(1);
  }
  
  console.log(`📡 Using proxy: ${process.env.PROXY_HOST}:${process.env.PROXY_HTTP_PORT}`);
  console.log(`🌍 Proxy country: ${process.env.PROXY_COUNTRY || 'US'}`);
  console.log('');
  
  // Test person profiles (aim for 10+)
  console.log('👤 Testing Person Profiles...');
  console.log('─────────────────────────────────');
  
  for (const username of TEST_PROFILES.slice(0, 12)) {
    console.log(`  Testing: ${username}...`);
    const result = await testPersonProfile(username);
    results.push(result);
    
    if (result.success) {
      console.log(`  ✅ ${result.data.name} - ${result.data.headline?.slice(0, 50)}...`);
      console.log(`     ⏱️  ${result.duration}ms | 📍 ${result.data.location || 'N/A'} | 🔗 ${result.data.connections || 'N/A'}`);
      successCount++;
    } else {
      console.log(`  ❌ Failed: ${result.error}`);
      failCount++;
    }
    
    // Rate limiting - wait between requests
    await sleep(2000 + Math.random() * 2000);
  }
  
  console.log('');
  
  // Test company profiles (aim for 3+)
  console.log('🏢 Testing Company Profiles...');
  console.log('─────────────────────────────────');
  
  for (const company of TEST_COMPANIES) {
    console.log(`  Testing: ${company}...`);
    const result = await testCompanyProfile(company);
    results.push(result);
    
    if (result.success) {
      console.log(`  ✅ ${result.data.name} - ${result.data.industry || 'N/A'}`);
      console.log(`     ⏱️  ${result.duration}ms | 👥 ${result.data.employee_count || 'N/A'} | 📍 ${result.data.headquarters || 'N/A'}`);
      successCount++;
    } else {
      console.log(`  ❌ Failed: ${result.error}`);
      failCount++;
    }
    
    await sleep(2000 + Math.random() * 2000);
  }
  
  console.log('');
  
  // Test people search
  console.log('🔍 Testing People Search...');
  console.log('─────────────────────────────────');
  
  const searchTests = [
    { title: 'Software Engineer', location: 'San Francisco' },
    { title: 'Product Manager', location: 'New York' },
    { title: 'Data Scientist', location: 'Seattle' },
  ];
  
  for (const test of searchTests) {
    console.log(`  Searching: ${test.title} in ${test.location}...`);
    const result = await testPeopleSearch(test.title, test.location);
    results.push(result);
    
    if (result.success) {
      console.log(`  ✅ Found ${result.data.count} profiles`);
      console.log(`     ⏱️  ${result.duration}ms | Sample: ${result.data.sample.join(', ')}`);
      successCount++;
    } else {
      console.log(`  ❌ Failed: ${result.error}`);
      failCount++;
    }
    
    await sleep(1500 + Math.random() * 1500);
  }
  
  console.log('');
  
  // Test employee search
  console.log('👔 Testing Employee Search...');
  console.log('─────────────────────────────────');
  
  const employeeTests = [
    { company: 'microsoft', title: 'engineer' },
    { company: 'google', title: 'product manager' },
  ];
  
  for (const test of employeeTests) {
    console.log(`  Searching: ${test.company} - ${test.title}...`);
    const result = await testEmployeeSearch(test.company, test.title);
    results.push(result);
    
    if (result.success) {
      console.log(`  ✅ Found ${result.data.count} employees`);
      console.log(`     ⏱️  ${result.duration}ms | Sample: ${result.data.sample.join(', ')}`);
      successCount++;
    } else {
      console.log(`  ❌ Failed: ${result.error}`);
      failCount++;
    }
    
    await sleep(1500 + Math.random() * 1500);
  }
  
  console.log('');
  console.log('══════════════════════════════════════════');
  console.log('📊 PROOF SUMMARY');
  console.log('══════════════════════════════════════════');
  console.log(`✅ Successful: ${successCount}`);
  console.log(`❌ Failed: ${failCount}`);
  console.log(`📈 Success Rate: ${((successCount / results.length) * 100).toFixed(1)}%`);
  console.log(`📝 Total Tests: ${results.length}`);
  console.log('');
  
  // Check submission requirements
  const personProfiles = results.filter(r => r.type === 'person' && r.success).length;
  const companyProfiles = results.filter(r => r.type === 'company' && r.success).length;
  const searchTests = results.filter(r => r.type === 'search' && r.success).length;
  
  console.log('📋 SUBMISSION REQUIREMENTS CHECK');
  console.log('─────────────────────────────────');
  console.log(`✅ 10+ Person Profiles: ${personProfiles}/10 ${personProfiles >= 10 ? '✅' : '❌'}`);
  console.log(`✅ 3+ Company Profiles: ${companyProfiles}/3 ${companyProfiles >= 3 ? '✅' : '❌'}`);
  console.log(`✅ Search Working: ${searchTests > 0 ? '✅' : '❌'}`);
  console.log('');
  
  if (personProfiles >= 10 && companyProfiles >= 3 && searchTests > 0) {
    console.log('🎉 ALL REQUIREMENTS MET! Ready for submission.');
  } else {
    console.log('⚠️  Some requirements not met. May need proxy configuration or retry.');
  }
  
  console.log('');
  console.log('💰 PRICING:');
  console.log('   - Person Profile: $0.03 USDC');
  console.log('   - Company Profile: $0.05 USDC');
  console.log('   - Search Query: $0.10 USDC');
  console.log('');
}

// Run the proof
runProof().catch(console.error);
