/**
 * India has no CPT. Claims are priced by a package or procedure name from the hospital's tariff with the
 * insurer or TPA (government schemes like PM-JAY use their own package codes). So these are suggestions for
 * the name only: the clinic types the insurer's package code and the rate itself.
 */
export const INDIA_PROCEDURES: { name: string; category: string }[] = ([
  ["Cataract surgery (phaco + IOL)", "Ophthalmology"],
  ["Glaucoma surgery (trabeculectomy)", "Ophthalmology"],
  ["Retinal laser (photocoagulation)", "Ophthalmology"],
  ["Intravitreal injection", "Ophthalmology"],
  ["Lasik / refractive surgery", "Ophthalmology"],
  ["Appendectomy (laparoscopic)", "Surgery"],
  ["Cholecystectomy (laparoscopic)", "Surgery"],
  ["Hernia repair (inguinal)", "Surgery"],
  ["Haemorrhoidectomy", "Surgery"],
  ["TURP (prostate surgery)", "Surgery"],
  ["Lithotripsy (kidney stone)", "Surgery"],
  ["Hysterectomy", "Gynaecology"],
  ["Normal delivery", "Maternity"],
  ["Caesarean section", "Maternity"],
  ["Total knee replacement", "Orthopaedics"],
  ["Total hip replacement", "Orthopaedics"],
  ["Fracture fixation (ORIF)", "Orthopaedics"],
  ["Arthroscopy (knee)", "Orthopaedics"],
  ["Angiography", "Cardiology"],
  ["Angioplasty (PTCA with stent)", "Cardiology"],
  ["Pacemaker implantation", "Cardiology"],
  ["Haemodialysis session", "Nephrology"],
  ["Chemotherapy cycle", "Oncology"],
  ["Root canal treatment", "Dental"],
  ["Tooth extraction (surgical)", "Dental"],
  ["Day-care procedure", "General"],
  ["In-patient stay (room rent per day)", "General"],
  ["Doctor consultation", "General"],
  ["Investigations (lab and imaging)", "General"],
  ["Medicines and consumables", "General"],
] as [string, string][]).map(([name, category]) => ({ name, category }));
