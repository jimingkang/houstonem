/**
 * Expert content for each service page: a domain overview, HEM's expertise range,
 * and project examples.
 *
 * Sources for anything HEM-specific:
 * - Instrument data: the "Equipment & Experimental" section of HEM's own SEM-EDS
 *   reports (Thermo Fisher Prisma E ColorSEM, UltraDry EDS with Pathfinder) and the
 *   data bars printed on HEM micrographs.
 * - Project examples: HEM lab reports and micrographs in the HEM Marketing OneDrive
 *   folder, and captions on houstonem.com. Client names and job numbers are left out.
 * General domain science is written from standard materials-science knowledge.
 *
 * Anything not backed by a source carries a `draft` note, which the page shows as a
 * visible "[Draft: confirm]" line until the lab confirms or supplies the facts.
 */

export interface SpecRow {
  term: string;
  value: string;
  /** Set when the value still needs the lab's confirmation. */
  draft?: string;
}

export interface CaseImage {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption: string;
}

export interface CaseTable {
  caption: string;
  columns: string[];
  rows: string[][];
  note?: string;
}

export interface CaseStudy {
  title: string;
  image?: CaseImage;
  table?: CaseTable;
  /** Challenge and how HEM helped, 3-4 lines. */
  text: string;
  draft?: string;
}

export interface ServiceExpertise {
  overview: string[];
  expertiseIntro: string;
  specs: SpecRow[];
  cases: CaseStudy[];
}

const caseImg = (name: string, alt: string, caption: string, width = 1200, height = 855): CaseImage => ({
  src: name.startsWith('/') ? name : `/images/cases/${name}.jpg`,
  alt,
  caption,
  width,
  height,
});

/** Shared rows taken from HEM's report equipment section. */
const SEM_ROWS = {
  instrument: { term: 'Instrument', value: 'Thermo Fisher Scientific Prisma E ColorSEM with ChemiSEM live color element mapping; tungsten thermionic source' },
  voltage: { term: 'Accelerating voltage', value: '200 V to 30 kV' },
  resolution: { term: 'Rated resolution', value: '3.0 nm at 30 kV (SE, high vacuum); 8.0 nm at 3 kV' },
  magnification: { term: 'Magnification', value: '6 x to beyond 1 000 000 x; HEM micrographs up to 200 000 x' },
  vacuum: { term: 'Vacuum modes', value: 'High vacuum (< 6 × 10⁻⁴ Pa), Low Vacuum (10–130 Pa) and ESEM (10–4 000 Pa)' },
  detectors: { term: 'Detectors', value: 'Everhart-Thornley SE (ETD), low-vacuum SE (LVD/GSED), concentric backscatter (CBS), lens-mounted DBS, IR-CCD chamber camera and Nav-Cam' },
  stage: { term: 'Stage and loading', value: '5-axis motorized eucentric stage: X/Y 110 mm, Z 65 mm, tilt −15° to +90°; up to 18 × 12 mm or 6 × 25 mm stubs per load' },
  frame: { term: 'Image size', value: 'Up to 6 144 × 4 096 pixels, with drift-compensated frame integration' },
  eds: { term: 'EDS detector', value: 'UltraDry silicon drift detector (129 eV energy resolution) with Pathfinder software' },
  edsModes: { term: 'EDS modes', value: 'Point, line, area, element mapping and automated particle analysis' },
  experience: { term: 'Experience', value: '40+ years in metallurgy, failure analysis and corrosion analysis' },
} satisfies Record<string, SpecRow>;

