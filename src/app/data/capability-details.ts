/**
 * Full write-ups for the Capabilities pages (first batch).
 *
 * Each page has: (a) an introduction and key points, (b) applicable standard
 * methods, (c) example sample types, (d) example industry materials and trade
 * names, a short paragraph on HEM's equipment, and case examples.
 *
 * Sources:
 * - General science and the standards lists are written from standard
 *   materials-science knowledge; standard titles are abbreviated.
 * - HEM equipment facts come from HEM's own SEM-EDS reports (see
 *   service-expertise.ts). Anything not confirmed carries a `draft` note, which the
 *   page shows as a visible "[Draft: confirm]" line.
 * - Case examples reuse the HEM projects already distilled from the HEM Marketing
 *   OneDrive folder in service-expertise.ts. More cases come from the lab.
 * - Figures are original diagrams drawn for this site (public/images/capabilities),
 *   not copied from publications, plus HEM's own micrographs.
 */
import { CaseStudy, SERVICE_EXPERTISE } from './service-expertise';

export interface CapabilityFigure {
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
}

export interface InfoTable {
  caption: string;
  columns: string[];
  rows: string[][];
  note?: string;
}

export interface Standard {
  code: string;
  title: string;
}

export interface MaterialRow {
  group: string;
  examples: string;
}

export interface CapabilityDetail {
  /** (a) Technique introduction and summary. */
  intro: string[];
  /** Short "what it tells you" list. */
  keyPoints: string[];
  figures: CapabilityFigure[];
  /** An optional reference table that supports the introduction. */
  infoTable?: InfoTable;
  /** (b) Applicable industry standard methods. */
  standards: Standard[];
  standardsNote?: string;
  /** (c) Example sample types. */
  sampleTypes: string[];
  /** (d) Example industry materials, brands and trade names. */
  materials: MaterialRow[];
  /** One short paragraph on HEM's equipment. */
  equipment: string;
  equipmentDraft?: string;
  cases: CaseStudy[];
  /** Shown when the page still needs cases from the lab. */
  casesDraft?: string;
}

const fig = (name: string, alt: string, caption: string, width = 800, height = 500): CapabilityFigure => ({
  src: `/images/capabilities/${name}.svg`,
  alt,
  caption,
  width,
  height,
});

const cases = (slug: string, ...titles: string[]): CaseStudy[] => {
  const all = SERVICE_EXPERTISE[slug]?.cases ?? [];
  return titles.length ? all.filter((c) => titles.includes(c.title)) : all;
};

const PRISMA =
  'HEM’s Thermo Fisher Scientific Prisma E ColorSEM has a tungsten thermionic source, 200 V to 30 kV accelerating voltage and a rated resolution of 3.0 nm at 30 kV. It runs in high vacuum, Low Vacuum (10–130 Pa) and ESEM (up to 4 000 Pa) modes, so oily, wet, plastic and geological specimens can usually be examined without a conductive coating. Detectors include Everhart-Thornley and low-vacuum secondary electron detectors and concentric and lens-mounted backscatter detectors; the 5-axis eucentric stage tilts from −15° to +90° and takes specimens up to 110 mm of travel. Images are captured at up to 6 144 × 4 096 pixels.';

