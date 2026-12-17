import { CapabilityGroup, CAPABILITY_GROUPS, CAPABILITY_INDEX, CAPABILITY_SOURCES, CATEGORY_OVERVIEWS } from './capability-sources';
/**
 * The Capabilities catalog: every technique HEM offers, grouped by category.
 *
 * Each technique gets its own page at /capabilities/<slug>. Techniques with a
 * `detail` entry in capability-details.ts get the full write-up (intro, standards,
 * sample types, materials, HEM equipment, case examples); the rest show their
 * summary until their write-up is added. The categories, their order, item names and
 * pages come from the HEM capabilities folder via scripts/capabilities-import.py.
 *
 * `partner: true` marks a service HEM provides through a partner laboratory.
 * `service` links a technique to the matching page in the Services catalog.
 */

export interface Capability {
  slug: string;
  name: string;
  /** Short label for cards and chips, e.g. "SEM". */
  short: string;
  /** One or two sentences: what the technique tells you. */
  summary: string;
  partner?: boolean;
  /** Slug of the related page under /services, when there is one. */
  service?: string;
}

export interface CapabilityCategory {
  slug: string;
  name: string;
  /** Shown under the category name, e.g. the material classes covered. */
  /** Set when the category belongs to a group such as Frontier materials. */
  group?: string;
  note?: string;
  description: string;
  items: Capability[];
}

