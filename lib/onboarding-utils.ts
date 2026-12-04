// Utility functions for onboarding data transformation

import { lookupCountry } from '@/lib/geo/countries';

// Map frontend form data to backend-expected format
export function transformOnboardingData(formData: any) {
  // Map career stages from frontend to backend format
  const careerStageMap: { [key: string]: string } = {
    'student': 'Student',
    'entry-level': 'Entry-Level (0-2 years)',
    'mid-career': 'Mid-Career (3-7 years)',
    'senior-executive': 'Senior/Executive (8+ years)'
  };

  // Map education levels from frontend to backend format
  const educationLevelMap: { [key: string]: string } = {
    'high-school': 'High School',
    'undergraduate': 'Undergraduate',
    'graduate': 'Graduate',
    'professional': 'Professional'
  };

  // Map interests from frontend to backend format
  const interestsMap: { [key: string]: string } = {
    'jobs-career-opportunities': 'Jobs & Career Opportunities',
    'scholarships-grants': 'Scholarships & Grants',
    'training-workshops': 'Training & Workshops',
    'networking-events': 'Networking Events',
    'volunteering-community-service': 'Volunteering & Community Service',
    'entrepreneurship-funding': 'Entrepreneurship & Funding',
    'remote-work-digital-skills': 'Remote Work & Digital Skills',
    'research-opportunities': 'Research & Academic Opportunities',
    'international-programs': 'International Exchange Programs'
  };

  // Map industry sectors from frontend to backend format
  const industrySectorsMap: { [key: string]: string } = {
    'technology': 'Technology',
    'creative-arts-media': 'Creative Arts & Media',
    'business-finance': 'Business & Finance',
    'healthcare-sciences': 'Healthcare & Sciences',
    'education-training': 'Education & Training',
    'government-public-service': 'Government & Public Service'
  };

  // Map aspirations from frontend to backend format
  const aspirationsMap: { [key: string]: string } = {
    'access-career-opportunities': 'Access to career opportunities',
    'mentorship-guidance': 'Mentorship & guidance',
    'networking-professional-connections': 'Networking & professional connections',
    'skill-development': 'Skill development',
    'entrepreneurship-support': 'Entrepreneurship support'
  };

  // Normalize the country to one canonical spelling plus its ISO code. Free
  // text used to arrive as "nigeria" / "Nigeria " / "NGA", which filtering and
  // location ranking treated as three different places.
  const country = lookupCountry(formData.country);

  return {
    country: country?.name || formData.country || '',
    countryCode: country?.code,
    // Onboarding asks for the country only now; sent when an older client still has one.
    province: formData.province || undefined,
    city: formData.city || undefined,
    // Only present when the user opted into precise location. Lets the backend
    // rank by real distance rather than by country match alone.
    latitude: typeof formData.latitude === 'number' ? formData.latitude : undefined,
    longitude: typeof formData.longitude === 'number' ? formData.longitude : undefined,
    preferredLanguage: formData.preferredLanguage || undefined,
    careerStage: careerStageMap[formData.careerStage] || formData.careerStage,
    interests: (formData.interests || []).map((interest: string) => 
      interestsMap[interest] || interest
    ),
    industrySectors: (formData.industrySectors || []).map((sector: string) => 
      industrySectorsMap[sector] || sector
    ),
    educationLevel: educationLevelMap[formData.educationLevel] || formData.educationLevel,
    fieldOfStudy: formData.fieldOfStudy || undefined,
    institution: formData.institution || undefined,
    skills: formData.skills || [],
    // Community group tag ids ("community:women"), from their own step.
    communities: Array.isArray(formData.communities) ? formData.communities : [],
    // Collected on its own step now, stored E.164 (dial code + national digits, no trunk zero).
    phoneNumber: formData.phoneNumber || undefined,
    aspirations: (formData.aspirations || []).map((aspiration: string) =>
      aspirationsMap[aspiration] || aspiration
    ),
    // "Where did you hear about UP?" — last step. Only sent from onboarding; the backend keeps
    // the saved answer when other screens save the profile without it.
    heardFrom: formData.heardFrom?.source
      ? {
          source: formData.heardFrom.source,
          link: formData.heardFrom.link || undefined,
          detail: formData.heardFrom.detail || undefined,
        }
      : undefined
  };
}

// Validate required fields before submission
export function validateOnboardingData(data: any): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data.country) errors.push('Country is required');
  if (!data.phoneNumber) errors.push('Phone number is required');
  if (!data.skills || data.skills.length === 0) errors.push('At least one skill is required');
  if (!data.careerStage) errors.push('Career stage is required');
  if (!data.interests || data.interests.length === 0) errors.push('At least one interest is required');
  if (!data.industrySectors || data.industrySectors.length === 0) errors.push('At least one industry sector is required');
  if (!data.educationLevel) errors.push('Education level is required');
  if (!data.aspirations || data.aspirations.length === 0) errors.push('At least one aspiration is required');
  if (!data.heardFrom?.source) errors.push('Where you heard about UP is required');

  return {
    isValid: errors.length === 0,
    errors
  };
}