export const CAPABILITY_DETAILS: Record<string, CapabilityDetail> = {
  sem: {
    intro: [
      'A scanning electron microscope (SEM) forms an image by scanning a finely focused electron beam across a specimen and recording the signals that come back from each point. Because the image is built point by point rather than through glass lenses, the SEM combines high resolution, typically a few nanometers, with a depth of field hundreds of times greater than an optical microscope at the same magnification. Rough fracture surfaces, powders and fibers can therefore be in focus across the whole field.',
      'Two signals do most of the work. Secondary electrons (SE) are low-energy electrons, below about 50 eV, knocked out of the top few nanometers of the surface; their yield depends on surface tilt, so SE images show topography: fracture features, porosity, surface finish and particle shape. Backscattered electrons (BSE) are beam electrons scattered back out of the specimen; their yield rises with average atomic number, so BSE images show composition contrast, separating phases, inclusions, coating layers and contaminants by brightness.',
      'The electron beam also excites characteristic X-rays, which are analyzed by energy dispersive spectroscopy (EDS) to identify elements in the same field of view. This combination of morphology and chemistry is why SEM/EDS sits at the center of failure analysis, contamination and particle work.',
      'Imaging conditions are chosen for the question. Low accelerating voltage (1–5 kV) keeps the interaction volume shallow and shows true surface detail on delicate or beam-sensitive materials. Higher voltage (15–30 kV) gives more signal and is needed to excite X-rays for EDS. Non-conductive specimens either receive a thin conductive coating or, on variable-pressure instruments, are imaged in a low-pressure gas that neutralizes surface charge, so they can be examined as received.',
    ],
    keyPoints: [
      'Surface morphology and topography from about 10 x to beyond 100 000 x',
      'Composition contrast (BSE) to separate phases, layers and inclusions',
      'Dimensional measurements: particle size, coating thickness, crack depth, pore size',
      'Fracture mode: ductile dimples, cleavage, intergranular facets, fatigue striations',
      'Chemistry of the same features by EDS, without moving the specimen',
    ],
    figures: [
      fig('sem-signals', 'Diagram of an electron beam entering a specimen, the teardrop-shaped interaction volume, and the depths from which secondary electrons, backscattered electrons and X-rays escape', 'How the SEM sees: the beam spreads into an interaction volume, and each signal escapes from a different depth. Depths are typical values for a medium atomic number material at 20 kV. Original diagram, HEM.'),
    ],
    infoTable: {
      caption: 'SEM signals and what each one shows',
      columns: ['Signal', 'Where it comes from', 'What it shows'],
      rows: [
        ['Secondary electrons (SE)', 'Top few nanometers of the surface', 'Topography: fracture features, texture, particle shape'],
        ['Backscattered electrons (BSE)', 'About 0.1–1 µm deep', 'Atomic number contrast: phases, layers, heavy-element inclusions'],
        ['Characteristic X-rays (EDS)', 'About 1–3 µm deep at 20 kV', 'Elements present and their distribution'],
        ['Low-vacuum SE (gas amplification)', 'Surface, through chamber gas', 'Topography of uncoated, non-conductive specimens'],
      ],
    },
    standards: [
      { code: 'ASTM E766', title: 'Practice for calibrating the magnification of a scanning electron microscope' },
      { code: 'ISO 16700', title: 'Microbeam analysis: SEM, guidelines for calibrating image magnification' },
      { code: 'ASTM E986', title: 'Practice for scanning electron microscope beam size characterization' },
      { code: 'ISO 22493', title: 'Microbeam analysis: scanning electron microscopy, vocabulary' },
      { code: 'ASTM B748', title: 'Thickness of metallic coatings by measurement of cross section with a SEM' },
      { code: 'ISO 9220', title: 'Metallic coatings: measurement of coating thickness, scanning electron microscope method' },
      { code: 'ASTM E2142', title: 'Rating and classifying inclusions in steel using the scanning electron microscope' },
      { code: 'ISO 13322-1', title: 'Particle size analysis: image analysis methods, part 1, static image analysis' },
      { code: 'ASTM F1877', title: 'Characterization of particles (wear debris from implant materials)' },
      { code: 'ASTM E1588', title: 'Gunshot residue analysis by SEM/EDS (forensic)' },
    ],
    standardsNote: 'Most SEM work follows the client’s own specification or the lab’s procedures; the standards above cover calibration, terminology and common measurements.',
    sampleTypes: [
      'Fracture surfaces from failed parts',
      'Polished metallographic cross-sections',
      'Powders, catalysts and nanoparticles',
      'Coatings, plating and paint layers',
      'Polymers, fibers, films and membranes',
      'Filters, strainers and deposits',
      'Rock, shale cores and drill cuttings',
      'Biological and environmental specimens (diatoms, insects, pollen)',
    ],
    materials: [
      { group: 'Steels and stainless steels', examples: 'AISI 4140, 4340, API 5L X52–X70 line pipe, 304/316L stainless, 17-4 PH, duplex 2205' },
      { group: 'Nickel and cobalt alloys', examples: 'Inconel 625 and 718, Hastelloy C-276, Monel 400, Stellite 6' },
      { group: 'Light alloys', examples: 'Aluminum 6061-T6 and 7075-T6, Ti-6Al-4V' },
      { group: 'Engineering plastics', examples: 'Delrin (POM), Teflon (PTFE), PEEK, Nylon 6/6, Lexan (polycarbonate), Kapton (polyimide)' },
      { group: 'Ceramics and hard materials', examples: 'Alumina, yttria-stabilized zirconia, silicon carbide, tungsten carbide-cobalt' },
      { group: 'Powders and fillers', examples: 'Fumed and colloidal silica, titanium dioxide, carbon black, metal powders for additive manufacturing' },
    ],
    equipment: PRISMA,
    cases: cases('sem'),
  },

  eds: {
    intro: [
      'Energy dispersive X-ray spectroscopy (EDS, also called EDX) identifies the elements in a specimen from the X-rays produced when the SEM’s electron beam ejects inner-shell electrons from atoms. When an outer electron fills the vacancy, the atom emits an X-ray whose energy is fixed by the element and the shells involved (K, L or M lines). A spectrum of X-ray counts against energy is therefore a fingerprint of the elements in the analyzed volume.',
      'Modern silicon drift detectors (SDD) count hundreds of thousands of X-rays per second with an energy resolution near 125–130 eV, which makes fast spectra and live element mapping routine. Analyses can be taken at a point, along a line, over an area, or as maps that color each element across the image. Automated routines combine image analysis with EDS to size and classify thousands of particles.',
      'Good results depend on physics as well as software. The beam energy must be well above the line being excited, typically 1.5 to 2 times the edge energy, so most metals are analyzed at 15–20 kV. At 20 kV the X-rays come from a volume about 1–3 µm across, which sets the smallest feature that can be analyzed on its own. Some lines overlap within the detector resolution, for example sulfur Kα, molybdenum Lα and lead Mα, and must be resolved by fitting or by checking other lines of the same element.',
      'Standardless quantification gives semi-quantitative weight and atomic percent, reliable for identifying phases and comparing areas. Light elements such as carbon, nitrogen and oxygen carry larger uncertainty, and rough surfaces add error. Relating the numbers to likely compounds (oxides, sulfides, sulfates, chlorides, carbides) turns an element list into an answer about what the material is and where it came from.',
    ],
    keyPoints: [
      'Elements from boron or carbon to uranium, at about 0.1 wt% and above',
      'Point, line, area and full-field element maps',
      'Semi-quantitative weight % and atomic % tables',
      'Automated particle sizing and classification by chemistry',
      'Inorganic identification that complements FTIR for organics',
    ],
    figures: [
      fig('eds-spectrum', 'Schematic EDS spectrum of a stainless steel showing labeled peaks for iron, chromium, nickel, manganese, molybdenum and silicon on a continuum background', 'Illustrative EDS spectrum of a type 316 stainless steel, drawn schematically (not measured data). Peak positions are the standard X-ray line energies; the continuum is bremsstrahlung background. Original diagram, HEM.'),
    ],
    infoTable: {
      caption: 'Common EDS peak overlaps that need care (line energies in keV)',
      columns: ['Overlap', 'Energies', 'How it is resolved'],
      rows: [
        ['S Kα / Mo Lα / Pb Mα', '2.307 / 2.293 / 2.342', 'Check Mo K (17.4) and Pb L (10.5) lines; peak fitting'],
        ['Ti Kα / Ba Lα', '4.511 / 4.466', 'Check Ti Kβ and the Ba L family pattern'],
        ['Si Kα / W Mα / Ta Mα', '1.740 / 1.775 / 1.710', 'Check W and Ta L lines above 8 keV'],
        ['Al Kα / Br Lα', '1.487 / 1.480', 'Check Br Kα at 11.9 keV'],
        ['Mn Kα / Cr Kβ', '5.899 / 5.947', 'Deconvolution using the Cr Kα/Kβ ratio'],
      ],
    },
    standards: [
      { code: 'ASTM E1508', title: 'Guide for quantitative analysis by energy-dispersive spectroscopy' },
      { code: 'ISO 22309', title: 'Microbeam analysis: quantitative analysis using EDS for elements with atomic number 11 (Na) or above' },
      { code: 'ISO 15632', title: 'Microbeam analysis: instrumental specification of energy-dispersive X-ray spectrometers' },
      { code: 'ASTM E2142', title: 'Rating and classifying inclusions in steel using the SEM (with EDS classification)' },
      { code: 'ASTM F1375', title: 'EDS analysis of metallic surface condition of gas distribution system components (semiconductor)' },
      { code: 'ASTM E2809', title: 'Using SEM/X-ray spectrometry in forensic paint examinations' },
      { code: 'ASTM E1588', title: 'Gunshot residue analysis by SEM/EDS' },
    ],
    sampleTypes: [
      'Corrosion products, scale and deposits',
      'Inclusions and second phases in metals',
      'Unknown particles, filter debris and wear metals',
      'Coating layers and interfaces in cross-section',
      'Minerals and clays in cores and cuttings',
      'Contaminants on electronics and medical devices',
      'Catalyst and battery powders',
    ],
    materials: [
      { group: 'Oilfield scales', examples: 'Barite (BaSO₄), celestite (SrSO₄), calcite (CaCO₃), iron sulfides (mackinawite, pyrite), siderite' },
      { group: 'Corrosion-resistant alloys', examples: '316L, duplex 2205, super duplex 2507, Inconel 625, Hastelloy C-276' },
      { group: 'Hard materials', examples: 'Tungsten carbide-cobalt, PDC cutters, Stellite hardfacing, chrome plating' },
      { group: 'Fillers and pigments', examples: 'Titanium dioxide, talc, kaolin, calcium carbonate, glass fiber' },
      { group: 'Solders and electronics', examples: 'SAC305 (Sn-Ag-Cu), Sn63/Pb37, ENIG (Ni-Au) finishes, copper leadframes' },
    ],
    equipment:
      'HEM’s EDS system is a Thermo Fisher Scientific UltraDry silicon drift detector, rated at 129 eV energy resolution, with Pathfinder software for point, line, area, mapping and automated particle analysis. It is mounted on the Prisma E ColorSEM, whose ChemiSEM function shows element colors live while the specimen is navigated, so areas of interest are found by chemistry as well as by shape. Reports give spectra, weight % and atomic % tables, element maps and HEM’s interpretation of the likely compounds and sources.',
    cases: [
      ...cases('eds'),
      ...cases('corrosion', 'Corrosion and scale caught on a process filter'),
      ...cases('pdc-analysis', 'Sorting tungsten carbide and nickel alloy spheres'),
    ],
  },

  'fib-sem': {
    intro: [
      'A focused ion beam scanning electron microscope (FIB-SEM, or dual-beam) combines two columns aimed at the same point on the specimen: an electron column for imaging and a focused ion beam, most often gallium ions at up to 30 kV, for milling. The ion beam removes material atom by atom from an area chosen on the image, so a cross-section can be cut exactly through a defect, interface or particle that is invisible from the surface.',
      'Because the cut is made inside the microscope, the exposed face is imaged and analyzed immediately with SE, BSE and EDS, without the smearing, rounding and relief that mechanical polishing can cause on soft, layered or porous materials. Before milling, a thin protective strap of platinum or carbon is deposited over the site so the top edge of the section stays sharp.',
      'Repeating the mill-and-image cycle at fixed slice spacing (serial sectioning, or “slice and view”) builds a three-dimensional volume of the microstructure, from which porosity, phase connectivity and particle shapes can be measured. The same tools are used to lift out a thin lamella, under about 100 nm thick, for TEM or STEM.',
      'FIB work has limits that a good lab manages: gallium implantation and amorphous damage at the milled face, slow milling of large volumes, and curtaining (vertical streaks) on rough or mixed-hardness materials. Final low-current polishing passes, protective layers and sometimes plasma (xenon) FIB for larger volumes reduce these effects.',
    ],
    keyPoints: [
      'Site-specific cross-sections through buried defects, voids and interfaces',
      'Thin-film and coating thickness at nanometer scale',
      '3D reconstruction of pores, phases and particles by serial sectioning',
      'TEM/STEM lamella preparation from an exact location',
      'Cross-section EDS without mechanical polishing artifacts',
    ],
    figures: [
      fig('fib-geometry', 'Diagram of a dual-beam FIB-SEM with a vertical electron column and an ion column tilted 52 degrees, both aimed at a coincident point where a trench is milled into a tilted specimen', 'Dual-beam geometry: the specimen is tilted so the ion beam mills straight down into the surface while the electron beam images the exposed cross-section from an angle. Original diagram, HEM.'),
    ],
    infoTable: {
      caption: 'Mechanical cross-section or FIB cross-section?',
      columns: ['Question', 'Mechanical polishing', 'FIB-SEM'],
      rows: [
        ['Area of the section', 'Millimeters to centimeters', 'Typically 5–100 µm wide'],
        ['Locating a feature', 'Approximate, by grinding toward it', 'Exact, chosen on the SEM image'],
        ['Soft or layered materials', 'Smearing and edge rounding possible', 'Clean, flat face'],
        ['Thin films below 1 µm', 'Hard to measure', 'Routinely resolved'],
        ['3D information', 'Not practical', 'Serial sectioning'],
      ],
    },
    standards: [
      { code: 'ASTM B748', title: 'Thickness of metallic coatings by measurement of cross section with a SEM' },
      { code: 'ISO 9220', title: 'Metallic coatings: coating thickness by the SEM method' },
      { code: 'ISO 22309', title: 'Microbeam analysis: quantitative analysis using EDS (for EDS on milled sections)' },
      { code: 'ASTM E1508', title: 'Guide for quantitative analysis by EDS' },
      { code: 'ISO 16700', title: 'Microbeam analysis: SEM image magnification calibration' },
    ],
    standardsNote: 'There is no general consensus standard for FIB-SEM itself. Semiconductor and electronics work usually follows the client’s failure-analysis specification; the standards above cover the measurements made on the milled section.',
    sampleTypes: [
      'Thin films and multilayer coatings',
      'Semiconductor devices, solder joints and bond pads',
      'Battery electrodes and separators',
      'Catalyst particles and porous ceramics',
      'Corrosion pits and subsurface cracks',
      'Additive-manufactured metal powders and parts',
      'Shale and tight rock (nanoporosity)',
    ],
    materials: [
      { group: 'Electronics', examples: 'Copper and aluminum interconnects, SAC305 solder, ENIG and ENEPIG finishes, wire bonds' },
      { group: 'Coatings', examples: 'PVD TiN, CrN and DLC coatings, thermal barrier coatings (YSZ), electroless nickel' },
      { group: 'Energy materials', examples: 'NMC and LFP cathodes, graphite anodes, solid-oxide fuel cell layers' },
      { group: 'Geological', examples: 'Organic-rich shales (for example Eagle Ford and Permian Basin samples), tight sandstones' },
    ],
    equipment: 'FIB-SEM projects are scoped with the client before work starts.',
    equipmentDraft: 'Confirm whether FIB-SEM is run in-house or through a partner laboratory, and add the instrument (ion source, gallium or plasma) if in-house.',
    cases: [],
    casesDraft: 'Add 2–3 FIB-SEM case examples from the HEM OneDrive (an image of the milled section, any thickness or EDS table, and a short description).',
  },

  ftir: {
    intro: [
      'Fourier transform infrared (FTIR) spectroscopy measures which infrared frequencies a material absorbs. Chemical bonds stretch and bend at characteristic frequencies, so the absorption spectrum reveals the functional groups present: O–H and N–H stretches near 3 200–3 600 cm⁻¹, C–H stretches near 2 850–3 000 cm⁻¹, nitrile C≡N near 2 240 cm⁻¹ and carbonyl C=O near 1 650–1 780 cm⁻¹. The region below about 1 500 cm⁻¹ is a fingerprint unique to each compound.',
      'Spectra are matched against reference libraries of polymers, additives, lubricants, solvents and other compounds. A high correlation, confirmed by checking every key band by eye, identifies the material; mixtures are interpreted by subtracting the main component or by recognizing the bands of each.',
      'Several sampling modes suit different specimens. Transmission through a thin film or KBr pellet gives classic library-quality spectra. Attenuated total reflectance (ATR) presses the specimen against a diamond or germanium crystal and probes only the top 0.5–5 µm, so solids, liquids, pastes and coatings can be measured with no preparation. Micro-FTIR couples the spectrometer to a microscope so that particles, fibers, inclusions and layers tens of micrometers across can be measured individually, and IR microscopy maps how a compound is distributed over an area.',
      'FTIR complements EDS. When EDS reports mainly carbon and oxygen, FTIR identifies what the organic material is: which polymer, which lubricant, which adhesive or residue. Together they cover both organic and inorganic contaminants.',
    ],
    keyPoints: [
      'Polymer, rubber and resin identification',
      'Organic contaminants, residues, films and stains',
      'Lubricant, oil and fluid identification and degradation (oxidation, additives)',
      'Additives, fillers and coatings',
      'Particles and fibers down to tens of micrometers with micro-FTIR',
    ],
    figures: [
      fig('ftir-bands', 'Chart of infrared band regions from 4000 to 400 wavenumbers showing O–H and N–H, C–H, triple bonds, carbonyl, C=C and the fingerprint region', 'Where common functional groups absorb in the mid-infrared. Ranges are typical; exact positions shift with chemical environment. Original diagram, HEM.'),
    ],
    infoTable: {
      caption: 'FTIR sampling modes',
      columns: ['Mode', 'Best for', 'Depth or size probed'],
      rows: [
        ['ATR (diamond crystal)', 'Solids, liquids, pastes, coatings: no preparation', 'Top ~0.5–5 µm'],
        ['Transmission', 'Thin films, KBr pellets, liquid cells; library-quality spectra', 'Whole thickness (typically < 20 µm for films)'],
        ['Micro-FTIR (transmission, reflection or micro-ATR)', 'Particles, fibers, inclusions, single layers', 'Spots down to roughly 10–50 µm'],
        ['IR mapping / imaging', 'Distribution of compounds across an area or cross-section', 'Area maps, mm scale'],
      ],
    },
    standards: [
      { code: 'ASTM E1252', title: 'General techniques for obtaining infrared spectra for qualitative analysis' },
      { code: 'ASTM E334', title: 'General techniques of infrared microanalysis' },
      { code: 'ASTM E168', title: 'General techniques of infrared quantitative analysis' },
      { code: 'ASTM E1421', title: 'Describing and measuring performance of FTIR spectrometers' },
      { code: 'ASTM E2412', title: 'Condition monitoring of in-service lubricants by trend analysis using FTIR' },
      { code: 'ASTM D3677', title: 'Rubber: identification by infrared spectrophotometry' },
      { code: 'ISO 10640', title: 'Plastics: assessing polymer photoageing by FTIR and UV/visible spectroscopy' },
    ],
    sampleTypes: [
      'Molded parts, films and packaging',
      'Rubber seals, O-rings and gaskets',
      'Unknown liquids, oils and greases',
      'Residues and stains on surfaces',
      'Particles and fibers from filters',
      'Adhesives, sealants and coatings',
      'Gels and deposits from process systems',
    ],
    materials: [
      { group: 'Commodity plastics', examples: 'Polyethylene (HDPE, LDPE), polypropylene, PVC, polystyrene, PET' },
      { group: 'Engineering plastics', examples: 'ABS, SAN, Nylon 6 and 6/6, Delrin (POM), Lexan (polycarbonate), PEEK, Ultem (PEI)' },
      { group: 'Elastomers', examples: 'Viton (FKM), nitrile (NBR, HNBR), EPDM, neoprene (CR), silicone' },
      { group: 'Lubricants and fluids', examples: 'Mineral and synthetic oils (PAO, esters), silicone fluids, glycols, greases' },
      { group: 'Coatings and adhesives', examples: 'Epoxies, polyurethanes, acrylics, alkyds, fusion-bonded epoxy (FBE) pipe coating' },
    ],
    equipment:
      'HEM runs a micro-FTIR system for particles, films and residues, with spectra searched against polymer and additive (HR Hummel), lubricant and solvent libraries, and chemical mapping across selected areas. HEM added FTIR because SEM/EDS sometimes returns little more than “carbon”; running both on the same specimen identifies organic and inorganic parts of a problem together.',
    equipmentDraft: 'Add the FTIR instrument model, ATR accessory, spectral range and smallest aperture.',
    cases: cases('micro-ftir'),
  },

  raman: {
    intro: [
      'Raman spectroscopy shines a monochromatic laser on a specimen and analyzes the very small fraction of scattered light, about one photon in ten million, that has changed energy. The energy lost or gained equals the energy of a molecular or lattice vibration, so the Raman shift, in cm⁻¹ from the laser line, is a fingerprint of chemical bonds and crystal structure.',
      'Raman and FTIR both measure vibrations but follow different selection rules. Raman is strong for symmetric, non-polar bonds such as C=C, C–C, S–S and metal-oxygen lattice modes, and weak for water, so aqueous samples and wet deposits are easy to measure. It distinguishes polymorphs and carbon forms that look identical to other methods: diamond (1 332 cm⁻¹), graphite (G band near 1 580 cm⁻¹, D band near 1 350 cm⁻¹), anatase and rutile, calcite and aragonite.',
      'A Raman microscope focuses the laser to a spot about 1 µm across, so individual particles, inclusions and layers can be identified, and point-by-point mapping shows how phases are distributed. Measurements can often be made through glass, plastic bags or vials without opening them.',
      'Choosing the laser matters. Visible lasers (532 nm) give strong signal and fine spatial resolution; longer wavelengths (785 nm, 1 064 nm) reduce fluorescence from colored or organic specimens. Laser power is kept low on dark or heat-sensitive materials to avoid burning or transforming the specimen.',
    ],
    keyPoints: [
      'Identification of minerals, corrosion products, pigments and polymers',
      'Polymorph and carbon-form identification (diamond, graphite, DLC, carbon black)',
      'Micrometer-scale spot analysis and chemical maps',
      'Measurements through glass and packaging, and on wet specimens',
      'Stress and crystallinity in silicon and other crystals from peak shifts',
    ],
    figures: [
      fig('raman-energy', 'Energy level diagram showing a laser photon raising a molecule to a virtual state and the Rayleigh, Stokes and anti-Stokes scattering paths, with a schematic spectrum below', 'Rayleigh, Stokes and anti-Stokes scattering. A Raman spectrum plots the Stokes lines as shifts from the laser energy. Original diagram, HEM.'),
    ],
    infoTable: {
      caption: 'Raman or FTIR?',
      columns: ['Consideration', 'Raman', 'FTIR'],
      rows: [
        ['Strongest for', 'Symmetric, non-polar bonds (C=C, S–S, metal oxides)', 'Polar bonds (C=O, O–H, N–H)'],
        ['Water', 'Weak signal; wet samples are fine', 'Strong absorption; samples dried first'],
        ['Spot size', 'About 1 µm', 'About 10–50 µm (micro-FTIR)'],
        ['Inorganics and minerals', 'Excellent, including oxides and sulfides', 'Good for carbonates, sulfates, silicates'],
        ['Main limitation', 'Fluorescence from some organics and dyes', 'Library-quality spectra need good contact or thin films'],
      ],
    },
    standards: [
      { code: 'ASTM E1840', title: 'Guide for Raman shift standards for spectrometer calibration' },
      { code: 'ASTM E2529', title: 'Guide for testing the resolution of a Raman spectrometer' },
      { code: 'ASTM E1683', title: 'Practice for testing the performance of scanning Raman spectrometers' },
      { code: 'ASTM E2911', title: 'Guide for relative intensity correction of Raman spectrometers' },
      { code: 'USP <858>', title: 'Raman spectroscopy (pharmaceutical identification)' },
    ],
    standardsNote: 'Raman methods are usually written for each application; the standards above cover instrument calibration and performance.',
    sampleTypes: [
      'Corrosion products and scale on metals',
      'Minerals and inclusions in rock and cores',
      'Diamond, DLC and carbon coatings',
      'Pigments, inks and paint layers',
      'Polymer particles and microplastics',
      'Pharmaceutical tablets and powders',
      'Inclusions inside glass or transparent polymers',
    ],
    materials: [
      { group: 'Iron corrosion products', examples: 'Magnetite, hematite, goethite, lepidocrocite, mackinawite' },
      { group: 'Carbon materials', examples: 'PDC and CVD diamond, graphite, diamond-like carbon (DLC), carbon black, carbon fiber' },
      { group: 'Pigments and fillers', examples: 'Rutile and anatase TiO₂, iron oxide pigments, calcium carbonate (calcite, aragonite)' },
      { group: 'Semiconductors', examples: 'Silicon (520.7 cm⁻¹ reference line), silicon carbide, gallium nitride' },
      { group: 'Polymers', examples: 'Polyethylene, polypropylene, polystyrene, PET, PTFE microplastics' },
    ],
    equipment: 'Raman projects are scoped with the client, and results are interpreted together with SEM/EDS and FTIR on the same specimen.',
    equipmentDraft: 'Confirm whether Raman is run in-house or through a partner laboratory, and add the instrument, laser wavelengths and libraries.',
    cases: [],
    casesDraft: 'Add 2–3 Raman case examples from the HEM OneDrive (spectrum or map image, any identification table, and a short description).',
  },

  xrd: {
    intro: [
      'X-ray diffraction (XRD) identifies crystalline compounds, not just elements. A beam of monochromatic X-rays, most often copper Kα at 1.5406 Å, is diffracted by the regularly spaced planes of atoms in a crystal. Strong diffracted beams appear only at angles where Bragg’s law, nλ = 2d sin θ, is satisfied, so the pattern of peak positions and intensities records the spacings between atomic planes.',
      'Each crystalline phase has its own pattern, which is matched against reference databases such as the ICDD Powder Diffraction File. This is what makes XRD the natural partner to EDS: EDS can report iron, oxygen and sulfur, while XRD tells whether they are present as magnetite, hematite, pyrite or an iron sulfate. XRD also separates polymorphs with identical chemistry, such as quartz and cristobalite, calcite and aragonite, or anatase and rutile.',
      'Beyond identification, the pattern holds quantitative information. Rietveld refinement estimates the weight fraction of each phase; peak broadening gives crystallite size and microstrain; peak shifts measured at several tilt angles give residual stress; and changes in intensity with orientation give texture. Amorphous content shows as a broad hump rather than sharp peaks.',
      'Different configurations suit different specimens. Powder XRD is the workhorse for powders, scales and ground rock. Micro-XRD focuses the beam onto a small spot for individual particles or areas on a part. Grazing-incidence XRD keeps the beam near the surface to analyze thin films and coatings. Single-crystal XRD solves the full crystal structure of a single grain.',
    ],
    keyPoints: [
      'Phase identification of scales, deposits, corrosion products and minerals',
      'Quantitative phase analysis (Rietveld) and amorphous content',
      'Polymorph identification',
      'Crystallite size, residual stress and texture',
      'Retained austenite in heat-treated steels',
    ],
    figures: [
      fig('xrd-bragg', 'Diagram of X-rays reflecting from two parallel atomic planes separated by spacing d, with angle theta and the extra path length 2d sin theta marked', 'Bragg’s law. Rays reflected from adjacent planes reinforce when the extra path, 2d sin θ, is a whole number of wavelengths. Original diagram, HEM.'),
    ],
    infoTable: {
      caption: 'XRD configurations',
      columns: ['Configuration', 'Specimen', 'Typical question'],
      rows: [
        ['Powder XRD (Bragg-Brentano)', 'Powders, ground scale, rock, flat solids', 'Which crystalline phases, and how much of each?'],
        ['Micro-XRD', 'Small particles or a spot on a part', 'What is this particle or this area?'],
        ['Thin-film / grazing incidence', 'Coatings and films on a substrate', 'What phases are in the coating, and is it textured?'],
        ['Single-crystal XRD', 'One crystal, typically 0.05–0.5 mm', 'What is the full crystal structure?'],
        ['Residual stress (sin²ψ)', 'Machined, welded, shot-peened surfaces', 'How much tensile or compressive stress is locked in?'],
      ],
    },
    standards: [
      { code: 'ASTM D934', title: 'Identification of crystalline compounds in water-formed deposits by X-ray diffraction' },
      { code: 'ASTM E975', title: 'X-ray determination of retained austenite in steel' },
      { code: 'ASTM E915', title: 'Verifying the alignment of X-ray diffraction instrumentation for residual stress measurement' },
      { code: 'ASTM E2860', title: 'Residual stress measurement by X-ray diffraction for bearing steels' },
      { code: 'EN 15305', title: 'Non-destructive testing: residual stress analysis by X-ray diffraction' },
      { code: 'ASTM C1365', title: 'Proportion of phases in portland cement and clinker using XRD' },
      { code: 'ASTM D5357', title: 'Relative crystallinity of zeolite sodium A by X-ray diffraction' },
      { code: 'NIST SRM 640 / 674', title: 'Silicon line position and quantitative-analysis reference materials' },
    ],
    sampleTypes: [
      'Oilfield and boiler scale and deposits',
      'Corrosion products from pipes and vessels',
      'Rock, shale, cuttings and clays',
      'Catalysts, zeolites and pigments',
      'Cement, concrete and refractories',
      'Heat-treated and machined steel parts',
      'Coatings and thin films',
    ],
    materials: [
      { group: 'Oilfield scales', examples: 'Barite, celestite, calcite, gypsum and anhydrite, iron sulfides (pyrrhotite, troilite, mackinawite)' },
      { group: 'Iron oxides', examples: 'Magnetite (Fe₃O₄), hematite (α-Fe₂O₃), goethite and lepidocrocite (FeOOH)' },
      { group: 'Clays and minerals', examples: 'Quartz, illite, kaolinite, chlorite, smectite, feldspars, dolomite' },
      { group: 'Industrial powders', examples: 'Anatase and rutile TiO₂, zeolite 13X and ZSM-5, alumina phases, portland cement clinker' },
      { group: 'Steels', examples: '52100 and 4340 (retained austenite), carburized gear steels such as 8620' },
    ],
    equipment: 'XRD results are interpreted alongside SEM/EDS so that phases and chemistry agree.',
    equipmentDraft: 'Confirm whether XRD is run in-house or through a partner laboratory, and add the instrument, X-ray source and database (for example ICDD PDF).',
    cases: [],
    casesDraft: 'Add 2–3 XRD case examples from the HEM OneDrive (a pattern with identified phases, a phase table, and a short description).',
  },

  metallography: {
    intro: [
      'Metallography reveals the internal structure of a metal: grain size, phases, inclusions, porosity, case depth, coatings, weld zones and cracks. It is the link between how a part was made and how it performs, and it is a core step in nearly every metallurgical failure analysis.',
      'Results are only as good as the preparation. Specimens are cut with an abrasive or precision saw under coolant so the structure is not changed by heat, then mounted in a hot-compression or cold-cast resin to hold edges and coatings flat. They are ground through progressively finer abrasives and polished with diamond and final oxide suspensions to a flat, scratch-free surface free of the deformed layer left by earlier steps.',
      'Etching makes the microstructure visible. Chemical etchants attack grain boundaries and phases at different rates: nital and picral for carbon and low-alloy steels, Kalling’s or glyceregia for stainless steels and nickel alloys, Keller’s reagent for aluminum, Kroll’s reagent for titanium. Electrolytic etches such as 10% oxalic acid reveal sensitized grain boundaries in stainless steels.',
      'The prepared section is examined optically and in the SEM. Grain size, inclusion ratings, phase fractions and layer thicknesses are measured against standard methods, and microhardness indents can be placed on the same section to map hardness across welds or hardened cases.',
    ],
    keyPoints: [
      'Grain size and microstructure (ferrite, pearlite, martensite, austenite, precipitates)',
      'Inclusion content and type',
      'Case depth, decarburization and surface layers',
      'Weld zones: fusion line, heat-affected zone, defects',
      'Crack path, porosity, coating and plating thickness',
    ],
    figures: [
      fig('metallography-workflow', 'Flow diagram of six metallographic preparation steps: section, mount, grind, polish, etch, examine, with typical consumables under each step', 'The metallographic preparation sequence. Each step removes the damage left by the one before. Original diagram, HEM.', 900, 310),
    ],
    infoTable: {
      caption: 'Common etchants and what they reveal',
      columns: ['Etchant', 'Typical composition', 'Used for'],
      rows: [
        ['Nital', '1–5% nitric acid in ethanol', 'Carbon and low-alloy steels: ferrite grain boundaries, pearlite, martensite'],
        ['Picral', '4% picric acid in ethanol', 'Carbon steels and cast iron: carbides and pearlite'],
        ['Kalling’s No. 2', 'CuCl₂, HCl, ethanol', 'Stainless steels and nickel alloys'],
        ['Glyceregia', 'HCl, HNO₃, glycerol', 'Austenitic stainless steels and nickel-base alloys'],
        ['Keller’s reagent', 'HF, HCl, HNO₃ in water', 'Aluminum alloys'],
        ['Kroll’s reagent', 'HF and HNO₃ in water', 'Titanium alloys'],
        ['Oxalic acid 10% (electrolytic)', 'Oxalic acid in water', 'Sensitization screening of stainless steels (ASTM A262 Practice A)'],
      ],
      note: 'Etchants are hazardous and are prepared and used under the lab’s safety procedures.',
    },
    standards: [
      { code: 'ASTM E3', title: 'Guide for preparation of metallographic specimens' },
      { code: 'ASTM E407', title: 'Practice for microetching metals and alloys' },
      { code: 'ASTM E112', title: 'Test methods for determining average grain size' },
      { code: 'ASTM E45', title: 'Determining the inclusion content of steel' },
      { code: 'ASTM E1245', title: 'Inclusion or second-phase content by automatic image analysis' },
      { code: 'ASTM E562', title: 'Volume fraction by systematic manual point count' },
      { code: 'ASTM E1077', title: 'Estimating the depth of decarburization of steel specimens' },
      { code: 'ASTM E384', title: 'Microindentation hardness of materials' },
      { code: 'ASTM A247', title: 'Evaluating the microstructure of graphite in iron castings' },
      { code: 'ASTM A262', title: 'Detecting susceptibility to intergranular attack in austenitic stainless steels' },
      { code: 'ISO 643', title: 'Steels: micrographic determination of the apparent grain size' },
      { code: 'ISO 4967', title: 'Steel: content of non-metallic inclusions, micrographic method' },
    ],
    sampleTypes: [
      'Cracked or fractured components',
      'Welds and brazed joints',
      'Heat-treated, carburized and nitrided parts',
      'Tubes and pipes (wall thickness, internal attack)',
      'Castings and forgings',
      'Plated and coated parts',
      'Additive-manufactured metal parts',
    ],
    materials: [
      { group: 'Carbon and alloy steels', examples: 'A36, 1018, 1045, 4140, 4340, 8620, API 5CT casing (L80, P110)' },
      { group: 'Stainless steels', examples: '304/304L, 316/316L, 410, 17-4 PH, duplex 2205, super duplex 2507' },
      { group: 'Nickel alloys', examples: 'Inconel 600, 625 and 718, Incoloy 825, Hastelloy C-276' },
      { group: 'Copper alloys', examples: 'C110 copper, C260 cartridge brass, C360 free-cutting brass, aluminum bronze, 90/10 Cu-Ni condenser tube' },
      { group: 'Cast irons', examples: 'Gray iron, ductile iron (65-45-12), Ni-Resist' },
      { group: 'Light alloys', examples: 'Aluminum 6061 and 7075, titanium Grade 2 and Ti-6Al-4V' },
    ],
    equipment:
      'HEM prepares specimens for both the optical metallograph and the SEM: sectioning, mounting, grinding to a target thickness, multi-step polishing and etching. The same polished section is examined optically, then in the Prisma E ColorSEM with BSE imaging and EDS, so microstructure and chemistry come from one specimen. HEM’s metallurgist brings more than 40 years of experience in metallurgy, failure and corrosion analysis.',
    equipmentDraft: 'Add the metallograph, saw, mounting press and polisher models if they should be named.',
    cases: cases('metallography'),
  },

  'metallurgical-failure-analysis': {
    intro: [
      'Failure analysis reconstructs how and why a part failed: the origin, the mechanism, and the conditions that drove it. The aim is a root cause that can be acted on, whether that is the wrong material or heat treatment, a weld defect, a corrosive environment, overload, or a design stress concentration, so that the next failure is prevented.',
      'The fracture surface is the primary evidence and is protected from the moment the part is removed. Ductile overload leaves microvoid coalescence: equiaxed dimples in tension and elongated dimples in shear. Brittle fracture shows flat cleavage facets with river patterns. Intergranular fracture follows grain boundaries and points to embrittlement, hydrogen damage, stress corrosion cracking or creep. Fatigue shows beach marks to the eye and striations, one per load cycle, in the SEM.',
      'A sound investigation follows a sequence in which each step tests a hypothesis: service history and visual examination; photo documentation; non-destructive checks; careful sectioning so evidence is not destroyed; SEM fractography; metallographic cross-sections; chemistry of the alloy and of any deposits by EDS and bulk methods; and hardness or mechanical tests. The conclusions must be consistent with all of the evidence.',
      'Environment is often half the story. Deposits and corrosion products on the fracture face, analyzed by EDS, FTIR or XRD, show whether chlorides, sulfides, CO₂, oxygen or bacteria were involved, linking the failure to process conditions as well as to the metal.',
    ],
    keyPoints: [
      'Fracture mode: fatigue, ductile or brittle overload, intergranular, stress corrosion cracking',
      'Fracture origin and crack growth direction',
      'Material verification: chemistry, microstructure and hardness against specification',
      'Contribution of corrosion, wear, welding and manufacturing defects',
      'Actionable root cause and recommendations in a written report',
    ],
    figures: [
      fig('failure-flow', 'Flow chart of the failure analysis process from background and visual examination through fractography, metallography, chemistry and testing to root cause and report', 'A typical metallurgical failure analysis sequence. Steps are chosen for each case, and evidence is preserved before anything destructive is done. Original diagram, HEM.', 900, 340),
    ],
    infoTable: {
      caption: 'Reading a fracture surface',
      columns: ['Fracture mode', 'What it looks like', 'Typical causes'],
      rows: [
        ['Fatigue', 'Beach marks; striations in the SEM; origin at a surface feature', 'Cyclic loading, vibration, stress concentrations, weld toes'],
        ['Ductile overload', 'Dimples (microvoid coalescence); necking and shear lips', 'Single overload beyond strength; undersized or weakened section'],
        ['Brittle overload', 'Flat cleavage facets with river patterns; chevrons pointing to origin', 'Low temperature, high strain rate, embrittled or hard microstructure'],
        ['Intergranular', 'Faceted “rock candy” grains', 'Hydrogen embrittlement, temper embrittlement, SCC, creep, sensitization'],
        ['Stress corrosion cracking', 'Branched cracks; corrosion products on the faces', 'Tensile stress plus a specific environment (chlorides, caustic, H₂S, ammonia)'],
      ],
    },
    standards: [
      { code: 'ASM Handbook Vol. 11', title: 'Failure Analysis and Prevention (reference practice)' },
      { code: 'API RP 571', title: 'Damage mechanisms affecting fixed equipment in the refining industry' },
      { code: 'API RP 585', title: 'Pressure equipment integrity incident investigation' },
      { code: 'API 579-1 / ASME FFS-1', title: 'Fitness-for-service' },
      { code: 'NACE MR0175 / ISO 15156', title: 'Materials for use in H₂S-containing environments in oil and gas production' },
      { code: 'ASTM E1823', title: 'Terminology relating to fatigue and fracture testing' },
      { code: 'ASTM G46', title: 'Examination and evaluation of pitting corrosion' },
      { code: 'ASTM E3 / E407 / E112', title: 'Metallographic preparation, etching and grain size' },
      { code: 'ASTM E384 / E18 / E10', title: 'Microindentation, Rockwell and Brinell hardness' },
      { code: 'ASTM E8 / E23', title: 'Tension testing and Charpy impact testing of metallic materials' },
      { code: 'ASTM E1351', title: 'Production and evaluation of field metallographic replicas' },
    ],
    sampleTypes: [
      'Fractured shafts, bolts, studs and fasteners',
      'Cracked or leaking pipe, tubing and pressure vessels',
      'Failed welds and weld overlays',
      'Pump, valve and compressor components',
      'Downhole tools, drill pipe and sucker rods',
      'Springs, gears and bearings',
      'Heat exchanger and boiler tubes',
    ],
    materials: [
      { group: 'Oil and gas tubulars', examples: 'API 5CT J55, L80, N80, P110; API 5L X52–X70; 4130 and 4140 drill collars and subs' },
      { group: 'Corrosion-resistant alloys', examples: '13Cr and super 13Cr, duplex 2205, Inconel 718 and 725, Monel K-500' },
      { group: 'Fasteners', examples: 'ASTM A193 B7, A320 L7, A194 2H nuts, SAE Grade 8, ASTM F3125 (A325, A490) structural bolts' },
      { group: 'Process equipment', examples: 'Carbon steel A106 B, 1¼Cr-½Mo and 9Cr-1Mo, 304/316 stainless, copper-nickel and admiralty brass tubing' },
      { group: 'Castings', examples: 'Ductile iron, CF8M cast stainless, WCB cast carbon steel' },
    ],
    equipment:
      'HEM combines SEM fractography on the Prisma E ColorSEM (stage tilt to +90° to view fracture features from the best angle), EDS of fracture faces and deposits, metallographic cross-sections, and Vickers microhardness. HEM’s metallurgist has more than 40 years of experience and has determined the cause of failures due to fatigue, overload, welding, corrosion and hydrogen damage in metallic and non-metallic parts. Each investigation ends in a report with micrographs, data and a root-cause conclusion.',
    cases: [...cases('failure-analysis'), ...cases('corrosion', 'Corrosion and scale caught on a process filter')],
  },
};