/** Card label, Services link and partner flag for each capability (names and order come from site.js). */
const ITEM_META: Record<string, { short: string; service?: string; partner?: boolean }> = {
  "sem": {
    "short": "SEM",
    "service": "sem"
  },
  "eds": {
    "short": "EDS",
    "service": "eds"
  },
  "sputter-coating": {
    "short": "Sputter coating",
    "service": "gold-sputtering"
  },
  "tem-hrtem": {
    "short": "FIB-SEM / TEM"
  },
  "ebsd": {
    "short": "EBSD"
  },
  "afm": {
    "short": "AFM",
    "partner": true
  },
  "optical-3d-microscopy": {
    "short": "Optical / 3D"
  },
  "fluorescence-microscopy": {
    "short": "Fluorescence"
  },
  "confocal-microscopy": {
    "short": "Confocal"
  },
  "ftir": {
    "short": "FTIR",
    "service": "micro-ftir"
  },
  "raman": {
    "short": "Raman"
  },
  "nmr": {
    "short": "NMR"
  },
  "xps": {
    "short": "XPS / ESCA"
  },
  "fluorescence-spectrometry": {
    "short": "Fluorescence"
  },
  "xrd": {
    "short": "XRD",
    "service": "xrd"
  },
  "saxs": {
    "short": "SAXS"
  },
  "xrf": {
    "short": "XRF"
  },
  "xray-radiography": {
    "short": "Radiography"
  },
  "ct-microct": {
    "short": "CT / µCT"
  },
  "blue-light-3d-scanning": {
    "short": "3D scanning"
  },
  "gc-ms": {
    "short": "GC-MS"
  },
  "pyrolysis-gc-ms": {
    "short": "Py-GC-MS"
  },
  "hplc": {
    "short": "HPLC"
  },
  "lc-ms": {
    "short": "LC-MS"
  },
  "gpc": {
    "short": "GPC"
  },
  "ht-gpc": {
    "short": "HT-GPC"
  },
  "maldi-tof": {
    "short": "MALDI-TOF"
  },
  "rohs-reach": {
    "short": "RoHS / REACH",
    "partner": true
  },
  "pfas": {
    "short": "PFAS",
    "partner": true
  },
  "tof-sims": {
    "short": "TOF-SIMS"
  },
  "gd-ms": {
    "short": "GD-MS"
  },
  "metallography": {
    "short": "Metallography",
    "service": "metallography"
  },
  "hardness-metals": {
    "short": "Hardness",
    "service": "microhardness"
  },
  "charpy": {
    "short": "Charpy"
  },
  "tensile-metals": {
    "short": "Tensile"
  },
  "microbiological-mic": {
    "short": "MIC / DNA",
    "partner": true
  },
  "icp-oes": {
    "short": "ICP-OES"
  },
  "icp-ms": {
    "short": "ICP-MS"
  },
  "ion-chromatography": {
    "short": "IC"
  },
  "chons-leco": {
    "short": "CHONS"
  },
  "toc": {
    "short": "TOC"
  },
  "spark-oes": {
    "short": "Spark OES"
  },
  "libs": {
    "short": "LIBS"
  },
  "aas": {
    "short": "AAS"
  },
  "deposits": {
    "short": "Deposits"
  },
  "tga": {
    "short": "TGA"
  },
  "tga-ms": {
    "short": "TGA-MS"
  },
  "dsc": {
    "short": "DSC"
  },
  "bet": {
    "short": "BET"
  },
  "mercury-porosimetry": {
    "short": "Hg porosimetry"
  },
  "phase-analysis": {
    "short": "Phase analysis",
    "service": "microstructural-analysis"
  },
  "sem-image-psd": {
    "short": "SEM PSD",
    "service": "particle-analysis"
  },
  "sem-eds-particle": {
    "short": "SEM-EDS particles",
    "service": "particle-analysis"
  },
  "laser-psd": {
    "short": "Laser PSD"
  },
  "static-image-laser": {
    "short": "Static imaging"
  },
  "dynamic-image-laser": {
    "short": "Dynamic imaging"
  },
  "shore-hardness": {
    "short": "Shore hardness"
  },
  "polymer-mechanical": {
    "short": "Mechanical"
  },
  "dma": {
    "short": "DMA"
  },
  "metallurgical-failure-analysis": {
    "short": "Metallurgical FA",
    "service": "failure-analysis"
  },
  "polymer-failure-analysis": {
    "short": "Polymer FA"
  },
  "corrosion-analysis": {
    "short": "Corrosion",
    "service": "corrosion"
  },
  "coating-analysis": {
    "short": "Coatings",
    "service": "coatings"
  },
  "drilling-cutters": {
    "short": "PDC cutters",
    "service": "pdc-analysis"
  },
  "contaminant-analysis": {
    "short": "Contaminants",
    "service": "contamination"
  },
  "geological-core-analysis": {
    "short": "Core analysis",
    "service": "core-samples"
  },
  "forensic-litigation": {
    "short": "Forensic"
  },
  "quality-investigations": {
    "short": "Quality"
  },
  "biomass-feedstock": {
    "short": "Biomass"
  },
  "bio-oil": {
    "short": "Bio-oil"
  },
  "biodiesel": {
    "short": "Biodiesel"
  },
  "saf": {
    "short": "SAF"
  },
  "biofuel-deposits": {
    "short": "Fuel stability"
  },
  "battery-cathode": {
    "short": "Cathode"
  },
  "battery-anode": {
    "short": "Anode"
  },
  "battery-electrolyte": {
    "short": "Electrolyte"
  },
  "battery-separators": {
    "short": "Separators"
  },
  "battery-teardown": {
    "short": "Cell teardown"
  },
  "battery-lithium-recycling": {
    "short": "Lithium / recycling"
  },
  "semi-contamination": {
    "short": "Contamination"
  },
  "semi-thin-films": {
    "short": "Thin films"
  },
  "semi-failure-analysis": {
    "short": "Device FA"
  },
  "semi-process-chemicals": {
    "short": "Process chemicals"
  },
  "semi-packaging": {
    "short": "Packaging"
  },
  "semi-equipment-parts": {
    "short": "Equipment parts"
  }
};

