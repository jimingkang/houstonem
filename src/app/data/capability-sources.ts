/**
 * Generated from the "HEM capabilities" pages (Downloads/HEM capabilities): which
 * capability shows which page, the page's name in that site map, and the first
 * sentence of its introduction for the index cards. The page content itself lives in
 * public/capabilities/<source>.json, made by scripts/capabilities-import.py.
 */
export interface CapabilitySource { source: string; name: string | null; summary: string }
export interface CategoryOverview { source: string; title: string; summary: string }

export const CAPABILITY_SOURCES: Record<string, CapabilitySource> = {
  "sem": {
    "source": "sem-eds",
    "name": "SEM: high vacuum, low vacuum, ESEM and ColorSEM",
    "summary": "SEM-EDS shows what a surface looks like from millimetres down to tens of nanometres, and which elements are present at each feature you can see."
  },
  "eds": {
    "source": "sem-eds",
    "name": "EDS: spot, area, line scan and elemental mapping",
    "summary": "SEM-EDS shows what a surface looks like from millimetres down to tens of nanometres, and which elements are present at each feature you can see."
  },
  "fib-sem": {
    "source": "tem",
    "name": null,
    "summary": "See inside a material at the scale where its behaviour is decided: the interface between a coating and its substrate, the boundary between particles, a precipitate in a grain, a defect a few nanometres across."
  },
  "stem": {
    "source": "tem",
    "name": null,
    "summary": "See inside a material at the scale where its behaviour is decided: the interface between a coating and its substrate, the boundary between particles, a precipitate in a grain, a defect a few nanometres across."
  },
  "tem-hrtem": {
    "source": "tem",
    "name": "TEM and high-resolution TEM",
    "summary": "See inside a material at the scale where its behaviour is decided: the interface between a coating and its substrate, the boundary between particles, a precipitate in a grain, a defect a few nanometres across."
  },
  "ftir": {
    "source": "ftir",
    "name": "FTIR, ATR, micro-FTIR and IR microscopy",
    "summary": "Infrared spectroscopy identifies what a material is made of at the molecular level: the polymer in a failed seal, the oil in a deposit, the coating on a part, the fibre on a device."
  },
  "raman": {
    "source": "raman",
    "name": "Raman spectroscopy and microscopy",
    "summary": "Raman spectroscopy reads the vibrations of chemical bonds from laser light scattered by a sample."
  },
  "nmr": {
    "source": "nmr",
    "name": "NMR: identification and quantification",
    "summary": "Identify organic compounds, measure the composition of a liquid or dissolved sample without a calibration standard for each component, and see equilibria and reaction products as they exist in solution."
  },
  "xps": {
    "source": "xps",
    "name": "XPS / ESCA surface analysis",
    "summary": "Find out what is on the outermost few nanometres of a material and in what chemical form: the oxide film that makes stainless steel passive, a contaminant layer that stops a bond or a coating from holding, the oxidation state of a catalyst, or whether a trace of silicon is a carbide or a silicone."
  },
  "fluorescence-spectrometry": {
    "source": "fluorescence-spectrometry",
    "name": "Fluorescence spectrometry",
    "summary": "Fluorescence spectrometry measures the light that a molecule re-emits after absorbing ultraviolet or visible light."
  },
  "xrd": {
    "source": "xrd",
    "name": "XRD: powder, micro, thin-film and single-crystal",
    "summary": "Elemental methods tell you a scale contains calcium, sulfur and oxygen."
  },
  "xrf": {
    "source": "xrf",
    "name": "XRF: ED, WD, handheld and micro-XRF",
    "summary": "XRF measures which elements a material contains, and how much of each, from the characteristic X-rays its atoms emit under an X-ray beam."
  },
  "gc-ms": {
    "source": "gc-ms",
    "name": "GC-MS",
    "summary": "Separate the volatile and semi-volatile organic compounds in a liquid, extract, gas or residue, and identify each one from where it elutes and how it fragments."
  },
  "lc-ms": {
    "source": "lc-ms",
    "name": "LC-MS",
    "summary": "Separate the compounds that gas chromatography cannot carry, because they are too polar, too large, ionic or heat-sensitive, and weigh each one as an intact ion."
  },
  "gpc": {
    "source": "gpc",
    "name": "GPC",
    "summary": "Measure the molar-mass distribution of a polymer, resin, oligomer or heavy oil fraction by separating its molecules by size."
  },
  "ht-gpc": {
    "source": "ht-gpc",
    "name": "High-temperature GPC",
    "summary": "Polyethylene and polypropylene dissolve only when hot, so their molar-mass distribution is measured in trichlorobenzene at 140–160 °C."
  },
  "hardness-metals": {
    "source": "hardness",
    "name": "Hardness of metals: Vickers, Knoop, Rockwell",
    "summary": "A hardness number is the cheapest mechanical test there is, and one of the most informative when the indent is put in the right place."
  },
  "icp-oes": {
    "source": "icp-oes",
    "name": "ICP-OES",
    "summary": "Measure some seventy elements in one solution, from majors at percent level to traces at micrograms per litre."
  },
  "icp-ms": {
    "source": "icp-ms",
    "name": "ICP-MS",
    "summary": "Elements at nanograms per litre in waters, digests and high-purity chemicals, with isotope information that no optical method gives."
  },
  "ion-chromatography": {
    "source": "ion-chromatography",
    "name": "Ion chromatography",
    "summary": "Measure the ions themselves: chloride rather than total chlorine, sulfate rather than total sulfur, nitrate and nitrite separately, formate and acetate apart from other carbon."
  },
  "chons-leco": {
    "source": "chons",
    "name": "CHONS combustion analysis",
    "summary": "The bulk fractions of the elements that make up organic matter, fuels, polymers and the organic part of solids."
  },
  "spark-oes": {
    "source": "spark-oes",
    "name": "Spark OES",
    "summary": "The full composition of a solid steel, stainless, nickel, copper or aluminium alloy in one burn, including the light elements that decide its grade: carbon, phosphorus, sulfur and, in steels, nitrogen."
  },
  "deposits": {
    "source": "deposits",
    "name": "Deposits, scale and water chemistry",
    "summary": "Find out what a scale, corrosion product or process deposit is made of, how it formed and what will remove it, and whether a water will scale before it does."
  },
  "tga": {
    "source": "tga",
    "name": "TGA",
    "summary": "Weigh a few milligrams of material continuously while heating it in a chosen gas, and every mass change becomes a measurement: moisture and solvent, oil and polymer, carbon that only burns, the ash that remains, and the temperature at which each one goes."
  },
  "tga-ms": {
    "source": "tga-ms",
    "name": "TGA-MS",
    "summary": "A TGA tells you how much mass leaves a sample and when; a mass spectrometer on the furnace exhaust tells you what it is."
  },
  "dsc": {
    "source": "dsc",
    "name": "DSC",
    "summary": "Measure the heat a few milligrams of material absorb or release as they are heated and cooled, and the curve shows when it softens, melts, crystallises, freezes or cures, and how much energy each event involves."
  },
  "bet": {
    "source": "bet",
    "name": "BET surface area",
    "summary": "Nitrogen adsorbed at 77 K measures the surface a gram of powder exposes, whether it lies on fine particles or inside pores."
  },
  "mercury-porosimetry": {
    "source": "mercury-porosimetry",
    "name": "Mercury porosimetry",
    "summary": "Mercury enters a pore only when pushed, and the pressure needed tells the size of the entrance."
  },
  "phase-analysis": {
    "source": "phase-analysis",
    "name": "Phase analysis",
    "summary": "A material's properties follow from its phases: the minerals in an abrasive, the carbides and pores in a sintered tool, the second phases and voids in a printed metal part."
  },
  "sem-image-psd": {
    "source": "sem-psd",
    "name": "Size and shape distribution by SEM image analysis",
    "summary": "The scanning electron microscope sees particles from tens of nanometres to millimetres, one at a time, with their outlines resolved."
  },
  "laser-psd": {
    "source": "psd",
    "name": "Laser diffraction PSD",
    "summary": "Particle size controls how a powder flows, packs, settles, reacts, filters and seals, and particle shape decides how it passes a sieve, bridges a fracture or wears a pump."
  },
  "shore-hardness": {
    "source": "shore-hardness",
    "name": "Shore hardness (A, B, C, D)",
    "summary": "Shore hardness is the most widely specified property of a rubber part and the quickest check on a plastic one."
  },
  "polymer-mechanical": {
    "source": "polymer-mechanical",
    "name": "Mechanical properties of polymers and composites",
    "summary": "A tensile test looks like the simplest measurement in a laboratory: pull until it breaks."
  },
  "dma": {
    "source": "dma",
    "name": "DMA",
    "summary": "DMA applies a small oscillating force to a specimen and measures how much of the deformation is stored elastically and how much is lost as heat."
  },
  "metallurgical-failure-analysis": {
    "source": "metallurgical-failure",
    "name": "Metallurgical failure analysis",
    "summary": "Find the mechanism and the root cause of a cracked, broken, leaking or worn metal component, and the evidence to act on it."
  },
  "polymer-failure-analysis": {
    "source": "polymer-failure",
    "name": "Polymer and composite failure analysis",
    "summary": "Find out why a plastic pipe, fitting, hose, seal, housing or composite part cracked, softened, swelled, embrittled or delaminated."
  }
};

export const CATEGORY_OVERVIEWS: Record<string, CategoryOverview> = {
  "molecular-spectroscopy": {
    "source": "spectroscopy",
    "title": "Molecular spectroscopy",
    "summary": "Five spectroscopies, one question: what is this material made of, and how are its atoms bonded?"
  },
  "chromatography-mass-spectrometry": {
    "source": "chromatography",
    "title": "Chromatography and mass spectrometry",
    "summary": "Separate a mixture into its components, then identify, measure or size each one."
  },
  "elemental-analysis": {
    "source": "elemental",
    "title": "Elemental and inorganic analysis",
    "summary": "Which elements a material contains and how much of each, from majors in weight percent to impurities at nanograms per litre."
  },
  "thermal-physical-chemistry": {
    "source": "thermal",
    "title": "Thermal and physical chemistry",
    "summary": "Heat a material on a controlled programme and record its mass, heat flow, evolved gases or stiffness; probe its solid structure with gas adsorption and mercury intrusion."
  },
  "polymers-composites": {
    "source": "polymers",
    "title": "Polymers and composites",
    "summary": ""
  }
};
