import { CAPABILITY_SOURCES } from './capability-sources';
/**
 * The Capabilities catalog: every technique HEM offers, grouped by category.
 *
 * Each technique gets its own page at /capabilities/<slug>. Techniques with a
 * `detail` entry in capability-details.ts get the full write-up (intro, standards,
 * sample types, materials, HEM equipment, case examples); the rest show their
 * summary until their write-up is added.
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
  note?: string;
  description: string;
  items: Capability[];
}

export const CAPABILITY_CATEGORIES: CapabilityCategory[] = [
  {
    slug: 'microscopy-microanalysis',
    name: 'Microscopy and microanalysis',
    description: 'Seeing structure from the millimeter to the atomic scale, and measuring the chemistry of what you see.',
    items: [
      { slug: 'sem', short: 'SEM', name: 'Scanning electron microscopy (SEM)', service: 'sem',
        summary: 'High-resolution, large depth-of-field imaging of surfaces, fractures, particles and cross-sections, from tens to hundreds of thousands of times magnification.' },
      { slug: 'eds', short: 'EDS', name: 'Energy dispersive X-ray spectroscopy (EDS)', service: 'eds',
        summary: 'Elemental identification, semi-quantitative composition and color element maps from the X-rays generated in the SEM.' },
      { slug: 'sputter-coating', short: 'Sputter coating', name: 'Sample preparation: sputter coating', service: 'gold-sputtering',
        summary: 'Thin conductive gold or gold-palladium films that stop non-conductive specimens from charging when they must be imaged in high vacuum.' },
      { slug: 'fib-sem', short: 'FIB-SEM', name: 'Focused ion beam SEM (FIB-SEM)',
        summary: 'Site-specific cross-sections, 3D serial sectioning and TEM lamella preparation by milling with a focused ion beam inside the SEM.' },
      { slug: 'stem', short: 'STEM', name: 'Scanning transmission electron microscopy (STEM)',
        summary: 'Imaging thin specimens in transmission with a scanned probe, giving bright-field, dark-field and Z-contrast images at nanometer resolution.' },
      { slug: 'ebsd', short: 'EBSD', name: 'Electron backscatter diffraction (EBSD)',
        summary: 'Crystal orientation, grain size, texture, phase and strain maps from diffraction patterns collected point by point in the SEM.' },
      { slug: 'tem-hrtem', short: 'TEM / HRTEM', name: 'TEM and high-resolution TEM',
        summary: 'Transmission imaging and electron diffraction of thin foils and nanoparticles, down to lattice fringes and atomic columns.' },
      { slug: 'afm', short: 'AFM', name: 'Atomic force microscopy (AFM)',
        summary: 'Three-dimensional surface topography and roughness at nanometer vertical resolution, with mechanical and electrical property modes.' },
      { slug: 'optical-3d-microscopy', short: 'Optical / 3D', name: 'Optical and 3D optical microscopy',
        summary: 'Stereo, compound and digital microscopy for documentation, inspection and 3D surface measurement before electron microscopy.' },
      { slug: 'fluorescence-microscopy', short: 'Fluorescence', name: 'Fluorescence microscopy',
        summary: 'Imaging of fluorescent stains, labels and naturally fluorescent materials, used for coatings, biological residues and organic contaminants.' },
      { slug: 'confocal-microscopy', short: 'Confocal', name: 'Confocal microscopy',
        summary: 'Optical sectioning with a pinhole-filtered laser to build sharp 3D images and height maps of surfaces and translucent materials.' },
    ],
  },
  {
    slug: 'molecular-spectroscopy',
    name: 'Molecular spectroscopy',
    description: 'Identifying compounds, functional groups and surface chemistry: the organic and chemical-state answers that elemental analysis cannot give.',
    items: [
      { slug: 'ftir', short: 'FTIR', name: 'FTIR, ATR, micro-FTIR and IR microscopy', service: 'micro-ftir',
        summary: 'Identification of polymers, organics, residues and contaminants from their infrared absorption spectrum, down to particles and fibers tens of micrometers across.' },
      { slug: 'raman', short: 'Raman', name: 'Raman spectroscopy and microscopy',
        summary: 'Molecular and crystal-structure identification from inelastically scattered laser light, at micrometer spatial resolution and often through glass or packaging.' },
      { slug: 'nmr', short: 'NMR', name: 'NMR (¹H, ¹³C, ¹⁹F, ³¹P, ²⁹Si and more) for identification and quantification',
        summary: 'Molecular structure, composition and purity of organic and inorganic compounds from nuclear magnetic resonance spectra, with quantitative NMR against a single internal standard.' },
      { slug: 'xps', short: 'XPS / ESCA', name: 'XPS / ESCA surface analysis',
        summary: 'Elemental composition and chemical state of the top few nanometers of a surface, with depth profiling for thin films and contamination.' },
      { slug: 'fluorescence-spectrometry', short: 'Fluorescence', name: 'Fluorescence spectrometry',
        summary: 'Excitation and emission spectra for trace organics, aromatic compounds, oils and fluorescent tracers in solution or on surfaces.' },
    ],
  },
  {
    slug: 'xray-optical-scanning',
    name: 'X-ray and optical scanning techniques',
    description: 'Crystal structure, elemental screening and non-destructive views inside parts and assemblies.',
    items: [
      { slug: 'xrd', short: 'XRD', name: 'XRD: powder, micro, thin-film and single-crystal', service: 'xrd',
        summary: 'Identification and quantification of crystalline phases, crystallite size, residual stress and texture from X-ray diffraction patterns.' },
      { slug: 'saxs', short: 'SAXS', name: 'Small-angle X-ray scattering (SAXS)',
        summary: 'Size, shape and spacing of nanoscale structures, from 1 to about 100 nm, in particles, pores, polymers and colloids.' },
      { slug: 'xrf', short: 'XRF', name: 'XRF: ED, WD, handheld and micro-XRF',
        summary: 'Fast, non-destructive elemental analysis of solids, powders and liquids, from alloy sorting to coating thickness and trace screening.' },
      { slug: 'xray-radiography', short: 'Radiography', name: 'X-ray radiography',
        summary: 'Two-dimensional X-ray images that reveal voids, inclusions, wire breaks, misassembly and hidden damage without cutting the part.' },
      { slug: 'ct-microct', short: 'CT / µCT', name: 'CT and micro-CT',
        summary: 'Three-dimensional X-ray tomography of internal structure: porosity, cracks, fiber orientation and dimensional checks at micrometer voxel size.' },
      { slug: 'blue-light-3d-scanning', short: '3D scanning', name: 'Blue light 3D scanning',
        summary: 'Structured-light surface scanning for dimensional inspection, wear and deformation measurement, and comparison against CAD.' },
    ],
  },
  {
    slug: 'chromatography-mass-spectrometry',
    name: 'Chromatography and mass spectrometry',
    description: 'Separating mixtures and identifying their components, from volatile organics to polymers, additives and regulated substances.',
    items: [
      { slug: 'gc-ms', short: 'GC-MS', name: 'Gas chromatography-mass spectrometry (GC-MS)',
        summary: 'Separation and identification of volatile and semi-volatile organics: solvents, residual monomers, additives, odors and contaminants.' },
      { slug: 'pyrolysis-gc-ms', short: 'Py-GC-MS', name: 'Pyrolysis GC-MS',
        summary: 'Identification of polymers, rubbers, resins and their additives by thermally breaking them into characteristic fragments.' },
      { slug: 'hplc', short: 'HPLC', name: 'High-performance liquid chromatography (HPLC)',
        summary: 'Separation and quantification of non-volatile compounds such as additives, antioxidants, plasticizers and active ingredients.' },
      { slug: 'lc-ms', short: 'LC-MS', name: 'Liquid chromatography-mass spectrometry (LC-MS)',
        summary: 'Identification and trace quantification of polar, thermally fragile and high-molecular-weight compounds.' },
      { slug: 'gpc', short: 'GPC', name: 'Gel permeation chromatography (GPC)',
        summary: 'Molecular weight averages and distribution of polymers, for quality control, degradation and lot-to-lot comparison.' },
      { slug: 'ht-gpc', short: 'HT-GPC', name: 'High-temperature GPC',
        summary: 'Molecular weight distribution of polyolefins such as polyethylene and polypropylene, which dissolve only at elevated temperature.' },
      { slug: 'maldi-tof', short: 'MALDI-TOF', name: 'MALDI-TOF MS and MALDI imaging',
        summary: 'Mass spectra of polymers, peptides and large molecules, and spatial maps of where compounds sit on a surface or section.' },
      { slug: 'rohs-reach', short: 'RoHS / REACH', name: 'RoHS and REACH compliance testing', partner: true,
        summary: 'Screening and confirmation of restricted substances in electrical, electronic and consumer products.' },
      { slug: 'pfas', short: 'PFAS', name: 'PFAS testing', partner: true,
        summary: 'Measurement of per- and polyfluoroalkyl substances in materials, products, water and environmental samples.' },
      { slug: 'tof-sims', short: 'TOF-SIMS', name: 'Time-of-flight secondary ion mass spectrometry (TOF-SIMS)',
        summary: 'Molecular and elemental surface analysis of the outermost nanometers, with imaging, for thin contamination and adhesion failures.' },
      { slug: 'gd-ms', short: 'GD-MS', name: 'Glow discharge mass spectrometry (GD-MS)',
        summary: 'Trace and ultra-trace impurity analysis of high-purity metals, alloys and semiconductors directly from the solid.' },
    ],
  },
  {
    slug: 'metallurgical-mechanical',
    name: 'Metallurgical, mechanical and machining',
    description: 'Preparing, examining and testing metals: the microstructure behind the properties, and the properties themselves.',
    items: [
      { slug: 'metallography', short: 'Metallography', name: 'Sample preparation and metallography', service: 'metallography',
        summary: 'Sectioning, mounting, grinding, polishing and etching to reveal grain structure, phases, inclusions, coatings and cracks.' },
      { slug: 'hardness-metals', short: 'Hardness', name: 'Hardness for metals and alloys: Vickers, Knoop, Rockwell', service: 'microhardness',
        summary: 'Macro and micro hardness of bulk metals, individual phases, coatings, case depth and weld zones.' },
      { slug: 'charpy', short: 'Charpy', name: 'Charpy impact test',
        summary: 'Impact toughness of notched specimens, including ductile-to-brittle transition curves for steels and welds.' },
      { slug: 'tensile-metals', short: 'Tensile', name: 'Tensile testing for metals, alloys and sheet',
        summary: 'Yield strength, tensile strength, elongation and reduction of area for qualification, verification and failure investigations.' },
      { slug: 'microbiological-mic', short: 'MIC / DNA', name: 'Microbiological testing, MIC and DNA', partner: true,
        summary: 'Detection and identification of microorganisms involved in microbiologically influenced corrosion, including DNA-based methods.' },
    ],
  },
  {
    slug: 'elemental-analysis',
    name: 'Elemental and inorganic analysis',
    description: 'Bulk composition, from major alloying elements to trace impurities, in solids, liquids and gases.',
    items: [
      { slug: 'icp-oes', short: 'ICP-OES', name: 'Inductively coupled plasma optical emission spectrometry (ICP-OES)',
        summary: 'Simultaneous quantification of major, minor and trace elements in digested solids and liquids.' },
      { slug: 'icp-ms', short: 'ICP-MS', name: 'Inductively coupled plasma mass spectrometry (ICP-MS)',
        summary: 'Trace and ultra-trace elemental analysis, down to parts-per-trillion levels, with isotope information.' },
      { slug: 'ion-chromatography', short: 'IC', name: 'Ion chromatography (IC)',
        summary: 'Anions and cations such as chloride, sulfate, nitrate, fluoride and ammonium in waters, extracts and residues.' },
      { slug: 'chons-leco', short: 'CHONS', name: 'CHONS / LECO combustion analysis',
        summary: 'Carbon, hydrogen, oxygen, nitrogen and sulfur by combustion or inert-gas fusion, for metals, ceramics, fuels and organics.' },
      { slug: 'toc', short: 'TOC', name: 'Total organic carbon (TOC)',
        summary: 'Organic carbon in waters, solids and cleaning-validation samples.' },
      { slug: 'spark-oes', short: 'Spark OES', name: 'Spark optical emission spectrometry (Spark OES)',
        summary: 'Fast, accurate bulk chemistry of metals and alloys for grade verification and positive material identification.' },
      { slug: 'libs', short: 'LIBS', name: 'Laser-induced breakdown spectroscopy (LIBS)',
        summary: 'Rapid elemental analysis with a focused laser pulse, including light elements, with little or no preparation.' },
      { slug: 'deposits', short: 'Deposits', name: 'Deposits, scale and water chemistry',
        summary: 'Identification of scale, deposits and corrosion products, and the water chemistry behind them.' },
      { slug: 'aas', short: 'AAS', name: 'Flame AAS and graphite furnace AAS',
        summary: 'Element-by-element quantification by atomic absorption, from percent levels (flame) down to trace levels (graphite furnace).' },
    ],
  },
  {
    slug: 'thermal-physical-chemistry',
    name: 'Thermal and physical chemistry',
    description: 'How materials respond to heat, and how much surface and pore space they have.',
    items: [
      { slug: 'tga', short: 'TGA', name: 'Thermogravimetric analysis (TGA)',
        summary: 'Mass change with temperature: moisture, volatiles, polymer and filler content, ash and thermal stability.' },
      { slug: 'tga-ms', short: 'TGA-MS', name: 'TGA coupled with mass spectrometry (TGA-MS)',
        summary: 'Identification of the gases released at each mass-loss step during heating.' },
      { slug: 'dsc', short: 'DSC', name: 'Differential scanning calorimetry (DSC)',
        summary: 'Glass transition, melting, crystallization and cure behavior of polymers, and phase changes in other materials.' },
      { slug: 'bet', short: 'BET', name: 'BET surface area',
        summary: 'Specific surface area and pore size from gas adsorption, for powders, catalysts and porous materials.' },
      { slug: 'mercury-porosimetry', short: 'Hg porosimetry', name: 'Mercury intrusion porosimetry',
        summary: 'Pore size distribution, total porosity and bulk density over a wide range of pore sizes, for rocks, ceramics and catalysts.' },
    ],
  },
  {
    slug: 'particle-phase-analysis',
    name: 'Particle and phase analysis',
    description: 'Size, shape, composition and phase of particles and powders, measured particle by particle or as a distribution.',
    items: [
      { slug: 'phase-analysis', short: 'Phase analysis', name: 'Phase analysis', service: 'microstructural-analysis',
        summary: 'Identification and area fraction of phases by BSE contrast, EDS chemistry and image analysis on polished sections.' },
      { slug: 'sem-image-psd', short: 'SEM PSD', name: 'Static image analysis for size and shape PSD by SEM', service: 'particle-analysis',
        summary: 'Particle size and shape distributions measured from SEM images, down to submicrometer particles.' },
      { slug: 'sem-eds-particle', short: 'SEM-EDS particles', name: 'Particle size, morphology and chemical composition distribution by SEM-EDS', service: 'particle-analysis',
        summary: 'Automated particle analysis that sizes each particle and classifies it by EDS chemistry, for contaminants, inclusions and wear debris.' },
      { slug: 'laser-psd', short: 'Laser PSD', name: 'Laser particle size analysis (powder and dispersion)',
        summary: 'Volume-based particle size distributions by laser diffraction, for dry powders and liquid dispersions.' },
      { slug: 'static-image-laser', short: 'Static imaging', name: 'Static image analysis by laser microscopy',
        summary: 'Size and shape of particles dispersed on a slide, measured from high-resolution optical images.' },
      { slug: 'dynamic-image-laser', short: 'Dynamic imaging', name: 'Dynamic image analysis by laser microscopy',
        summary: 'Size and shape of thousands of particles imaged as they flow past the camera, for fast, statistically robust distributions.' },
    ],
  },
  {
    slug: 'polymers-composites',
    name: 'Polymers and composites',
    note: 'Thermoplastics, thermosets, resins, elastomers and rubber, laminates and fiber-reinforced plastics',
    description: 'Mechanical and thermomechanical properties of polymer and composite materials.',
    items: [
      { slug: 'shore-hardness', short: 'Shore hardness', name: 'Hardness for polymers and composites (Shore A, B, C, D)',
        summary: 'Durometer hardness of rubbers, elastomers and plastics, for incoming inspection, aging and comparison with specification.' },
      { slug: 'polymer-mechanical', short: 'Mechanical', name: 'Mechanical properties for polymers and composites',
        summary: 'Tensile, flexural, compression and related properties of plastics, elastomers and laminates.' },
      { slug: 'dma', short: 'DMA', name: 'Dynamic mechanical analysis (DMA)',
        summary: 'Stiffness and damping versus temperature and frequency, giving glass transition and the service temperature window.' },
    ],
  },
  {
    slug: 'failure-reliability-quality',
    name: 'Failure, reliability and quality analysis',
    description: 'Combining techniques to answer the question behind the sample: why it failed, where a contaminant came from, and whether it meets specification.',
    items: [
      { slug: 'metallurgical-failure-analysis', short: 'Metallurgical FA', name: 'Metallurgical failure analysis', service: 'failure-analysis',
        summary: 'Root cause of fractures, cracks, leaks and wear in metal parts, from fractography, metallography, chemistry and hardness.' },
      { slug: 'polymer-failure-analysis', short: 'Polymer FA', name: 'Polymer and composite failure analysis',
        summary: 'Root cause of cracking, embrittlement, delamination and discoloration in plastics, elastomers and composites.' },
      { slug: 'corrosion-analysis', short: 'Corrosion', name: 'Corrosion analysis', service: 'corrosion',
        summary: 'Corrosion form, products and mechanism, so the cause can be named and the fix targeted.' },
      { slug: 'coating-analysis', short: 'Coatings', name: 'Coating analysis', service: 'coatings',
        summary: 'Thickness, layer structure, porosity, adhesion failures and interface contamination of coatings on metals and plastics.' },
      { slug: 'drilling-cutters', short: 'PDC cutters', name: 'Drilling cutters (PDC, alloy)', service: 'pdc-analysis',
        summary: 'Leach depth, diamond table structure, binder distribution and wear of PDC and alloy cutters.' },
      { slug: 'contaminant-analysis', short: 'Contaminants', name: 'Contaminant analysis', service: 'contamination',
        summary: 'Identification and source tracing of particles, residues and foreign material in products, fluids and process streams.' },
      { slug: 'geological-core-analysis', short: 'Core analysis', name: 'Geological core analysis', service: 'core-samples',
        summary: 'Mineralogy, texture, organic matter and microporosity of cores, cuttings and outcrop samples.' },
      { slug: 'forensic-litigation', short: 'Forensic', name: 'Forensic and litigation investigation',
        summary: 'Documented, defensible materials investigations with chain of custody, for insurance, legal and regulatory matters.' },
      { slug: 'quality-investigations', short: 'Quality', name: 'Quality investigations',
        summary: 'Supplier, lot and process comparisons, specification checks and nonconformance investigations.' },
    ],
  },
];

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

// Names and summaries come from the HEM capabilities pages where a page exists.
for (const category of CAPABILITY_CATEGORIES) {
  for (const item of category.items) {
    const src = CAPABILITY_SOURCES[item.slug];
    if (!src) continue;
    if (src.name) item.name = src.name;
    if (src.summary) item.summary = src.summary;
  }
}

export const ALL_CAPABILITIES: (Capability & { category: CapabilityCategory })[] = CAPABILITY_CATEGORIES.flatMap((category) =>
  category.items.map((item) => ({ ...item, category })),
);