/** Extra text for categories; without a description here, the category overview's first sentence is used. */
const CATEGORY_META: Record<string, { note?: string; description?: string }> = {
  "microscopy-microanalysis": {
    "description": "Seeing structure from the millimeter to the atomic scale, and measuring the chemistry of what you see."
  },
  "molecular-spectroscopy": {
    "description": "Identifying compounds, functional groups and surface chemistry: the organic and chemical-state answers that elemental analysis cannot give."
  },
  "xray-optical-scanning": {
    "description": "Crystal structure, elemental screening and non-destructive views inside parts and assemblies."
  },
  "chromatography-mass-spectrometry": {
    "description": "Separating mixtures and identifying their components, from volatile organics to polymers, additives and regulated substances."
  },
  "metallurgical-mechanical": {
    "description": "Preparing, examining and testing metals: the microstructure behind the properties, and the properties themselves."
  },
  "elemental-analysis": {
    "description": "Bulk composition, from major alloying elements to trace impurities, in solids, liquids and gases."
  },
  "thermal-physical-chemistry": {
    "description": "How materials respond to heat, and how much surface and pore space they have."
  },
  "particle-phase-analysis": {
    "description": "Size, shape, composition and phase of particles and powders, measured particle by particle or as a distribution."
  },
  "polymers-composites": {
    "note": "Thermoplastics, thermosets, resins, elastomers and rubber, laminates and fiber-reinforced plastics",
    "description": "Mechanical and thermomechanical properties of polymer and composite materials."
  },
  "failure-reliability-quality": {
    "description": "Combining techniques to answer the question behind the sample: why it failed, where a contaminant came from, and whether it meets specification."
  }
};

export const CAPABILITY_CATEGORIES: CapabilityCategory[] = CAPABILITY_INDEX.map((c) => ({
  slug: c.slug,
  name: c.name,
  group: c.group ?? undefined,
  note: CATEGORY_META[c.slug]?.note,
  description: CATEGORY_META[c.slug]?.description || CATEGORY_OVERVIEWS[c.slug]?.summary || '',
  items: c.items.map((i) => ({
    slug: i.slug,
    name: i.name,
    short: ITEM_META[i.slug]?.short ?? i.name,
    summary: CAPABILITY_SOURCES[i.slug]?.summary ?? '',
    partner: ITEM_META[i.slug]?.partner,
    service: ITEM_META[i.slug]?.service,
  })),
}));

/** Groups of categories that share one overview page, e.g. Frontier materials. */
export const CAPABILITY_GROUP_LIST: (CapabilityGroup & { categories: CapabilityCategory[] })[] = CAPABILITY_GROUPS.map((g) => ({
  ...g,
  categories: CAPABILITY_CATEGORIES.filter((c) => c.group === g.slug),
}));

/**
 * Which Customer Voice quote (index into CUSTOMER_VOICE) each capability page shows.
 * Quotes are matched to the field where one fits (metallurgy, rubber, pipe, reservoir);
 * the rest are spread evenly. The quote is general client feedback about HEM, not a
 * statement about that particular technique.
 */
export const CAPABILITY_VOICE: Record<string, number> = {
  sem: 10, eds: 3, 'fib-sem': 0, ftir: 2, raman: 1, xrd: 9, metallography: 11, 'metallurgical-failure-analysis': 6,
  'hardness-metals': 11, charpy: 4, 'tensile-metals': 4, 'corrosion-analysis': 4, 'polymer-failure-analysis': 2,
  'shore-hardness': 2, 'polymer-mechanical': 7, dma: 1, 'contaminant-analysis': 8, 'geological-core-analysis': 9,
  'quality-investigations': 8, 'drilling-cutters': 7, 'coating-analysis': 3, 'forensic-litigation': 5,
  'sputter-coating': 10, 'phase-analysis': 6, 'microbiological-mic': 4,
};

export const ALL_CAPABILITIES: (Capability & { category: CapabilityCategory })[] = CAPABILITY_CATEGORIES.flatMap((category) =>
  category.items.map((item) => ({ ...item, category })),
);
