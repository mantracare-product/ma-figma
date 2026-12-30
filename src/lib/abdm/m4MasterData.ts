/**
 * Mock master data for ABDM M4 (HFR & HPR).
 * All dropdown options and placeholder NHA consent/declaration wordings live here.
 */

export const M4_CONSENT_PLACEHOLDER =
  "[Placeholder for NHA-approved wording] I hereby give my voluntary consent to ABDM / NHA to verify my Aadhaar/identity details for generating and linking my Healthcare Professionals Registry (HPR) / Health Facility Registry (HFR) credentials.";

export const M4_FACILITY_DECLARATION_PLACEHOLDER =
  "[Placeholder for NHA-approved wording] I declare that the facility details, operational status, address proof, and infrastructure counts submitted for HFR registration are true and accurate to the best of my knowledge.";

export const M4_HPR_DECLARATION_PLACEHOLDER =
  "[Placeholder for NHA-approved wording] I declare that my registration, qualification, and employment details submitted to the Healthcare Professionals Registry (HPR) are authentic and verifiable.";

export const M4_STATES: Array<{
  code: string;
  name: string;
  districts: Array<{ name: string; subDistricts: string[] }>;
}> = [
  {
    code: "DL",
    name: "Delhi",
    districts: [
      { name: "New Delhi", subDistricts: ["Chanakyapuri", "Connaught Place", "Vasant Vihar"] },
      { name: "South Delhi", subDistricts: ["Hauz Khas", "Saket", "Defence Colony"] },
    ],
  },
  {
    code: "MH",
    name: "Maharashtra",
    districts: [
      { name: "Mumbai", subDistricts: ["Andheri", "Bandra", "Colaba"] },
      { name: "Pune", subDistricts: ["Haveli", "Pune City", "Mulshi"] },
    ],
  },
  {
    code: "KA",
    name: "Karnataka",
    districts: [
      { name: "Bengaluru Urban", subDistricts: ["Bengaluru North", "Bengaluru South", "Yelahanka"] },
      { name: "Mysuru", subDistricts: ["Mysuru", "Nanjangud"] },
    ],
  },
  {
    code: "TN",
    name: "Tamil Nadu",
    districts: [
      { name: "Chennai", subDistricts: ["Egmore", "Mylapore", "Guindy"] },
      { name: "Coimbatore", subDistricts: ["Coimbatore North", "Coimbatore South"] },
    ],
  },
];

export const M4_OWNERSHIPS = ["Private", "Government", "Public-Private Partnership"] as const;
export const M4_GOV_SUBTYPES = ["Central Government", "State Government", "Local Body"] as const;
export const M4_CENTRAL_SUBTYPES = [
  "Ministry of Health & Family Welfare",
  "Ministry of Defence",
  "Ministry of Railways",
  "Autonomous Central Institute",
] as const;

export const M4_OPERATIONAL_STATUSES = [
  "Functional",
  "Non-Functional",
  "Under Construction",
] as const;

export const M4_WORKING_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const M4_ADDRESS_PROOF_TYPES = [
  "Electricity Bill",
  "Water Bill",
  "Lease / Rent Agreement",
  "Municipal Registration Certificate",
  "Property Tax Receipt",
] as const;

export const M4_SYSTEMS_OF_MEDICINE = [
  "Modern Medicine (Allopathy)",
  "Ayurveda",
  "Homeopathy",
  "Unani",
  "Siddha",
  "Sowa-Rigpa",
  "Naturopathy & Yoga",
  "Dentistry",
] as const;

export const M4_FACILITY_TYPES: Record<string, string[]> = {
  Clinic: ["General Practice / Polyclinic", "Specialist Clinic", "Dental Clinic", "Eye Clinic"],
  Hospital: ["Multi-Specialty Hospital", "Super-Specialty Hospital", "Primary Health Centre", "Community Health Centre"],
  "Diagnostic Centre": ["Pathology Lab", "Radiology & Imaging", "Integrated Diagnostics"],
  Pharmacy: ["Retail Pharmacy", "Hospital Pharmacy"],
};

export const M4_SERVICE_TYPES = [
  "Outpatient (OPD)",
  "Inpatient (IPD)",
  "Day Care",
  "Emergency / Trauma",
  "Teleconsultation",
  "Diagnostics",
] as const;

export const M4_SPECIALITIES = [
  "General Medicine",
  "Ophthalmology",
  "Cardiology",
  "Dentistry",
  "Orthopedics",
  "Pediatrics",
  "Dermatology",
  "Psychiatry",
  "Gynecology & Obstetrics",
  "ENT",
] as const;

export const M4_PROGRAMME_IDS = [
  "AB-PMJAY (Ayushman Bharat)",
  "CGHS",
  "ECHS",
  "NHM (National Health Mission)",
  "RNTCP / NTEP",
] as const;

// HPR Master Data
export const M4_SALUTATIONS = ["Dr.", "Mr.", "Ms.", "Mrs.", "Prof."] as const;
export const M4_NATIONALITIES = ["Indian", "OCI / PIO", "Foreign National"] as const;
export const M4_LANGUAGES = [
  "English",
  "Hindi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Malayalam",
  "Marathi",
  "Bengali",
  "Gujarati",
] as const;

export const M4_PROFESSIONAL_CATEGORIES = [
  "Doctor",
  "Nurse",
  "Pharmacist",
  "Allied & Healthcare Professional",
  "Administrative / Front Desk",
] as const;

export const M4_HPR_ELIGIBLE_CATEGORIES = new Set([
  "Doctor",
  "Nurse",
  "Pharmacist",
]);

export const M4_CATEGORY_TYPES: Record<string, string[]> = {
  Doctor: ["Modern Medicine", "Dental", "Ayurveda", "Homeopathy"],
  Nurse: ["Registered Nurse (RN)", "Registered Midwife (RM)", "ANM"],
  Pharmacist: ["Registered Pharmacist", "Clinical Pharmacist"],
  "Allied & Healthcare Professional": ["Physiotherapist", "Optometrist", "Lab Technician"],
  "Administrative / Front Desk": ["Clinic Coordinator", "Front Desk Staff"],
};

export const M4_COUNCILS = [
  "National Medical Commission (NMC)",
  "Delhi Medical Council",
  "Maharashtra Medical Council",
  "Karnataka Medical Council",
  "Tamil Nadu Medical Council",
  "Dental Council of India",
  "Indian Nursing Council",
  "Pharmacy Council of India",
] as const;

export const M4_DEGREES = [
  "MBBS",
  "MD",
  "MS",
  "BDS",
  "MDS",
  "B.Sc Nursing",
  "M.Sc Nursing",
  "B.Pharm",
  "M.Pharm",
  "D.Pharm",
] as const;

export const M4_COLLEGES = [
  "AIIMS New Delhi",
  "Christian Medical College (CMC), Vellore",
  "Maulana Azad Medical College (MAMC)",
  "King Edward Memorial (KEM) Hospital, Mumbai",
  "St. John's Medical College, Bengaluru",
  "Manipal College of Pharmaceutical Sciences",
] as const;

export const M4_UNIVERSITIES = [
  "University of Delhi",
  "Maharashtra University of Health Sciences (MUHS)",
  "Rajiv Gandhi University of Health Sciences (RGUHS)",
  "The Tamil Nadu Dr. M.G.R. Medical University",
  "Manipal Academy of Higher Education",
] as const;

export const M4_NOT_WORKING_REASONS = [
  "Sabbatical / Study Leave",
  "Retired",
  "Between Roles",
  "Other",
] as const;