export const SERVICE_EXPERTISE: Record<string, ServiceExpertise> = {
  sem: {
    overview: [
      'A scanning electron microscope rasters a focused electron beam across the specimen and builds an image from the signals that come back. Secondary electrons (SE) have energies below about 50 eV and escape only from the top few nanometers, so they map topography: fracture features, porosity, particle shape and surface finish. Backscattered electrons (BSE) are beam electrons scattered back out of the specimen; their yield rises with average atomic number, so BSE images separate phases, inclusions and coatings by composition.',
      'Imaging conditions are a trade-off. Low accelerating voltage keeps the interaction volume shallow and shows true surface detail; higher voltage improves signal and resolution and is needed to excite X-rays for EDS. Working distance, beam current and detector choice decide the balance between resolution, depth of field and signal. The SEM’s depth of field is far larger than an optical microscope at the same magnification, which is why rough fracture surfaces and powders can be in focus across the whole field.',
      'Non-conductive materials such as polymers, ceramics, rock and biological specimens build up charge under the beam. In Low Vacuum mode a small gas pressure in the chamber neutralizes that charge, so these materials can be imaged as received, without a conductive coating that would hide fine surface detail or add elements to the EDS spectrum.',
    ],
    expertiseIntro:
      'HEM’s SEM switches between three vacuum modes, so metals, plastics, wet or oily residues and geological materials can all be examined on the same instrument, usually without coating.',
    specs: [SEM_ROWS.instrument, SEM_ROWS.voltage, SEM_ROWS.resolution, SEM_ROWS.magnification, SEM_ROWS.vacuum, SEM_ROWS.detectors, SEM_ROWS.stage, SEM_ROWS.frame],
    cases: [
      {
        title: 'Measuring silica nanoparticles at 200 000 x',
        image: caseImg('silica-nanoparticles-200kx', 'SEM image of silica nanoparticles at 200 000 x with particle diameters from 31.96 nm to 75.97 nm marked', 'Silica nanoparticle powder, ETD secondary electron image at 30 kV, 19 pA, 200 000 x. Individual particles measured at 31.96 to 75.97 nm.'),
        text:
          'HEM was asked to image a nominally 40 nm silica powder. Particles this small blur together at routine magnification, so HEM imaged the powder at 30 kV with a low 19 pA beam current to keep the probe fine, reached 200 000 x, and measured individual particles directly on the image, between about 32 nm and 76 nm.',
      },
      {
        title: 'Imaging delicate diatoms from Galveston sea water',
        image: caseImg('/images/seawater.jpg', 'SEM image of Skeletonema costatum diatoms from Galveston sea water', 'Skeletonema costatum diatoms filtered from Galveston sea water.', 900, 675),
        text:
          'Diatoms are microscopic algae with fine silica shells that collapse or charge easily. HEM filtered sea water from Galveston and imaged the chains of Skeletonema costatum so their delicate shell structure and the links between cells are visible, the kind of image used for environmental and research work.',
      },
    ],
  },

  eds: {
    overview: [
      'Energy Dispersive Spectroscopy (EDS) identifies elements from the characteristic X-rays emitted when the electron beam ejects inner-shell electrons. Each element emits X-rays at fixed energies (K, L and M lines), so a spectrum is a fingerprint of the elements present in the analyzed volume. A silicon drift detector (SDD) counts these X-rays quickly and with good energy resolution, which makes live element mapping practical.',
      'Good EDS work depends on physics, not just software. The beam energy must be well above the line being excited, typically 1.5 to 2 times the edge energy, so 15–20 kV is used for most metals. At 20 kV the X-rays come from a volume about a micrometer deep and wide, which sets the smallest feature that can be analyzed on its own. Overlapping lines must be resolved with care: sulfur Kα, molybdenum Lα and lead Mα sit within about 50 eV of each other, as do titanium Kα and barium Lα.',
      'Standardless results are semi-quantitative: they are reliable for identifying phases and comparing areas, while light elements such as carbon and oxygen carry larger uncertainty. Reporting weight and atomic percent side by side, and relating the numbers to likely compounds (oxides, sulfates, chlorides, carbides), turns a spectrum into an answer.',
    ],
    expertiseIntro:
      'HEM reports elemental spectra, semi-quantitative weight and atomic percent tables, and x-ray maps overlaid on the SEM image, and interprets them as compounds and sources, not just element lists.',
    specs: [
      SEM_ROWS.eds,
      SEM_ROWS.edsModes,
      { term: 'Live mapping', value: 'ChemiSEM shows elements in color, in real time, while the specimen is being navigated' },
      { term: 'Elements', value: 'Carbon to uranium' },
      { term: 'Typical conditions', value: '10–20 kV, 0.19–3.6 nA (from HEM micrograph data bars)' },
      { term: 'Reporting', value: 'Spectra, weight % and atomic % tables, element maps and compound identification' },
      SEM_ROWS.vacuum,
    ],
    cases: [
      {
        title: 'Composition of four unknown particulate specimens',
        table: {
          caption: 'Summary of SEM/EDS findings for four specimens in an unknown matrix',
          columns: ['Specimen', 'Main composition found', 'Most particles'],
          rows: [
            ['1', 'High carbon and sulfur; environmental dust (silica, Na, Mg, Ca, Al); minor Ni, Ba, Fe', '5–30 µm'],
            ['2', 'High carbon and sulfur; environmental dust; minor Ni, Ba, Fe', '5–25 µm'],
            ['3', 'Carbon, sulfur and minor nickel', '10–40 µm'],
            ['4', 'Mostly C–O organics, high sulfur; residual Ca, Fe, Ni, Si, Na, Zn, Ba, Mg particles', '< 5–15 µm'],
          ],
        },
        text:
          'A client sent four liquids containing particles of unknown origin. HEM rinsed each with isopropanol, deposited the solids on polished aluminum stubs, and ran EDS on several areas of each specimen. The tables separated sulfur-rich carbon particles from ordinary environmental dust and showed which specimens carried nickel and barium, giving the client a clear picture of each stream.',
      },
    ],
  },

  'failure-analysis': {
    overview: [
      'Failure analysis reconstructs how and why a part failed: the origin, the mechanism and the conditions that drove it. The fracture surface is the primary evidence. Ductile overload leaves microvoid coalescence (equiaxed dimples in tension, elongated shear dimples in shear); brittle fracture shows cleavage facets with river patterns; intergranular fracture follows grain boundaries and points to embrittlement, hydrogen damage, stress corrosion cracking or creep; fatigue shows beach marks at low magnification and striations, one per load cycle, in the SEM.',
      'A sound investigation follows a sequence: service history and visual examination, documentation, careful sectioning so that evidence is not destroyed, fractography, metallographic cross-sections, chemistry of the alloy and of any deposits, and hardness. Each step tests a hypothesis, and the conclusions must be consistent with all of them.',
      'The goal is a root cause that can be acted on: wrong material or heat treatment, a weld defect, a corrosive environment, overload, or a design stress concentration. That is what prevents the next failure.',
    ],
    expertiseIntro:
      'HEM’s metallurgist has determined the cause of failures due to corrosion, fatigue, overload and welding, using SEM fractography, EDS, metallography and microhardness on metallic and non-metallic parts. HEM’s fracture gallery includes weld fatigue, ductile cast iron with excessive graphite, ductile and shear dimples, and intergranular fracture from hydrogen attack.',
    specs: [
      SEM_ROWS.experience,
      { term: 'Fracture modes', value: 'Fatigue, overload (ductile and brittle), intergranular, weld and corrosion-assisted failures' },
      { term: 'Methods', value: 'SEM fractography, EDS of fracture surfaces and deposits, metallographic cross-sections, Vickers microhardness' },
      { term: 'Stage tilt', value: '−15° to +90°, for viewing fracture features from the best angle' },
      { term: 'Deliverable', value: 'Report with micrographs, EDS data and a root-cause conclusion' },
    ],
    cases: [
      {
        title: 'Tracing a crack through a tube wall',
        image: caseImg('crack-path-3140x', 'Metallographic image of a branching crack through a copper-colored metal at high magnification', 'Polished cross-section showing the crack path through the metal, 3 140 x (20 µm scale bar).', 1200, 900),
        text:
          'A cracked component needed a cause, not just a description. HEM sectioned through the crack, polished the cross-section and followed the crack path at high magnification to see whether it ran along or across the grains and what filled it, evidence that separates fatigue, corrosion-assisted cracking and overload.',
        draft: 'Confirm the part, alloy and the cause HEM reported for this crack.',
      },
      {
        title: 'Intergranular fracture surface',
        image: caseImg('/images/failure.jpg', 'SEM image of an intergranular fracture surface at 500 x', 'Fracture surface showing intergranular morphology, ETD image at 20 kV, 500 x.', 1200, 855),
        text:
          'The fracture surface shows grains separated along their boundaries, a signature of embrittlement rather than simple overload. HEM documents this morphology with the SEM and combines it with EDS and metallography to find what weakened the boundaries.',
        draft: 'Confirm the part and the root cause found for this fracture.',
      },
    ],
  },

  corrosion: {
    overview: [
      'Corrosion engineering classifies attack into recognized forms: uniform attack, galvanic corrosion, pitting, crevice corrosion, intergranular corrosion, selective leaching (such as dezincification of brass), erosion corrosion and stress corrosion cracking, with microbiologically influenced corrosion (MIC) often added. Each form has a different cause and a different fix, so identifying the form is the first step.',
      'The corrosion products record the environment. Chlorides concentrated in pits point to chloride pitting of stainless steels; iron sulfides indicate H₂S or sulfate-reducing bacteria; iron carbonate suggests CO₂ (sweet) corrosion; layered iron oxides indicate oxygen attack. Barium and strontium sulfates, calcium carbonate and silica are common scales and deposits that create crevices underneath them.',
      'SEM shows the morphology of the attack (pit shape, grain-boundary attack, cracking) and EDS identifies the chemistry of the products in the pit or crevice, so the mechanism can be named and the prevention can be targeted: material selection, inhibitors, coatings or process changes.',
    ],
    expertiseIntro:
      'HEM analyzes corrosion products in pits, crevices and deposits, and answers the practical questions: what caused this material to corrode, which corrosive elements are present, and whether corrosion caused it to break.',
    specs: [
      SEM_ROWS.experience,
      { term: 'Corrosion forms', value: 'Pitting, crevice, galvanic, intergranular, dezincification, erosion corrosion, stress corrosion cracking' },
      { term: 'Product chemistry', value: 'Oxides, sulfides, chlorides, sulfates and carbonates identified by EDS weight % and atomic %' },
      { term: 'Deposits', value: 'Filter, strainer and under-deposit material imaged and mapped in color' },
      SEM_ROWS.eds,
    ],
    cases: [
      {
        title: 'Corrosion and scale caught on a process filter',
        image: caseImg('filter-deposits-1000x', 'ColorSEM element map of mixed deposit particles from a filter at 1 000 x with six analysis areas marked', 'Deposit particles from a filter, ColorSEM map at 20 kV, 1 000 x. Numbered boxes are the EDS areas in the table.'),
        table: {
          caption: 'Semi-quantitative EDS, weight % (main elements)',
          columns: ['Area', 'Identified as', 'Key elements'],
          rows: [
            ['1, 2', 'Barium sulfate', 'Ba 46.9–51.9, S 12.1–13.3, O 31.5–35.0'],
            ['3', 'Nickel', 'Ni 82.7, O 12.6'],
            ['4', 'Iron / iron oxide', 'Fe 61.1, O 29.6'],
            ['5', 'Stainless steel', 'Fe 28.3, Cr 18.2, Ni 9.5, Cl 11.2'],
            ['6', 'Sulfur', 'S 68.9'],
          ],
        },
        text:
          'A client found mixed debris on filters and needed to know where it came from. HEM mapped the deposit in color and analyzed each particle type. The result separated barium sulfate scale from metal debris: stainless steel carrying chlorine, iron oxide, nickel and elemental sulfur, pointing to corrosion of steel components alongside scale from the process stream.',
      },
    ],
  },

  coatings: {
    overview: [
      'A coating only protects if its thickness, structure and adhesion are right. Cross-sections are the reference method: the part is sectioned, mounted and polished so every layer, the substrate and the interfaces can be measured. In backscattered electron images, layers of different composition show different brightness, so zinc, nickel, chromium, primers and topcoats separate clearly.',
      'Common defects are porosity, pinholes, cracks, uneven thickness, oxides or contamination at the interface, and delamination between layers. EDS identifies each layer’s chemistry and maps elements across the interface, revealing interdiffusion, corrosion under the coating, or a contaminant that caused poor adhesion.',
      'Thickness is reported in micrometers or mils (1 mil = 25.4 µm). Coating systems range from thin conversion and electroplated layers of a few micrometers to galvanizing, powder coatings and thermal spray layers tens to hundreds of micrometers thick.',
    ],
    expertiseIntro:
      'HEM examines coatings on metals and plastics for thickness, layers, porosity, pinholes and interface oxides or contaminants, and maps each layer’s composition with EDS.',
    specs: [
      { term: 'Thickness', value: 'Layer-by-layer measurement on polished cross-sections, reported in µm or mils' },
      { term: 'Contrast', value: 'Backscattered electron (CBS) imaging to separate layers by composition' },
      { term: 'Chemistry', value: 'EDS point analysis, line scans and maps across layers and interfaces' },
      { term: 'Defects', value: 'Porosity, pinholes, cracks, delamination and interface contamination' },
      SEM_ROWS.resolution,
    ],
    cases: [
      {
        title: 'Two-layer coating thickness',
        image: caseImg('/images/cases/coating-layers-1000x.jpg', 'SEM cross-section of two coating layers measured at 0.70 mils and 0.62 mils at 1 000 x', 'Cross-section at 1 000 x: top layer 0.70 mil, second layer 0.62 mil, with EDS areas 1 to 3.', 434, 245),
        text:
          'The client needed each coating layer measured separately. HEM imaged a polished cross-section at 1 000 x, measured the layers at 0.70 mil (about 17.8 µm) and 0.62 mil (about 15.7 µm), and analyzed each layer and the substrate with EDS to confirm what each one was.',
        draft: 'Confirm the coating system and substrate for this example.',
      },
      {
        title: 'Delaminated powder coat over galvanizing',
        table: {
          caption: 'Findings on a zinc and powder-coated carbon steel part',
          columns: ['Observation', 'Result'],
          rows: [
            ['Galvanic (zinc) layer, BSE image', 'Average thickness 70.8'],
            ['Delaminated area, ColorSEM map', 'High titanium concentration between the layers'],
          ],
        },
        text:
          'A two-layer system of zinc plus powder coating on carbon steel was peeling. HEM measured the zinc layer in BSE and mapped the delaminated area in color. Titanium concentrated between the layers, showing where the bond had failed and pointing the investigation at the topcoat interface.',
        draft: 'houstonem.com gives the zinc thickness as “70.8MM”: confirm the unit (µm?) and add the image if wanted.',
      },
    ],
  },

  'pdc-analysis': {
    overview: [
      'Polycrystalline diamond compact (PDC) cutters are made by sintering diamond grit onto a tungsten carbide–cobalt (WC-Co) substrate at high pressure and high temperature. Cobalt sweeps from the substrate into the diamond layer and acts as the catalyst that bonds the grains, so the finished diamond table contains cobalt in the pores between diamond grains.',
      'That cobalt is a weakness in service. It expands faster than diamond when heated and promotes back-conversion of diamond to graphite at high temperature, so cutters crack and wear faster at the cutting edge. Manufacturers therefore leach cobalt from the working surface. Leach depth, and how uniform the leach front is, are key quality measures.',
      'In a backscattered electron image of a cross-section, cobalt-filled regions are bright and leached diamond is dark, so the leach front can be seen and measured. An EDS map confirms where cobalt and tungsten remain, and also shows the diamond-to-substrate interface and any defects.',
    ],
    expertiseIntro:
      'HEM measures PDC leach depth and the physical structure of the diamond table, and produces EDS element maps of binder and catalyst distribution, for quality control and product development.',
    specs: [
      { term: 'Measurements', value: 'Leach depth, diamond table structure, morphology and weight ratio of PDC' },
      { term: 'Element maps', value: 'Fast EDS mapping of cobalt, tungsten and other binder elements' },
      { term: 'Related materials', value: 'Tungsten carbide, cobalt binder and hardfacing powders' },
      SEM_ROWS.detectors,
      SEM_ROWS.eds,
    ],
    cases: [
      {
        title: 'Sorting tungsten carbide and nickel alloy spheres',
        image: caseImg('wc-ni-spheres-200x', 'ColorSEM map of large tungsten carbide spheres and small nickel-chromium spheres at 200 x', 'ColorSEM map at 20 kV, 200 x. Large spheres are WC with Co binder; blue spheres are Ni + Cr.'),
        table: {
          caption: 'Semi-quantitative EDS, weight %',
          columns: ['Particles', 'Avg. dia., µm', 'W', 'Co', 'Ni', 'Cr'],
          rows: [
            ['Large spheres: WC with Co binder', '360.6', '22.00', '19.70', '–', '–'],
            ['Small orange spheres: WC', '68.0', '55.16', '0.50', '3.33', '0.32'],
            ['Small blue spheres: Ni + Cr', '84.7', '3.96', '0.88', '66.43', '6.45'],
            ['Purple spheres: Ni + Cr', '77.8', '5.53', '1.23', '55.69', '5.28'],
          ],
        },
        text:
          'A drill-bit materials supplier had a mix of carbide and alloy spheres and needed each component identified. HEM mapped the blend in color, measured average diameters, and analyzed each sphere type. EDS confirmed cobalt-bonded WC in the large spheres, plain WC in the small ones, and nickel-chromium alloy spheres.',
      },
      {
        title: 'Leach depth on a PDC cutter',
        text:
          'HEM measures the leached layer on sectioned PDC cutters and maps cobalt through the diamond table, as shown on houstonem.com.',
        draft: 'Add the leach-depth image (houstonem.com/images/services/PDC-measurement.jpg) and the measured depth.',
      },
    ],
  },

  'particle-analysis': {
    overview: [
      'Particle analysis answers three questions at once: how big, what shape and what composition. In the SEM, each particle is detected from image contrast, usually in backscattered electrons, measured, and then analyzed by EDS. Size is commonly reported as the equivalent circular diameter, the diameter of a circle with the same projected area, alongside aspect ratio and other shape descriptors.',
      'Statistics matter. A distribution needs enough particles to be representative, and it must be stated whether it is number-based or area- or volume-weighted, because a few large particles can dominate mass while many fine ones dominate count. Dispersion on the stub must separate agglomerates without fractionating the powder.',
      'Phase identification combines chemistry and contrast: BSE brightness separates phases by atomic number, and EDS confirms what each phase is. This is how inclusions in metals, contaminants in powders and wear debris in fluids are classified by type and counted.',
    ],
    expertiseIntro:
      'HEM identifies phases from chemistry and structure, measures features down to 50 nm, and runs automated particle size and composition analysis with Pathfinder software.',
    specs: [
      { term: 'Smallest features', value: 'Down to 50 nm; individual nanoparticles measured at 200 000 x' },
      { term: 'Size metric', value: 'Equivalent circular diameter, number-based distribution with cumulative %' },
      { term: 'Statistics', value: 'Fields scanned until at least 100 particles are identified per specimen' },
      { term: 'Classification', value: 'Each particle typed by EDS composition and counted by size class' },
      SEM_ROWS.edsModes,
    ],
    cases: [
      {
        title: 'Particle size distribution of catalyst particles',
        image: caseImg('particle-size-frame', 'Particle detection frame with each particle shown in a different color', 'Example Pathfinder detection frame: each particle is outlined in its own color before sizing.', 512, 340),
        table: {
          caption: 'Number-based size distribution, specimen 1 (equivalent diameter)',
          columns: ['Size, µm', '%', 'Cumulative %'],
          rows: [
            ['0–5', '5.8', '5.8'],
            ['5–10', '13.4', '19.2'],
            ['10–15', '22.8', '42.0'],
            ['15–20', '17.0', '58.9'],
            ['20–25', '14.3', '73.2'],
            ['25–30', '10.7', '83.9'],
            ['30–60', '12.1', '96.0'],
            ['> 60', '4.0', '100.0'],
          ],
        },
        text:
          'A client needed both size and composition for four particulate specimens. HEM dispersed each on a polished aluminum stub, scanned fields until at least 100 particles were measured, and reported a number-based distribution with composition for each. In specimen 1 most particles fell between 5 and 30 µm, with a median of about 17 µm.',
      },
    ],
  },

  contamination: {
    overview: [
      'Contamination analysis starts with isolating the foreign material without changing it. Liquids and oils are diluted with a suitable solvent and filtered so particles collect on a membrane; residues are lifted from surfaces; inclusions are sectioned out of solids. The solids are then imaged and analyzed particle by particle.',
      'Composition usually reveals the source. Iron with chromium and nickel points to stainless steel wear; copper, tin and lead to bearings and bronze parts; silicon and aluminum to dust or sand; sodium and chlorine to salt; iron sulfide to sour service or bacterial activity. In gas and liquid pipelines, fine black iron sulfide and oxide is a common contaminant.',
      'Counting particles by type and size turns an identification into evidence: which contaminant dominates, how fine it is, and whether it can pass a given filter. When EDS shows mainly carbon and oxygen, the material is organic and Micro FT-IR is the next step.',
    ],
    expertiseIntro:
      'HEM identifies contaminants in solids and liquids, including oil: liquids are diluted, filtered and dried, and the solids are classified by composition and size.',
    specs: [
      { term: 'Matrices', value: 'Oils, fuels, process liquids, gels, filter and strainer deposits, surfaces' },
      { term: 'Preparation', value: 'Solvent dilution, filtration and drying; deposition on polished stubs' },
      { term: 'Output', value: 'Particle counts by material class and size, with representative images' },
      SEM_ROWS.edsModes,
      SEM_ROWS.vacuum,
    ],
    cases: [
      {
        title: 'Why a process liquid turned black',
        image: caseImg('/images/liquids-oils.jpg', 'ColorSEM element map of residue filtered from a black liquid at 2 000 x', 'Residue filtered from the liquid, ColorSEM map (S, Ca, Fe, O) at 10 kV, 2 000 x.', 1200, 855),
        table: {
          caption: 'Particle classes in the filtered liquid residue (count)',
          columns: ['Material', '0.5–1.5 µm', '1.5–2.5 µm', '2.5–3.5 µm', '> 3.5 µm', 'Total'],
          rows: [
            ['Iron sulfide', '16', '124', '24', '10', '174'],
            ['Calcium carbonate', '19', '23', '4', '–', '46'],
            ['Organic', '1', '5', '–', '–', '6'],
            ['Silica', '1', '3', '1', '–', '5'],
            ['Total', '37', '155', '29', '10', '231'],
          ],
        },
        text:
          'A client had a black liquid and a black gooey material from the same system. HEM dissolved them in naphtha and ethanol, filtered out the solids, and classified 572 particles by EDS. Most were iron sulfide finer than 2.5 µm, which explained the black color and pointed to sulfide corrosion upstream.',
      },
    ],
  },

  'core-samples': {
    overview: [
      'In unconventional reservoirs such as shale, the pore system is mostly at the nanometer to micrometer scale, far below what core plugs and thin sections resolve. SEM shows the fabric of the rock: mineral grains, clay platelets, organic matter and the pores between and within them, including organic-matter pores, interparticle pores and intraparticle pores in grains and fossils.',
      'Mineralogy controls how a reservoir behaves. Clay type and morphology (illite, kaolinite, chlorite, smectite) affect permeability and sensitivity to completion fluids; pyrite framboids, carbonate and quartz cement record diagenesis; brittle minerals influence fracturing. EDS identifies each mineral from its elemental signature and maps how they are distributed.',
      'Rock is non-conductive, and a conductive coating can mask the finest pores and textures. Imaging in Low Vacuum mode avoids that, so the true surface is preserved for textural work.',
    ],
    expertiseIntro:
      'HEM investigates small-scale textures of shale, characterizes organic particles and the distribution of microporosity, and maps mineral chemistry, without adding a conductive coating.',
    specs: [
      { term: 'Textures', value: 'Grain size and shape, clay fabric, organic particles, microporosity and fractures' },
      { term: 'Mineral ID', value: 'EDS point, area and color element maps of mineral phases' },
      { term: 'No coating', value: 'Low Vacuum mode, 10–130 Pa, for uncoated rock' },
      SEM_ROWS.stage,
      SEM_ROWS.eds,
    ],
    cases: [
      {
        title: 'Mapping a clay-like mineral assemblage',
        image: caseImg('/images/core-samples.jpg', 'ColorSEM element map of a clay-like mineral at 2 000 x with six analysis areas', 'ColorSEM map at 20 kV, 2 000 x, with EDS analysis areas 1 to 6.', 1200, 855),
        text:
          'A client needed to know which minerals made up a fine, clay-like material. HEM mapped the field in color so each mineral stands out, then analyzed six areas by EDS to identify the phases and show how they are intergrown.',
        draft: 'Confirm what this material was and which minerals HEM identified; add a shale core example if one is available.',
      },
    ],
  },

  metallography: {
    overview: [
      'Metallography reveals the internal structure of a metal: grain size, phases, inclusions, porosity, case depth, weld zones and cracks. Results are only as good as the preparation. Specimens are sectioned without overheating, mounted, ground through progressively finer abrasives and polished to a scratch-free, deformation-free surface.',
      'Etching then makes the microstructure visible. Chemical etchants attack grain boundaries and phases at different rates, for example nital for carbon steels, so ferrite, pearlite, martensite and grain boundaries can be distinguished. Grain size, inclusion content and phase fractions are then measured against established methods such as ASTM E112 for grain size.',
      'Combined with SEM/EDS, the same polished section shows both microstructure and chemistry, which is why most failure analyses need little more than a metallograph and an SEM/EDS system.',
    ],
    expertiseIntro:
      'HEM prepares specimens for both the metallograph and the SEM: sectioning, mounting, grinding to a target thickness, multi-step polishing and etching.',
    specs: [
      { term: 'Preparation', value: 'Sectioning, mounting, grinding to target thickness, five-step polishing, etching' },
      { term: 'Measurements', value: 'Wall and layer thickness, grain structure, crack depth, weld zones' },
      { term: 'Imaging', value: 'Optical metallograph plus SEM/EDS on the same section' },
      { term: 'Metallograph', value: 'Optical metallograph', draft: 'Add the metallograph model and magnification range.' },
      SEM_ROWS.experience,
    ],
    cases: [
      {
        title: 'Measuring remaining wall at a crack',
        image: caseImg('tube-wall-crack-682x', 'Metallographic cross-section of a copper-colored tube wall with a crack and a 220 µm thickness measurement', 'Polished cross-section, remaining wall measured at 220 µm next to the crack (100 µm scale bar).', 1200, 900),
        text:
          'A cracked tube needed to be assessed for how much sound wall remained. HEM cut a cross-section through the crack, polished it, and measured the remaining wall at 220 µm, while documenting the crack path along the bore for the failure investigation.',
        draft: 'Confirm the part and alloy, and whether this example can be published.',
      },
      {
        title: 'Revealing grain structure by etching',
        image: caseImg('etched-grains-512x', 'Etched metallographic section showing equiaxed grains', 'Etched section showing equiaxed grains (100 µm scale bar).', 1200, 900),
        text:
          'Etching brings out grain boundaries so grain size and uniformity can be judged, for example after heat treatment or welding.',
        draft: 'Confirm the alloy, the etchant and what this example showed the client.',
      },
    ],
  },

  'microstructural-analysis': {
    overview: [
      'A material’s properties come from its microstructure: the size and shape of grains, the phases present, precipitates, porosity and interfaces. Microstructural analysis measures these features and relates them to processing (casting, forging, heat treatment, sintering, additive manufacturing) and to performance in service.',
      'In nickel-base superalloys used in hot gas paths, for example, strength comes from cuboidal γ′ (gamma prime) precipitates in a γ matrix. Their size, shape and volume fraction change with heat treatment and service exposure, so imaging them at high magnification is a direct check on the condition of the alloy.',
      'Multi-component systems such as coatings, composites and sintered materials need both imaging and chemistry. Backscattered electrons separate phases, EDS identifies them, and quantitative image measurements turn the micrographs into grain size, porosity or phase fractions.',
    ],
    expertiseIntro:
      'HEM determines coating thickness, grain size, porosity and pore structure, and characterizes multi-component systems and degradation, from low-magnification overviews to 20 000 x and beyond.',
    specs: [
      { term: 'Parameters', value: 'Grain size, phase and precipitate morphology, porosity, pore structure, coating thickness' },
      SEM_ROWS.magnification,
      SEM_ROWS.resolution,
      SEM_ROWS.detectors,
      SEM_ROWS.eds,
    ],
    cases: [
      {
        title: 'Exotic alloy airfoil edges',
        image: caseImg('alloy-precipitates-20kx', 'SEM image of cuboidal precipitates in an alloy at 20 000 x', 'Leading edge, ETD image at 20 kV, 20 000 x: cuboidal precipitates in the matrix.'),
        text:
          'A client needed the condition of an exotic alloy part checked at its leading and trailing edges. HEM imaged the edges from 65 x overviews to 20 000 x, measured edge features (302.9 µm at the trailing edge), and documented the cuboidal precipitate structure at several positions on the leading and trailing edges of three pieces.',
        draft: 'Confirm the alloy (nickel-base superalloy with γ′?), the part, and what the 302.9 µm measurement represents.',
      },
    ],
  },

  microhardness: {
    overview: [
      'Microhardness testing presses a diamond indenter into a polished surface with a small static load, 1 kgf or less, and measures the size of the impression. The Vickers indenter is a square pyramid with a 136° angle between faces; Vickers hardness is HV = 1.8544 F / d², with F in kgf and d the mean diagonal in mm. The Knoop indenter, long and narrow, suits thin layers.',
      'Because the indents are tiny, individual phases, thin coatings and narrow zones can be tested. Traverses of indents across a section give hardness gradients: case depth after carburizing or nitriding, decarburization, and the heat-affected zone of a weld. Indents must be spaced well apart, typically at least 2.5 diagonals, so that one does not affect the next.',
      'The lower the load, the better the metallographic finish must be, since scratches and deformed surface layers distort small impressions. Hardness also gives a quick estimate of strength and a check on heat treatment.',
    ],
    expertiseIntro:
      'HEM runs Vickers diamond pyramid hardness (DPH) testing on polished sections to measure individual microstructures and hardness gradients across a cross-section.',
    specs: [
      { term: 'Method', value: 'Vickers diamond pyramid, 136° apical angle' },
      { term: 'Loads', value: '1 kgf or less' },
      { term: 'Applications', value: 'Individual phases, hardness gradients, case depth, weld heat-affected zones' },
      { term: 'Tester', value: 'Microhardness tester', draft: 'Add the tester model, available loads and whether Knoop is offered.' },
    ],
    cases: [
      {
        title: 'Vickers impression on a crystal',
        text:
          'A backscattered electron image of a Vickers impression shows the typical diamond shape, with the diagonals measured to give the hardness value.',
        draft: 'Add a real hardness traverse (for example a weld or case-depth profile with HV values) and the image from houstonem.com/images/services/BSI-of-Vickers-impression-on-crystal--500X.jpg.',
      },
    ],
  },

  xrd: {
    overview: [
      'X-ray diffraction identifies crystalline compounds, not just elements. A beam of monochromatic X-rays, typically Cu Kα (1.5406 Å), is diffracted by the atomic planes of a crystal when Bragg’s law, nλ = 2d sin θ, is satisfied. Each crystalline phase has its own set of d-spacings and intensities, which are matched against reference databases such as the ICDD Powder Diffraction File.',
      'That makes XRD the natural partner to EDS. EDS can show iron, oxygen and sulfur; XRD tells whether they are present as magnetite, hematite, pyrite or an iron sulfate. It distinguishes polymorphs such as calcite and aragonite, or quartz and cristobalite, which have the same chemistry.',
      'Phase fractions can be estimated, for example by Rietveld refinement. Phases below a few weight percent may not be detected, and amorphous material gives a broad hump rather than peaks, so results are interpreted together with SEM/EDS.',
    ],
    expertiseIntro:
      'HEM offers XRD for the identification and characterization of crystalline compounds such as scale and deposits, and interprets it alongside SEM/EDS results.',
    specs: [
      { term: 'Output', value: 'Crystalline phase identification from the diffraction pattern' },
      { term: 'Typical uses', value: 'Scale and deposits, corrosion products, minerals, powders' },
      { term: 'Instrument', value: 'XRD', draft: 'Confirm whether XRD is run in-house or through a partner lab, and add the instrument and database.' },
    ],
    cases: [
      {
        title: 'Identifying scale phases',
        text:
          'XRD confirms which crystalline compounds make up a deposit after EDS has shown its elements, for example telling barium sulfate scale from other sulfates.',
        draft: 'Add a real HEM XRD project (pattern image or phase table) before publishing.',
      },
    ],
  },

  'gold-sputtering': {
    overview: [
      'Sputter coating deposits a thin conductive film, usually gold or gold-palladium a few nanometers thick, onto a non-conductive specimen. The film carries away the beam charge and boosts secondary electron emission, which helps with highly insulating materials at high magnification.',
      'Coating has costs. A film that is too thick fills fine surface texture and creates its own grain structure at high magnification. Gold also adds its own X-ray lines to EDS spectra, and the Au M line near 2.1 keV overlaps phosphorus and zirconium, so coating is avoided when chemistry matters.',
      'Low Vacuum imaging is the alternative: gas in the chamber neutralizes the charge so the specimen can be imaged uncoated. Choosing between the two is a judgement made specimen by specimen.',
    ],
    expertiseIntro:
      'HEM’s SEM does not require gold sputtering thanks to Low Vacuum mode, but sputter coating is available at no extra charge when a project benefits from it.',
    specs: [
      { term: 'Coating', value: 'Gold sputter coating, at no extra charge' },
      { term: 'Alternative', value: 'Low Vacuum (10–130 Pa) and ESEM (10–4 000 Pa) imaging without coating' },
      { term: 'Coater', value: 'Sputter coater', draft: 'Add the sputter coater model and typical film thickness.' },
    ],
    cases: [
      {
        title: 'PTFE imaged uncoated at 20 000 x',
        image: caseImg('/images/polymers.jpg', 'SEM image of a PTFE surface at 20 000 x in low vacuum', 'PTFE surface, low-vacuum detector (LVD) at 10 kV, 39 pA, 20 000 x.', 1200, 855),
        text:
          'PTFE is one of the most insulating polymers and charges badly in high vacuum. HEM imaged it in Low Vacuum with the LVD detector at 10 kV and a 39 pA beam, reaching 20 000 x without any coating, so the true surface texture is preserved and the surface stays free for EDS.',
      },
    ],
  },

  'micro-ftir': {
    overview: [
      'Fourier Transform Infrared (FT-IR) spectroscopy measures which infrared frequencies a material absorbs. Chemical bonds vibrate, by stretching and bending, at characteristic frequencies, so the spectrum reveals functional groups: C–H stretches near 2 850–2 960 cm⁻¹, carbonyl C=O near 1 700–1 750 cm⁻¹, nitrile C≡N near 2 240 cm⁻¹. The region below about 1 500 cm⁻¹ is a fingerprint unique to each compound.',
      'A micro FT-IR couples the spectrometer to a microscope, so spectra can be taken from particles, fibers, films and inclusions tens of micrometers across, in transmission, reflection or ATR. Spectra are matched against reference libraries; a high correlation with a library entry, checked by eye for every key band, identifies the material.',
      'FT-IR complements EDS. When EDS reports mainly carbon and oxygen, FT-IR identifies the organic: polymer type, lubricant, adhesive or residue. Mixtures and weak signals limit identification, so the target area matters.',
    ],
    expertiseIntro:
      'HEM acquired a micro FT-IR system because SEM/EDS sometimes returns little more than “carbon”. Spectra are searched against polymer, additive, lubricant and solvent libraries, and chemical maps show how a compound is distributed across a specimen.',
    specs: [
      { term: 'Libraries', value: 'HR Hummel Polymer and Additives, lubricant and solvent libraries, and others' },
      { term: 'Search', value: 'Correlation search over the selected spectral region, with ranked matches' },
      { term: 'Mapping', value: 'Chemical maps across a selected area of the specimen' },
      { term: 'Materials', value: 'Polymers, films, fibers, organic residues, lubricants, coatings and adhesives' },
      { term: 'Instrument', value: 'Micro FT-IR system', draft: 'Add the instrument model, spectral range and smallest aperture.' },
    ],
    cases: [
      {
        title: 'Identifying the plastic in a molded knob',
        image: caseImg('ftir-plastic-knob', 'FT-IR spectrum of a plastic knob overlaid on reference spectra of styrene-acrylonitrile polymers, with the list of library matches', 'Specimen spectrum overlaid on library references; top matches are acrylonitrile-styrene polymers.', 1200, 716),
        text:
          'A client needed the polymer in a molded automotive knob identified. HEM measured its infrared spectrum and searched the polymer library. The top library matches were acrylonitrile-styrene polymers, and the nitrile band near 2 240 cm⁻¹ confirmed it: the knob is poly(acrylonitrile:styrene).',
      },
      {
        title: 'Identifying an unknown process liquid',
        image: caseImg('ftir-liquid-alkane', 'FT-IR spectrum of a liquid overlaid on n-hexadecane, with the list of library matches', 'Liquid spectrum overlaid on n-hexadecane, with ranked library matches.', 1200, 712),
        text:
          'A liquid from a process system needed to be identified. Its spectrum showed only long-chain hydrocarbon bands, and HEM’s library search matched it to n-hexadecane at about 94%, identifying it as a long-chain saturated alkane.',
      },
    ],
  },

  'elemental-mapping': {
    overview: [
      'An element map records an X-ray spectrum at every pixel of the SEM field and shows where each element is. Overlaid on the electron image, maps make phases, inclusions, coatings and contamination visible at a glance, and reveal relationships a single spot analysis cannot, such as chlorine concentrated at a corrosion front or titanium between delaminated layers.',
      'Map quality depends on counts per pixel, so beam current, dwell time and the number of frames are balanced against resolution and time. Elements with overlapping lines need deconvolution, and the analyzed volume, about a micrometer at 20 kV, limits how sharp boundaries can appear. Line scans give quantitative profiles across interfaces.',
      'Live color mapping changes the workflow: elements are shown while the specimen is being navigated, so the analyst finds the important area first and then acquires a full map and quantitative points where they matter.',
    ],
    expertiseIntro:
      'HEM’s ColorSEM shows elements in color in real time, then acquires full maps, line scans and quantitative points on the areas that answer the question.',
    specs: [
      { term: 'Live mapping', value: 'ChemiSEM real-time color element display while navigating' },
      SEM_ROWS.edsModes,
      SEM_ROWS.eds,
      SEM_ROWS.frame,
      { term: 'Typical conditions', value: '10–20 kV, 0.25–3.6 nA, 100 x to 20 000 x (from HEM map data bars)' },
    ],
    cases: [
      {
        title: 'A composite particle mapped at 20 000 x',
        image: caseImg('particle-map-20kx', 'ColorSEM element map of a single composite particle at 20 000 x', 'ColorSEM map at 20 kV, 0.25 nA, 20 000 x; legend C, O, Na, Al, Si, Cl, Ca, Ti, Ba, S.'),
        text:
          'A single particle about 10 µm across contained several constituents. HEM mapped it at 20 000 x so each constituent shows in its own color, which separated the phases for spot analysis and showed how they were intergrown.',
        draft: 'Confirm what this particle was and what the client learned from it.',
      },
    ],
  },

  'combined-characterization': {
    overview: [
      'Real-world unknowns are often mixtures: an organic binder with mineral filler, a polymer with a metal-bearing additive, a corrosion product mixed with oil. SEM/EDS sees morphology and elements; FT-IR sees molecular structure. Neither alone can fully identify such materials.',
      'Used together on the same specimen, the two methods cross-check each other. ColorSEM locates the features of interest and flags carbon-rich areas; micro FT-IR then identifies the organic compound in those areas, while EDS identifies fillers, pigments, salts and metals.',
      'The result is an integrated identification: what the material is, how its constituents are distributed, and which constituent is responsible for the problem.',
    ],
    expertiseIntro:
      'HEM’s SEM with ChemiSEM and its micro FT-IR system together cover organic and inorganic compounds, with both techniques run in-house on the same specimen.',
    specs: [
      { term: 'Inorganic', value: 'SEM imaging, EDS spectra, maps and particle analysis' },
      { term: 'Organic', value: 'Micro FT-IR spectra, library search and chemical maps' },
      { term: 'Workflow', value: 'Image and map, flag organics, identify by FT-IR' },
      SEM_ROWS.eds,
    ],
    cases: [
      {
        title: 'Chemical map of organic particles',
        image: caseImg('/images/ftir.jpg', 'Micro FT-IR chemical map, specimen image and spectrum', 'Micro FT-IR chemical map, visible image of the particles and spectrum.', 693, 720),
        text:
          'Particles that EDS showed to be carbon-rich were mapped by micro FT-IR. The chemical map pinpoints the particles, and their spectrum identifies the compound.',
        draft: 'Confirm the project behind this image and add the SEM/EDS result that went with it.',
      },
    ],
  },
};
