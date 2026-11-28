"""ACEM Curriculum Framework (FACEM Curriculum 2022) — domains and Medical Expertise subdomains."""

MEDICAL_EXPERTISE = "Medical Expertise"

DOMAINS: list[str] = [
    MEDICAL_EXPERTISE,
    "Prioritisation and Decision Making",
    "Communication",
    "Teamwork and Collaboration",
    "Leadership and Management",
    "Health Advocacy",
    "Scholarship and Teaching",
    "Professionalism",
]

ME_GROUPS: list[dict] = [
    {
        "category": "Foundations of Emergency Medicine",
        "items": ["Anatomy", "Physiology", "Pathology", "Pharmacology"],
    },
    {
        "category": "Principles of Practice",
        "items": [
            "Prehospital Care",
            "Initial Emergency Medicine Care",
            "Resuscitation Medicine",
            "Focused Assessment",
            "Analysis of Investigations",
            "Ultrasound in the Emergency Department",
            "Treatment",
            "Observational Medicine",
            "Documentation and Handover",
            "Patient Disposition",
        ],
    },
    {
        "category": "Clinical Management",
        "items": [
            "Cardiovascular Presentations",
            "Respiratory Presentations",
            "Gastrointestinal Presentations",
            "Neurological Presentations",
            "Ophthalmological Presentations",
            "Otolaryngologic Presentations",
            "Acute Psychiatric and Addiction Related Presentations",
            "Toxicological and Environmental Emergency Presentations",
            "Endocrinological Presentations",
            "Haematological Presentations",
            "Oncological Presentations",
            "Renal and Urogenital Presentations",
            "Rheumatological Presentations",
            "Dermatological Presentations",
            "Infectious Disorders",
            "Immunological Presentations",
            "Obstetric and Gynaecological Presentations",
            "Metabolic Presentations",
            "Orthopaedic Presentations",
            "Trauma",
            "Paediatric Presentations",
            "Geriatric Emergency Medicine",
            "Procedures in Emergency Medicine",
        ],
    },
]

ME_SUBDOMAINS: list[str] = [item for g in ME_GROUPS for item in g["items"]]
CLINICAL_MANAGEMENT: list[str] = ME_GROUPS[2]["items"]
