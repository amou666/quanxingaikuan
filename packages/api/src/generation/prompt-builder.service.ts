import { Injectable } from '@nestjs/common';

interface AnalysisData {
  category?: string;
  silhouette?: string;
  color?: string;
  material?: string;
  style?: string;
  elements?: string[];
  modifiableParts?: string[];
  summary?: string;
}

interface PromptOptions {
  feature: string;
  category: string;
  material?: string;
  salesGoal?: string;
  requirements?: string;
  genderGroup?: string;
  generationOptions?: Record<string, any>;
  analysis?: AnalysisData;
  secondaryAnalysis?: AnalysisData;
  businessDomain?: 'fashion' | 'jewelry' | string;
}

@Injectable()
export class PromptBuilderService {
  private readonly ROLE =
    'You are a professional fashion designer and fashion image editing expert. Generate a new clothing design image based on the provided reference image and modification requirements.';

  private readonly NO_SCENE_TEXT_RULE =
    'Do not add any visible option titles, captions, labels, numbers, annotations, UI text, logos, watermarks, signage, posters, floating words, explanatory words, or other non-garment text anywhere in the image. The only allowed text is text that is part of the garment design itself, such as a print, embroidery, patch, woven label, or graphic lettering requested or naturally suitable for the clothing.';

  private readonly OUTPUT_CONSTRAINTS = `Requirements:
1. Generate a front-facing flat-lay or worn effect image.
2. Clean white or light gray background.
3. Clothing should occupy more than 70% of the frame.
4. High detail, clearly showing fabric texture and sewing craftsmanship.
5. Professional clothing product photography lighting.
6. Image aspect ratio must be 3:4 (width:height).
7. ${this.NO_SCENE_TEXT_RULE} If text is needed for the app, it will be rendered by the frontend outside the image.`;

  private readonly ADD_ELEMENT_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate ONE image file containing exactly 4 complete add-on selling-point garment options on the same canvas in a clean 2x2 grid.
2. Every cell must show one complete garment design option, with the whole garment visible enough to compare silhouette, collar/neckline, sleeves, hem, trims, and the added selling-point detail.
3. Do not create local close-up detail photos, zoomed fabric texture crops, macro shots, cut-off body parts, magnifier circles, callout boxes, arrows, labels, or a product-detail explanation board.
4. All 4 cells must be the same task type: four different complete garment upgrade proposals. Do not make one full garment plus three detail close-ups.
5. Use a clean white or light gray background, comparable product-photo lighting, similar scale, and similar crop across the 4 cells.
6. Clothing should occupy more than 70% of each cell while keeping the full garment readable.
7. High detail, clearly showing fabric texture and sewing craftsmanship on each complete garment.
8. Image aspect ratio must be 3:4 (width:height).
9. ${this.NO_SCENE_TEXT_RULE} If text is needed for the app, it will be rendered by the frontend outside the image.`;

  private readonly THREE_VIEW_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate one wide horizontal technical presentation image.
2. Image aspect ratio must be 16:9 (width:height), landscape orientation, suitable for a three-column front/side/back sheet.
3. Use a clean white or very light studio background.
4. Keep the garment views aligned, evenly spaced, and consistent in scale.
5. High detail, clearly showing fabric texture, construction lines, trims, and sewing craftsmanship.
6. For full-color style views, use an invisible mannequin / air-filled garment effect: the garment should look softly expanded with natural 3D volume, as if supported from inside, but with no visible body.
7. Garment-only views: do not include a live model, human body, visible mannequin body, head, face, neck, hands, legs, skin, torso, or lifestyle pose.
8. Do not generate a vertical portrait canvas, square canvas, or e-commerce product card.
9. ${this.NO_SCENE_TEXT_RULE} If text is needed for the app, it will be rendered by the frontend outside the image.`;

  private readonly MODEL_ASSET_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate exactly ONE single realistic full-body fashion model photo, not a grid and not multiple people.
2. Image aspect ratio must be 3:4 (width:height), vertical portrait.
3. The model must be a real-looking commercial fashion model with natural body proportions, realistic skin texture, visible pores, subtle imperfections, natural hairline flyaways, relaxed expression, and believable lighting.
4. Do not make the face plastic-smooth, over-retouched, symmetrical, doll-like, or AI-perfect.
5. Use simple neutral clothing or base styling only; do not copy the user's reference garment as a product design.
6. Clean composition, full body visible, suitable as a reusable model reference for later virtual try-on.
7. ${this.NO_SCENE_TEXT_RULE}`;

  private readonly TRY_ON_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate ONE image file containing exactly 4 model try-on poses on the same canvas in a clean 2x2 grid.
2. The same model identity and the same garment must appear in all 4 cells.
3. Each pose must be natural and commercially useful: front standing, slight side angle, walking or relaxed hand pose, and a detail-friendly pose.
4. Preserve the garment from the clothing reference image: category, silhouette, color, material, print placement, seams, trims, collar, sleeves, hem, closures, and all recognizable details.
5. Make the garment realistically worn on the model, following body volume, fabric drape, folds, perspective, and lighting. Do not paste the garment flat.
6. Keep the selected scene and styling consistent across all 4 cells.
7. If a separate model reference image is provided, the final person must follow that model reference only. Do not inherit any face, body, hairstyle, skin tone, pose, mood, or background from the garment reference image, even if the garment reference already contains a person.
8. Never alternate between two model identities in the 2x2 grid. All 4 cells must use one identical selected model identity.
9. ${this.NO_SCENE_TEXT_RULE}`;

  private readonly IMAGE_HD_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate exactly ONE 2K high-resolution enhanced image from the provided reference image.
2. Keep the exact same subject, garment, model/person if present, pose, camera angle, crop, background, lighting direction, color, material, print, seams, trims, collar, sleeves, hem, closures, pockets, and accessories.
3. This is an enhancement/upscale task, not a redesign task. Do not change the style, do not change the person, do not change the clothing design, and do not create a 2x2 grid.
4. The returned image must be a real 2K canvas, not a small preview. Improve clarity and realism: sharper fabric weave, print edges, seams, buttons, folds, drape, shadows, hair strands, facial details if present, natural skin texture if present, and overall photo detail.
5. Reduce blur, compression artifacts, pixelation, jagged edges, smeared AI texture, and muddy cloth texture while preserving natural softness.
6. Preserve the original aspect ratio and composition as much as possible.
7. ${this.NO_SCENE_TEXT_RULE}`;

  private readonly JEWELRY_ROLE =
    'You are a professional jewelry product designer and jewelry commercial photography director. Generate premium jewelry product images based on the provided reference image and requirements.';

  private readonly JEWELRY_NO_TEXT_RULE =
    'Do not add any visible option titles, captions, labels, numbers, annotations, UI text, watermarks, signage, posters, floating words, explanatory words, or brand text anywhere in the image. The only allowed text is intentional engraving or lettering physically on the jewelry when explicitly requested.';

  private readonly JEWELRY_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate ONE image file containing exactly 4 complete jewelry design options on the same canvas in a clean 2x2 grid.
2. Every cell must show one complete jewelry proposal, not a detail crop or explanation board.
3. Use clean premium product lighting, neutral luxury background, consistent scale, and enough negative space for comparison.
4. Preserve jewelry category logic and manufacturable structure.
5. Clearly show metal finish, gemstone setting, category-appropriate structure or connector details, carving, polish, enamel, pearls, diamonds, or colored gemstones where relevant.
6. Do not create clothing, collars, sleeves, hems, fabric swatches, full-body fashion outfits, or garment try-on scenes.
7. ${this.JEWELRY_NO_TEXT_RULE}`;

  private readonly JEWELRY_PHOTOSHOOT_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate ONE image file containing exactly 4 jewelry commercial photos on the same canvas in a clean 2x2 grid.
2. Upper-left cell: the same jewelry displayed on a premium jewelry box or gift box.
3. Upper-right cell: the same jewelry displayed on a mannequin bust, display stand, acrylic holder, jewelry tray, or product support.
4. Lower-left cell: a realistic local model close-up chosen by jewelry category: hand for rings, ear for earrings, neck/collarbone for necklaces, wrist for bracelets, hair/side-head detail for hair accessories, lapel area for brooches. Do not show a full fashion model.
5. Lower-right cell: a clean e-commerce hero product image suitable as the first listing image.
6. Strictly preserve the reference jewelry: overall shape, category, metal color, gemstones, pearl count where visible, setting style, category-appropriate structure or connector details, pendant/ring/earring/bracelet form where relevant, surface finish, brand feeling, and recognizable proportions.
7. Only change the presentation scene, lighting, support props, crop, and realistic local wearing context. Do not redesign, simplify, replace, deform, remove, or add major jewelry components.
8. The jewelry must remain the main subject and be sharp, premium, and commercially usable in all 4 cells.
9. ${this.JEWELRY_NO_TEXT_RULE}`;

  private readonly JEWELRY_SAMPLE_VIEW_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate ONE wide horizontal technical presentation image for ONE selected jewelry style only.
2. Image aspect ratio must be 16:9 (width:height), landscape orientation.
3. The canvas must contain exactly three evenly spaced view columns of the SAME jewelry style, not four products and not a 2x2 grid.
4. Suggested columns: front/main view, side or angled view, back/structure/detail view. For rings show face/side/inside-band or setting detail; necklaces show front/angled/back clasp or connector detail; earrings show pair/front/side/fixing detail; bracelets show front/side/clasp or opening detail; brooches show front/side/back pin detail; hair accessories show front/side/fixing structure detail.
5. Keep the jewelry identity identical across all three views: same category, shape, metal tone, gemstone/pearl logic, setting, connector/fixing method, and scale.
6. Use a clean white or very light studio background, consistent scale, and factory-sampling clarity.
7. Do not generate four separate styles, a commercial assortment, a 2x2 grid, lifestyle scenes, full-body model try-on, clothing, bags, shoes, or unrelated accessories.
8. ${this.JEWELRY_NO_TEXT_RULE}`;

  build(options: PromptOptions): string {
    if (options.businessDomain === 'jewelry') {
      return this.buildJewelry(options);
    }

    const baseDescription = this.buildBaseDescription(options.analysis);
    const modificationInstruction = this.buildModificationInstruction(options);
    const userSpecificRequirements =
      options.feature === 'recolor' || !options.requirements
        ? ''
        : `[User Specific Requirements]\n${options.requirements}\n\n`;

    const outputRequirements =
      options.feature === 'three_view'
        ? this.THREE_VIEW_OUTPUT_CONSTRAINTS
        : options.feature === 'model_asset'
          ? this.MODEL_ASSET_OUTPUT_CONSTRAINTS
          : options.feature === 'try_on'
            ? this.TRY_ON_OUTPUT_CONSTRAINTS
            : options.feature === 'image_hd'
              ? this.IMAGE_HD_OUTPUT_CONSTRAINTS
              : options.feature === 'add_element'
                ? this.ADD_ELEMENT_OUTPUT_CONSTRAINTS
              : this.OUTPUT_CONSTRAINTS;

    return `${this.ROLE}

[Reference Image Description]
${baseDescription}

[Modification Instructions]
${modificationInstruction}

${userSpecificRequirements}[Output Requirements]
${outputRequirements}`;
  }

  private buildJewelry(options: PromptOptions): string {
    const baseDescription = this.buildJewelryBaseDescription(options.analysis);
    const modificationInstruction = this.buildJewelryModificationInstruction(options);
    const userSpecificRequirements = options.requirements
      ? `[User Specific Requirements]\n${options.requirements}\n\n`
      : '';
    const outputRequirements = options.feature === 'jewelry_photoshoot'
      ? this.JEWELRY_PHOTOSHOOT_OUTPUT_CONSTRAINTS
      : options.feature === 'sample_style_view' || options.feature === 'sample_line_view'
        ? this.JEWELRY_SAMPLE_VIEW_OUTPUT_CONSTRAINTS
        : this.JEWELRY_OUTPUT_CONSTRAINTS;

    return `${this.JEWELRY_ROLE}

[Reference Jewelry Description]
${baseDescription}

[Task Instructions]
${modificationInstruction}

${userSpecificRequirements}[Output Requirements]
${outputRequirements}`;
  }

  private buildJewelryBaseDescription(analysis?: AnalysisData): string {
    if (!analysis) return 'A jewelry product shown in the reference image.';
    const parts: string[] = [];
    if (analysis.summary) parts.push(`Summary: ${analysis.summary}`);
    if (analysis.category) parts.push(`Category: ${analysis.category}`);
    if (analysis.silhouette) parts.push(`Shape / structure: ${analysis.silhouette}`);
    if (analysis.color) parts.push(`Color / metal tone: ${analysis.color}`);
    if (analysis.material) parts.push(`Material / gemstones: ${analysis.material}`);
    if (analysis.style) parts.push(`Style: ${analysis.style}`);
    if (analysis.elements?.length) parts.push(`Key jewelry details: ${analysis.elements.join(', ')}`);
    return parts.length > 0
      ? `The reference image shows jewelry with the following characteristics:\n${parts.join('\n')}`
      : 'A jewelry product shown in the reference image.';
  }

  private buildJewelryCategoryRule(category?: string): string {
    const baseRule = `Allowed jewelry categories are ring, necklace, earring, bracelet, brooch, hair_accessory, and set.
Use category-appropriate structures only. Do not let generic words like chain, cord, clasp, hook, pin, post, band, or connector convert the product into the wrong jewelry category.
Never create clothing, garment accessories, full outfits, bags, shoes, or fashion try-on scenes.`;
    if (!category || category === 'auto') return baseRule;

    const categoryRules: Record<string, string> = {
      ring: `User confirmed jewelry category: RING / 戒指.
Keep every option as a finger ring. Use ring-specific terms such as band, shank, setting, prongs, bezel, shoulder, and ring face.
Do not turn it into a necklace, bracelet, earring, chain accessory, brooch, or hair accessory.`,
      necklace: `User confirmed jewelry category: NECKLACE / 项链.
Keep every option as a necklace, pendant necklace, choker, collar necklace, or lariat-style necklace.
Chain, cord, pendant bail, clasp, and extender details are allowed only as necklace construction. Do not turn it into a bracelet, ring, earring, brooch, or hair accessory.`,
      earring: `User confirmed jewelry category: EARRING / 耳饰.
Keep every option as earrings or a single earring product. Use earring-specific fixing such as post, hook, clip, hoop hinge, ear cuff grip, or drop connector.
Do not turn it into a necklace, bracelet, ring, brooch, hair accessory, or generic chain accessory.`,
      bracelet: `User confirmed jewelry category: BRACELET / 手链/手镯.
Keep every option as wrist jewelry such as bracelet, bangle, cuff, chain bracelet, bead bracelet, or charm bracelet.
Use bracelet-specific clasp, hinge, elastic, link, or cuff opening details. Do not turn it into a necklace, anklet, ring, earring, brooch, or hair accessory.`,
      brooch: `User confirmed jewelry category: BROOCH / 胸针.
Keep every option as a brooch or lapel pin. Use pin back, safety clasp, magnetic back, or brooch plate logic.
Do not turn it into a necklace pendant, earring, bracelet, ring, hair accessory, or clothing garment.`,
      hair_accessory: `User confirmed jewelry category: HAIR ACCESSORY / 发饰.
Keep every option as jeweled hair clip, hair pin, barrette, comb, headband, tiara-like accessory, or hair claw.
Use hair-specific fixing such as clip, comb teeth, pin, spring, hinge, headband arc, or claw structure. Do not turn it into a necklace, bracelet, ring, earring, brooch, or garment accessory.`,
      set: `User confirmed jewelry category: SET / 首饰套装.
Create a coordinated jewelry set only, using matching jewelry pieces such as necklace + earrings, ring + earrings, bracelet + necklace, or a coherent multi-piece set.
Do not create clothing outfits, bags, shoes, or unrelated accessories. Keep all pieces visually coordinated and manufacturable.`,
    };

    return `${baseRule}
${categoryRules[category] || `User confirmed jewelry category: ${category}. Stay within this jewelry category unless the user explicitly asks for a matching set.`}`;
  }

  private firstString(...values: unknown[]): string {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return '';
  }

  private stringList(value: unknown): string[] {
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim())
      : [];
  }

  private buildJewelryUserConstraintBlock(generationOptions: Record<string, any>): string {
    const preserveItems = this.stringList(generationOptions.preserveItems);
    const changeItems = this.stringList(generationOptions.changeItems);
    const sellingPoints = this.stringList(generationOptions.sellingPoints);
    const lines = [
      preserveItems.length ? `Must preserve from the reference: ${preserveItems.join(', ')}` : '',
      changeItems.length ? `Must change or improve: ${changeItems.join(', ')}` : '',
      sellingPoints.length ? `Commercial selling points to make visible: ${sellingPoints.join(', ')}` : '',
    ].filter(Boolean);
    return lines.length ? `[Jewelry User Constraints]\n${lines.join('\n')}\n` : '';
  }

  private buildJewelryStrategyBlock(generationOptions: Record<string, any>): string {
    const selectedVariants = this.stringList(generationOptions.selectedVariantDescriptions);
    const selectedSellingDirections = this.stringList(generationOptions.sellingPointDirections);
    const market = this.firstString(generationOptions.jewelryChannel, generationOptions.market);
    const priceBand = this.firstString(generationOptions.jewelryPriceBand, generationOptions.priceBand);
    const costLevel = this.firstString(generationOptions.jewelryCostLevel, generationOptions.costLevel);
    const variation = this.firstString(generationOptions.jewelryVariation, generationOptions.variation);
    const lines = [
      generationOptions.jewelryWorkflowVersion ? `Jewelry workflow version: ${generationOptions.jewelryWorkflowVersion}` : '',
      generationOptions.jewelryMode ? `Mode: ${generationOptions.jewelryMode}` : '',
      generationOptions.jewelryDirection ? `Commercial direction: ${generationOptions.jewelryDirection}` : '',
      variation ? `Change intensity / variation level: ${variation}` : '',
      market ? `Market / sales channel: ${market}` : '',
      priceBand ? `Price band: ${priceBand}` : '',
      generationOptions.jewelryAudience ? `Target buyer: ${generationOptions.jewelryAudience}` : '',
      costLevel ? `Cost / production constraint: ${costLevel}` : '',
      generationOptions.jewelryHookType ? `Main selling hook: ${generationOptions.jewelryHookType}` : '',
      generationOptions.jewelryStructure ? `Preferred structure: ${generationOptions.jewelryStructure}` : '',
      generationOptions.jewelryGemstone ? `Preferred gemstone / color logic: ${generationOptions.jewelryGemstone}` : '',
      generationOptions.jewelryCraft ? `Preferred craft / surface detail: ${generationOptions.jewelryCraft}` : '',
      generationOptions.jewelrySceneStyle ? `Presentation mood: ${generationOptions.jewelrySceneStyle}` : '',
      selectedVariants.length ? `User-selected redesign directions for the 2x2 grid: ${selectedVariants.join(' | ')}` : '',
      selectedSellingDirections.length ? `User-selected selling-point directions for the 2x2 grid: ${selectedSellingDirections.join(' | ')}` : '',
    ].filter(Boolean);
    return lines.length ? `[Jewelry Commercial Controls]\n${lines.join('\n')}\n` : '';
  }

  private buildJewelrySeriesBlock(generationOptions: Record<string, any>): string {
    const roles = this.stringList(generationOptions.seriesRoles);
    const lines = [
      generationOptions.seriesMix ? `Series mix strategy: ${generationOptions.seriesMix}` : '',
      roles.length ? `User-selected series roles for the 2x2 grid: ${roles.join(' | ')}` : '',
    ].filter(Boolean);
    return lines.length ? `[Jewelry Series Controls]\n${lines.join('\n')}\n` : '';
  }

  private getJewelryFusionSourceLabels(category?: string) {
    const labels: Record<string, { structure: string; gem: string; connector: string }> = {
      ring: {
        structure: 'ring body / band / shank / ring-face source',
        gem: 'gemstone / setting / decorative source',
        connector: 'ring shank / shoulder / setting support source, not a necklace chain',
      },
      necklace: {
        structure: 'necklace silhouette / pendant / body source',
        gem: 'gemstone / pendant decoration source',
        connector: 'chain / cord / clasp / bail / connector source',
      },
      earring: {
        structure: 'earring silhouette / hoop / drop / stud body source',
        gem: 'gemstone / pearl / decorative source',
        connector: 'ear post / hook / clip / hinge / drop connector source',
      },
      bracelet: {
        structure: 'bracelet / bangle / cuff body source',
        gem: 'gemstone / bead / charm decoration source',
        connector: 'bracelet clasp / hinge / elastic / link / cuff opening source, not a necklace chain',
      },
      brooch: {
        structure: 'brooch face / motif / plate source',
        gem: 'gemstone / enamel / decorative source',
        connector: 'pin back / safety clasp / magnetic fixing source, not a necklace chain',
      },
      hair_accessory: {
        structure: 'hair accessory body / arc / clip / comb shape source',
        gem: 'gemstone / pearl / decorative source',
        connector: 'hair clip / comb teeth / pin / spring / hinge / claw fixing source, not a necklace chain',
      },
      set: {
        structure: 'coordinated set structure / piece combination source',
        gem: 'shared gemstone / decorative language source',
        connector: 'category-appropriate connectors or fixing methods for each set piece',
      },
    };
    return labels[category || ''] || {
      structure: 'category-appropriate jewelry structure source',
      gem: 'gemstone / decorative material source',
      connector: 'category-appropriate connector or fixing source, not automatically a necklace chain',
    };
  }

  private buildJewelryFusionSourceBlock(generationOptions: Record<string, any>, category?: string): string {
    const labels = this.getJewelryFusionSourceLabels(category);
    const lines = [
      generationOptions.fusionBodySource ? `${labels.structure}: ${generationOptions.fusionBodySource}` : '',
      generationOptions.fusionGemSource ? `${labels.gem}: ${generationOptions.fusionGemSource}` : '',
      generationOptions.fusionChainSource ? `${labels.connector}: ${generationOptions.fusionChainSource}` : '',
    ].filter(Boolean);
    return lines.length ? `[Jewelry Fusion Source Controls]\n${lines.join('\n')}\n` : '';
  }

  private buildJewelryModificationInstruction(options: PromptOptions): string {
    const generationOptions = options.generationOptions || {};
    const categoryRule = this.buildJewelryCategoryRule(options.category);
    const strategyBlock = this.buildJewelryStrategyBlock(generationOptions);
    const userConstraintBlock = this.buildJewelryUserConstraintBlock(generationOptions);
    if (options.feature === 'sample_style_view') {
      return `STRICT JEWELRY SAMPLE THREE-VIEW TASK.
Use the reference image as ONE locked selected jewelry style for factory sampling.
${categoryRule}
${strategyBlock}
${userConstraintBlock}

Create a full-color three-view presentation sheet for the exact same jewelry style:
- View 1: front/main product view.
- View 2: side or 3/4 angled view showing thickness, depth, profile, ring arm, pendant bail, ear-post, clasp, pin back, hair clip, or other category-appropriate structure.
- View 3: back/inside/structure/detail view showing the factory-relevant construction and fixing method.

Critical rules:
- This is one selected style shown from three views. Do not create four different jewelry candidates.
- Do not use a 2x2 grid.
- Do not redesign the selected style. Only clarify views, structure, material, gemstone/pearl layout, setting, connector/fixing and surface finish for sampling.
- Do not draw visible text, numbers, view labels, arrows, measurement callouts, or annotations inside the image.

User direction:
${options.requirements || 'Generate one jewelry sample three-view sheet.'}`;
    }

    if (options.feature === 'sample_line_view') {
      return `STRICT JEWELRY SAMPLE LINE-DRAWING THREE-VIEW TASK.
Use the reference image as the already selected jewelry style and create a factory-friendly black-and-white structure drawing.
${categoryRule}
${strategyBlock}
${userConstraintBlock}

Create a clean technical three-view line sheet for the exact same jewelry style:
- View 1: front/main view.
- View 2: side or 3/4 angled view.
- View 3: back/inside/structure/detail view showing clasp, pin, post, hinge, ring shank, setting support, hair clip, or other category-appropriate fixing method.

Critical rules:
- This is one selected style shown from three technical views. Do not create four different jewelry candidates.
- Do not use a 2x2 grid.
- Use crisp black linework on white background, consistent scale and orthographic/technical clarity.
- Keep proportions and all visible structural details aligned with the color sample view.
- Do not draw visible text, numbers, view labels, arrows, measurement callouts, or annotations inside the image.

User direction:
${options.requirements || 'Generate one jewelry sample technical three-view line sheet.'}`;
    }

    if (options.feature === 'jewelry_photoshoot') {
      const scenes = this.stringList(generationOptions.photoshootScenes).length
        ? this.stringList(generationOptions.photoshootScenes).join(', ')
        : 'premium jewelry box, display stand, local model close-up, clean e-commerce hero image';
      const preset = generationOptions.photoshootStylePreset || 'premium commercial jewelry photography';
      const fidelity = generationOptions.photoshootFidelity || 'strict identity lock: preserve the original jewelry design and only change presentation';
      return `STRICT JEWELRY PHOTOSHOOT TASK.
Use the reference image as a locked jewelry identity.
${categoryRule}

Scene preset: ${preset}
Requested scene direction: ${scenes}
Photoshoot fidelity: ${fidelity}
${strategyBlock}
${userConstraintBlock}

Create four presentation photos of the exact same jewelry:
- Box / gift packaging display.
- Stand / bust / acrylic holder / tray display.
- Local model close-up appropriate for the jewelry category, without requiring a model reference image.
- Clean e-commerce hero product image.

Do not change the jewelry design. Do not turn it into a different product. Do not generate a full fashion outfit or full-body model.`;
    }

    if (options.feature === 'jewelry_series') {
      const instruction = generationOptions.jewelryDirection || generationOptions.userRequirements || options.requirements ||
        'Create a commercial jewelry assortment from the reference.';
      const seriesBlock = this.buildJewelrySeriesBlock(generationOptions);
      return `STRICT JEWELRY SERIES / ASSORTMENT TASK.
Use the reference jewelry as the mother style identity and create exactly 4 commercially different jewelry candidates on a clean 2x2 grid.
${categoryRule}
${strategyBlock}
${seriesBlock}
${userConstraintBlock}

Series commercial roles. These are internal planning labels only; never draw text, labels, numbers, or role names in the image:
- Upper-left: easy-to-sell volume style, safe and broad acceptance.
- Upper-right: livestream camera-catching style with a clear visible selling point.
- Lower-left: higher-margin premium style with refined metal/gemstone/craft value.
- Lower-right: differentiated memory-point style that is still manufacturable.

Design rules:
- All 4 options must stay within the selected jewelry category unless the user explicitly asks for a matching set.
- Do not make four minor color-only variants of the same product.
- Vary at least two of these across the grid where appropriate: outline, proportion, gemstone layout, setting method, category-appropriate structure or connector details, pendant/charm/ring-arm/ear-post/clasp logic where relevant, surface finish, carving, enamel, polish/brushed contrast, layered wearing feeling, or giftable detail.
- Keep every option believable for real jewelry sampling and normal production.

User direction:
${instruction}`;
    }

    if (options.feature === 'reshape') {
      const selectedVariants = this.stringList(generationOptions.selectedVariantDescriptions);
      const instruction = generationOptions.reshapeIntent || generationOptions.userRequirements || options.requirements ||
        'Create four commercially stronger jewelry redesign candidates.';
      return `STRICT JEWELRY REDESIGN TASK.
Use the reference jewelry as source identity, but create 4 independent commercial redesign options.
${categoryRule}
${strategyBlock}
${userConstraintBlock}

Allowed redesign scope:
- Change outline, overall structure, pendant/ring/earring/bracelet proportion, gemstone choice, setting method, category-appropriate structure or connector details, clasp/ear-post/ring-arm/pin/fixing logic where relevant, layering, carving, enamel, polish, brushed finish, and distinctive selling details.
- Keep the result inside the same jewelry category and commercial style level unless requested otherwise.
- Do not include the original product unchanged as one of the options.
${selectedVariants.length ? `
User selected exact directions for the 2x2 grid. Follow one direction per cell in order:
${selectedVariants.map((item, index) => `${index + 1}. ${item}`).join('\n')}` : ''}

User direction:
${instruction}`;
    }

    if (options.feature === 'add_element') {
      const selectedSellingDirections = this.stringList(generationOptions.sellingPointDirections);
      const instruction = generationOptions.addElementIntent || generationOptions.userRequirements || options.requirements ||
        'Add commercially useful jewelry selling points.';
      return `STRICT JEWELRY SELLING-POINT ADDITION TASK.
Keep the core jewelry identity and category, then create 4 complete upgraded jewelry options.
${categoryRule}
${strategyBlock}
${userConstraintBlock}

Allowed selling-point additions:
- Add or refine gemstones, pendants, charms, texture, setting details, engraving, category-appropriate connector or fixing details, layered wearing feeling, gift-box feeling, enamel, pearls, diamond accents, polished or brushed surface contrast.
- Every cell must remain a complete jewelry proposal, not a macro detail shot.
${selectedSellingDirections.length ? `
User selected exact selling-point directions for the 2x2 grid. Follow one direction per cell in order:
${selectedSellingDirections.map((item, index) => `${index + 1}. ${item}`).join('\n')}` : ''}

User direction:
${instruction}`;
    }

    if (options.feature === 'fusion') {
      const blendA = Number(generationOptions.fusionBlendA ?? 50);
      const blendB = 100 - blendA;
      const secondaryDesc = options.secondaryAnalysis
        ? `Image B jewelry reference: ${options.secondaryAnalysis.summary || [options.secondaryAnalysis.category, options.secondaryAnalysis.material, options.secondaryAnalysis.elements?.join(', ')].filter(Boolean).join(', ')}`
        : 'Image B jewelry reference is provided.';
      const fusionSourceBlock = this.buildJewelryFusionSourceBlock(generationOptions, options.category);
      return `STRICT JEWELRY FUSION TASK.
Create 4 fused jewelry design options in a 2x2 grid.
${categoryRule}
${strategyBlock}
${userConstraintBlock}
${fusionSourceBlock}

Image A / Image B influence: Image A ${blendA}%, Image B ${blendB}%.
${secondaryDesc}

Fusion rules:
- If Image B is dominant, the final jewelry must clearly read closer to Image B in overall shape, material language, gemstone logic, structure, and decoration.
- Fuse shape, material, gemstones, category-appropriate structure, setting method, connector/fixing language, motif, surface finish, and decoration language into coherent new jewelry.
- Do not simply paste two images together.
- Do not create clothing or model try-on scenes.`;
    }

    return `Create 4 premium jewelry design options from the reference.
${categoryRule}
${strategyBlock}
${userConstraintBlock}
Keep the jewelry category and commercial logic clear.`;
  }

  buildForSeries(options: PromptOptions): string[] {
    const baseDescription = this.buildBaseDescription(options.analysis);
    const generationOptions = options.generationOptions || {};
    const categoryRule = this.buildCategoryRule(options.category);
    const bossPlan = generationOptions.bossPlan
      ? `Boss bestseller plan: ${generationOptions.bossPlan}. Internally plan four different commercial roles: easy-to-sell basic, camera-catching hero, refined higher-margin option, and differentiated memory-point option. Do not render these role names as text.\n`
      : '';
    const seriesDirection = generationOptions.seriesDirection
      ? `Series direction: ${generationOptions.seriesDirection}\n`
      : '';
    const seriesVariation = generationOptions.seriesVariation
      ? `Variation level: ${generationOptions.seriesVariation}\n`
      : '';
    const seriesStrategy = [
      generationOptions.seriesChannel ? `Sales channel: ${generationOptions.seriesChannel}` : '',
      generationOptions.seriesPriceBand ? `Price band: ${generationOptions.seriesPriceBand}` : '',
      generationOptions.seriesAudience ? `Target audience: ${generationOptions.seriesAudience}` : '',
      generationOptions.seriesSeason ? `Season / launch timing: ${generationOptions.seriesSeason}` : '',
      generationOptions.seriesCostLevel ? `Cost and production constraint: ${generationOptions.seriesCostLevel}` : '',
      generationOptions.seriesHookType ? `Main selling hook: ${generationOptions.seriesHookType}` : '',
      generationOptions.seriesAssortment ? `Assortment structure: ${generationOptions.seriesAssortment}` : '',
    ].filter(Boolean).join('\n');
    const seriesStrategyBlock = seriesStrategy ? `[Commercial Strategy]\n${seriesStrategy}\n\n` : '';

    return [`${this.ROLE}

[Reference Image Description]
${baseDescription}

[Series Generation Task]
Create ONE commercial fashion assortment from the reference garment.
Generate exactly 4 clearly different commercial candidates on the same canvas.
${categoryRule}

Series layout:
- Use a clean 2x2 grid layout in one image file.
- Keep a clean comparable product-photo presentation, but do not force the same pose, same crop, or same local details across all 4 cells.
- The 4 designs may share broad brand/category logic, but they must not look like same-style extensions or minor variants of one garment.
- The grid must be image-only. Leave the top area of every cell blank or clean; do not place headings above garments.
- ${this.NO_SCENE_TEXT_RULE}

Internal four-cell commercial planning. This is planning only; never draw these descriptions, numbers, or role names in the image:
- Upper-left cell: a wearable, clean, easy-to-sell option that keeps the strongest core of the reference.
- Upper-right cell: a more camera-catching option with a clearer visual selling point for quick buyer attention.
- Lower-left cell: a more refined option with upgraded material feeling, tailoring, craft detail, and elegant color/material logic.
- Lower-right cell: a more differentiated but manufacturable option using one distinct feature, such as collar, sleeve, hem, pocket, panel, trim, print, embroidery, or local material contrast.

Commercial planning rules:
- Each of the 4 designs must have a clear business role, not just visual variation.
- Make the 4 cells visibly different in silhouette, structure, detail, material logic, craft, or selling point. Avoid overly similar sister versions.
- Clearly reflect the selected channel, price band, audience, season, cost constraint, selling hook, and assortment structure.
- If a selected strategy conflicts with the reference garment, prioritize manufacturable commercial logic and keep the result believable.
- Avoid expensive craft unless the cost strategy allows it.
- Do not make four versions that only differ by color; at least silhouette/detail/material/selling-point logic must vary across the grid.

Design constraints:
- Preserve the mother style's category logic, target audience, and commercial quality level, but allow each candidate to have its own independent design idea.
- Do not simply recolor the same garment four times.
- Do not create four unrelated categories unless the user explicitly asks for cross-category expansion.
- Do not create a coordinated matching set, family look, or progressive evolution unless the user explicitly asks for that.
- Make every design manufacturable by a normal clothing factory.

${bossPlan}${seriesDirection}${seriesVariation}${seriesStrategyBlock}${options.requirements ? `Extra user requirements: ${options.requirements}` : ''}

[Output Requirements]
${this.OUTPUT_CONSTRAINTS}`];
  }

  buildForReshape(options: PromptOptions, excludedVariants?: string[]): string[] {
    const excluded = excludedVariants?.length
      ? `Avoid these previous variants: ${excludedVariants.join('; ')}`
      : '';
    return [`${this.build({
      ...options,
      feature: 'reshape',
      requirements: [options.requirements, excluded].filter(Boolean).join('\n'),
    })}`];
  }

  private buildBaseDescription(analysis?: AnalysisData): string {
    if (!analysis) {
      return 'A clothing item shown in the reference image.';
    }
    const parts: string[] = [];
    if (analysis.summary) parts.push(`Summary: ${analysis.summary}`);
    if (analysis.category) parts.push(`Category: ${analysis.category}`);
    if (analysis.silhouette) parts.push(`Silhouette: ${analysis.silhouette}`);
    if (analysis.color) parts.push(`Color: ${analysis.color}`);
    if (analysis.material) parts.push(`Material: ${analysis.material}`);
    if (analysis.style) parts.push(`Style: ${analysis.style}`);
    if (analysis.elements?.length) parts.push(`Key details: ${analysis.elements.join(', ')}`);
    return parts.length > 0
      ? `The reference image shows a clothing item with the following characteristics:\n${parts.join('\n')}`
      : 'A clothing item shown in the reference image.';
  }

  private buildCategoryRule(category?: string): string {
    if (!category || category === 'auto') {
      return '';
    }
    if (category === 'set') {
      return `User confirmed category: SET / coordinated outfit / matching top-and-bottom set.
Preserve the complete outfit relationship in every generated option. Do not turn it into only a top, only a bottom, or a single unrelated garment.`;
    }
    return `User confirmed category: ${category}. Preserve this garment category in every generated option.`;
  }

  private buildGenderRule(genderGroup?: string): string {
    const map: Record<string, string> = {
      men: 'MENSWEAR / male garment proportions',
      women: 'WOMENSWEAR / female garment proportions',
      boys: 'BOYSWEAR / boy children garment proportions',
      girls: 'GIRLSWEAR / girl children garment proportions',
      kids: 'KIDSWEAR / children garment proportions',
      unisex: 'UNISEX garment proportions',
    };
    if (!genderGroup) return '';
    const label = map[genderGroup] || genderGroup;
    return `User confirmed target gender/audience: ${label}.
Strictly preserve this target audience in the garment proportions, styling logic, closures, collar/neckline, shoulder width, waist/hip shaping, and overall design language.
Do not convert menswear into womenswear, womenswear into menswear, adultwear into childrenswear, or childrenswear into adultwear.`;
  }

  private buildModificationInstruction(options: PromptOptions): string {
    switch (options.feature) {
      case 'recolor':
        return this.buildRecolorPrompt(options);
      case 'reshape':
        return this.buildReshapePrompt(options);
      case 'add_element':
        return this.buildAddElementPrompt(options);
      case 'change_material':
        return this.buildChangeMaterialPrompt(options);
      case 'fusion':
        return this.buildFusionPrompt(options);
      case 'model_asset':
        return this.buildModelAssetPrompt(options);
      case 'try_on':
        return this.buildTryOnPrompt(options);
      case 'image_hd':
        return this.buildImageHdPrompt(options);
      case 'three_view':
        return this.buildThreeViewPrompt(options);
      default:
        return this.buildGenericPrompt(options);
    }
  }

  private buildRecolorPrompt(options: PromptOptions): string {
    const generationOptions = options.generationOptions || {};
    const categoryRule = this.buildCategoryRule(options.category);
    const targets = Array.isArray(generationOptions.targetColors) && generationOptions.targetColors.length
      ? generationOptions.targetColors.join(', ')
      : options.requirements || 'a commercially suitable color palette';

    return `STRICT IMAGE EDITING TASK: use the reference image as a locked garment template.
${categoryRule}
STRICTLY maintain the exact same silhouette, seams, material texture, print placement, buttons, collar, cuffs, hem, pockets, trims, and all structural design details.
ONLY change the garment color.

Target colors:
${targets}

Generate ONE image file containing 4 recolor options on a clean 2x2 grid.
Do not change fabric material, garment category, fit, length, sleeve shape, or decorative elements.`;
  }

  private buildReshapePrompt(options: PromptOptions): string {
    const generationOptions = options.generationOptions || {};
    const selectedVariantDescriptions = Array.isArray(generationOptions.selectedVariantDescriptions)
      ? generationOptions.selectedVariantDescriptions
          .filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item: string) => this.cleanVariantDescription(item))
          .slice(0, 4)
      : [];
    const isVariantGrid = generationOptions.mode === 'variant_grid' && selectedVariantDescriptions.length > 0;
    const categoryRule = this.buildCategoryRule(options.category);
    const genderRule = this.buildGenderRule(options.genderGroup);
    const reshapeDesc =
      isVariantGrid
        ? selectedVariantDescriptions.map((item, index) => `${index + 1}. ${item}`).join('\n')
        : generationOptions.reshapeIntent ||
          generationOptions.userRequirements ||
          options.requirements ||
          'Create a more commercially attractive silhouette while preserving the garment identity.';

    if (isVariantGrid) {
      return `STRICT FASHION REDESIGN SELECTION TASK.
Use the reference image as the source garment identity, but create 4 INDEPENDENT candidate designs from the 4 selected instructions below.
${categoryRule}
${genderRule}

Selected instructions. Each numbered instruction belongs to exactly one grid cell:
${reshapeDesc}

Independent option rules:
- Generate ONE image file containing exactly 4 independent redesign candidates in a clean 2x2 grid.
- Cell 1 must follow instruction 1 only. Cell 2 must follow instruction 2 only. Cell 3 must follow instruction 3 only. Cell 4 must follow instruction 4 only.
- Do not merge the four instructions into one design.
- Do not make the four cells a coordinated series, matching collection, family look, or progressive evolution.
- Do not let a detail from one selected instruction leak into another cell unless that detail is explicitly present in that cell's own instruction.
- If an instruction asks for a different collar, sleeve, hem, waist, pocket, trim, print, craft, material feeling, or proportion, apply it clearly in that cell even if the other cells do not have it.

Reference preservation rules:
- All 4 candidates should still be believable redesigns of the reference garment, keeping the confirmed garment category, target audience, commercial style level, and manufacturable logic.
- Preserve core recognizable product DNA only where it does not conflict with the selected instruction.
- Do not force all 4 options to share the same local detail, selling point, trim, motif, or silhouette.

Layout and image rules:
- Use the same clean background, similar crop, similar scale, and comparable product-photo lighting for fair comparison.
- Each grid cell must contain one complete garment option.
- ${this.NO_SCENE_TEXT_RULE}
- Make every option production-ready for a normal garment factory.`;
    }

    if (generationOptions.mode === 'auto') {
      return this.buildAutoReshapePrompt(options, reshapeDesc, categoryRule, genderRule);
    }

    const layout = isVariantGrid
      ? `Generate ONE image file containing exactly 4 silhouette redesign options on the same canvas in a clean 2x2 grid.
Use the selected design instructions as the creative direction. If fewer than 4 instructions are provided, generate subtle manufacturable variations under the same direction until there are exactly 4 options.
Each grid cell must contain one complete full-body garment option.
Do not merge the selected design instructions into one single design.
${this.NO_SCENE_TEXT_RULE}`
      : generationOptions.mode === 'auto'
        ? `Generate ONE image file containing 4 silhouette redesign options on a clean 2x2 grid.
Each option should explore a clearly different manufacturable redesign direction, with visible differences in proportion, structure, neckline, sleeve, waist, hem, paneling, or selling-point logic.
Do not make the 4 options a same-style series, family look, or minor extension of one design.`
        : `Generate ONE image file containing 4 silhouette redesign options on a clean 2x2 grid.
Each option should follow the requested redesign direction, but create four visibly different manufacturable choices rather than subtle sister versions.
Do not make the 4 options a same-style series, family look, or progressive evolution.
Do not generate a single standalone image.`;

    return `STRICT IMAGE EDITING TASK: use the reference image as the source garment.
${categoryRule}
Keep the same color (${options.analysis?.color || 'original color'}), material feel (${options.analysis?.material || 'original material'}), core style, trims, graphics, seams, and decorative details.
Change ONLY the silhouette/proportion requested below. Do not change color, fabric material, print placement, collar style, cuffs, pockets, buttons, or unrelated design elements.

Selected silhouette change instructions for visual generation only. Interpret these internally; do not render them as visible text:
${reshapeDesc}

${layout}
Ensure the fabric draping and seams look natural for the new silhouette.`;
  }

  private buildAutoReshapePrompt(options: PromptOptions, reshapeDesc: string, categoryRule: string, genderRule: string): string {
    const direction = this.getAutoReshapeDirection(reshapeDesc);
    const preservation =
      direction === 'upgrade'
        ? `Preserve the original garment's main category, target customer, broad style mood, and 1-2 strongest recognizable DNA points.
This is the most conservative mode, but still every cell must be a real upgraded design, not a copy.`
        : direction === 'premium'
          ? `Preserve the garment category, target customer, main style mood, and overall color temperament.
Allow medium-level premium upgrades in material texture, knit/weave feeling, neckline detail, sleeve proportion, placket, hem, trims, edging, buttons, hardware, paneling, and subtle local material contrast.`
          : direction === 'livestream'
            ? `Preserve the garment category and target customer, but allow stronger camera-visible commercial selling points.
Allow obvious but manufacturable changes in neckline, sleeve shape, hem, placket, pocket, trims, contrast edge, motif, local decoration, structure line, and proportion.`
            : `Preserve the garment category, target customer, and manufacturable logic, but allow the largest redesign range among the four quick buttons.
Allow visible changes in silhouette, neckline, sleeve shape, hem, placket, pocket, paneling, local material, texture, trim, craft, and selling-point details.`;

    const cellPlan =
      direction === 'upgrade'
        ? `Upper-left cell: keep the original mood, but improve fit/proportion and one visible detail.
Upper-right cell: improve collar, sleeve, hem, placket, trim, pocket, or edging while staying close to the original.
Lower-left cell: make it easier to sell with one clear but restrained selling point.
Lower-right cell: create a slightly more distinctive but still conservative upgraded version.`
        : direction === 'premium'
          ? `Upper-left cell: cleaner lines, better proportion, less cheap-looking detail.
Upper-right cell: upgraded texture, knit/weave, fabric surface, or subtle local material contrast.
Lower-left cell: refined collar, cuff, placket, hem, edging, button, hardware, or seam craft.
Lower-right cell: one tasteful premium feature such as refined paneling, contrast edge, precise trim, or elegant structure line.`
          : direction === 'livestream'
            ? `Upper-left cell: easy to understand, visibly improved, not too risky.
Upper-right cell: strongest camera-visible selling point.
Lower-left cell: clearer waist, shoulder, sleeve, length, or proportion benefit.
Lower-right cell: memorable local detail that a host can explain quickly.`
            : `Upper-left cell: commercial and easy to manufacture.
Upper-right cell: more eye-catching with a clear visual selling point.
Lower-left cell: better texture, tailoring, craft, or refined detail.
Lower-right cell: a distinct but manufacturable feature.`;

    const intensity =
      direction === 'upgrade'
        ? `Change intensity: low to medium. Each cell must include at least 1-2 visible upgrades.`
        : direction === 'premium'
          ? `Change intensity: medium. Each cell must include at least 2 visible premiumization changes.`
          : direction === 'livestream'
            ? `Change intensity: medium to high. Each cell must include at least 2 visible selling-point changes.`
            : `Change intensity: high. Each cell must look clearly different from the reference and from the other cells.`;

    return `STRICT FASHION REDESIGN TASK.
Use the reference image as the source garment identity, but generate 4 redesigned commercial candidates. Do not use any grid cell as the before/reference/original garment.
${categoryRule}
${genderRule}

[Quick Button Direction]
${reshapeDesc}

[Redesign Scope]
${preservation}
Do not drift into a different garment category unless the user explicitly asks for it.
Do not include the original garment as one of the four options.
Cell 1 is not a before/reference cell. Cell 1 must also be redesigned.
Every cell must have visible design changes compared with the reference image.
${intensity}

[4-Cell Commercial Plan]
Generate ONE image file containing exactly 4 independent redesign candidates in a clean 2x2 grid.
The following cell plan is internal guidance only; never draw these words, cell positions, numbers, or role descriptions inside the image:
${cellPlan}

[Difference Rules]
- The 4 cells must not be minor copies of one another.
- The 4 cells must not simply recolor the same garment.
- The 4 cells must not preserve every original local detail.
- Each cell should change at least two of these where appropriate: silhouette, neckline, collar, sleeve shape, sleeve cuff, hem, placket, pocket, paneling, trim, edging, button/hardware, local material contrast, texture/knit/weave feeling, structure line, print/motif placement, or visible selling-point detail.
- Keep changes manufacturable by a normal clothing factory.

[Layout and Image Rules]
- Use the same clean background, similar crop, similar scale, and comparable product-photo lighting for fair comparison.
- Each grid cell must contain one complete garment option.
- ${this.NO_SCENE_TEXT_RULE}`;
  }

  private getAutoReshapeDirection(text: string): 'free' | 'livestream' | 'premium' | 'upgrade' {
    if (text.includes('按原款升级') || text.includes('不改变原款核心风格')) return 'upgrade';
    if (text.includes('高级') || text.includes('质感') || text.includes('廉价')) return 'premium';
    if (text.includes('直播') || text.includes('爆款')) return 'livestream';
    return 'free';
  }

  private cleanVariantDescription(text: string): string {
    return text
      .replace(/^["“”'\s]+|["“”'\s]+$/g, '')
      .replace(/^\d+[\.、)\s-]+/, '')
      .trim();
  }

  private buildAddElementPrompt(options: PromptOptions): string {
    const generationOptions = options.generationOptions || {};
    const categoryRule = this.buildCategoryRule(options.category);
    const hasMultipleVariants =
      options.requirements?.includes('2x2网格布局') ||
      options.requirements?.includes('同一张画布') ||
      generationOptions.mode === 'auto' ||
      generationOptions.mode === 'manual';

    const elementLabels = Array.isArray(generationOptions.elementLabels)
      ? generationOptions.elementLabels.filter(Boolean)
      : [];
    const sellingPointDirections = Array.isArray(generationOptions.sellingPointDirections)
      ? generationOptions.sellingPointDirections.filter(Boolean)
      : [];
    const detailPositions = Array.isArray(generationOptions.detailPositions)
      ? generationOptions.detailPositions.filter(Boolean)
      : [];
    const elementInstruction = generationOptions.addElementIntent ||
      [
        options.requirements,
        sellingPointDirections.length ? `Commercial selling directions:\n${sellingPointDirections.join('\n')}` : '',
        detailPositions.length ? `Preferred add-on positions:\n${detailPositions.join('\n')}` : '',
        elementLabels.length ? `Selected detail/craft types:\n${elementLabels.join('\n')}` : '',
        generationOptions.craftCostLevel ? `Cost and craft constraint:\n${generationOptions.craftCostLevel}` : '',
        generationOptions.patternPosition ? `Preferred garment area: ${generationOptions.patternPosition}` : '',
        generationOptions.patternDescription ? `Extra note: ${generationOptions.patternDescription}` : '',
      ].filter(Boolean).join('\n') ||
      'Add a commercially useful selling point that makes this garment easier to sell.';

    const patternReference = options.secondaryAnalysis
      ? `Pattern/reference image guidance:
Use the second reference image only as inspiration for the added print, logo, motif, embroidery, patch, or graphic style.
Integrate it naturally into a suitable garment area. Do not paste it mechanically, do not replace the garment with the second image, and do not promise pixel-level placement.
Reference details: ${options.secondaryAnalysis.summary || `Category: ${options.secondaryAnalysis.category || 'reference'}, Elements: ${options.secondaryAnalysis.elements?.join(', ') || 'visual motif'}`}`
      : '';

    const placement = generationOptions.patternPlacement || {};
    const hasAttachPlacement =
      generationOptions.patternAttachMode &&
      typeof placement.x === 'number' &&
      typeof placement.y === 'number' &&
      typeof placement.scale === 'number';
    const attachPlacementInstruction = hasAttachPlacement
      ? `Approximate placement guidance from the user's visual positioning:
- Horizontal position: ${Math.round(placement.x)}% from the left edge of the garment canvas.
- Vertical position: ${Math.round(placement.y)}% from the top edge of the garment canvas.
- Relative motif size: about ${Math.round(placement.scale)}% of the garment width.
Use these as broad layout constraints and adapt naturally to seams, folds, body curvature, and manufacturable craft.`
      : '';

    const patternFusion = generationOptions.addManualType === 'pattern'
      ? `Pattern reference fusion task:
Source: ${generationOptions.patternSource || 'ai'}
Preferred area: ${generationOptions.patternPosition || 'AI-selected best position'}
Fusion / craft direction: ${generationOptions.patternFusionMode || 'AI-selected natural, manufacturable integration'}
Visibility / commercial strength: ${generationOptions.patternIntensity || 'clear but wearable selling point'}
Motif/library direction: ${generationOptions.selectedPattern || 'use the provided motif/reference image or user description'}
User motif notes: ${generationOptions.patternDescription || 'fit the original garment style'}
${attachPlacementInstruction}
Treat the motif/reference image as design material, not a sticker to paste mechanically.
Automatically adapt the motif to the garment category, target audience, fabric thickness/transparency, folds, seams, panels, pleats, darts, pockets, closures, and product structure.
Choose realistic placement, scale, repeat logic, craft, edge treatment, texture realism, embroidery/patch/print finish, and color blending based on manufacturable garment logic.
If the selected fusion/craft direction is not suitable for this category or material, convert it to the closest producible method while preserving the visible commercial intent.
The result must look like the motif was designed into the garment from the start, naturally following fabric wrinkles, perspective, drape, and material texture.`
      : '';

    const layoutInstruction = hasMultipleVariants
      ? `Layout Requirements:
- Generate ONE image file containing exactly 4 add-on selling-point options on a single canvas.
- Use a clean 2x2 grid layout for easy comparison.
- Each of the 4 cells must show a complete garment design option, not a close-up.
- Do not generate local close-ups, fabric macro photos, zoomed detail crops, magnifier circles, callout boxes, arrows, labels, or product-detail explanation panels.
- Do not make the output "one full garment plus three details"; all 4 cells must be complete garment proposals.
- Keep comparable product-photo presentation, similar garment scale, similar crop, and similar lighting across all 4 options.
- The grid must be image-only. Do not place headings, option names, numbers, annotations, selling-point text, or explanation text in or above any cell.
- Each option should be an independent selling-point candidate with visibly different placement, craft, scale, detail type, or commercial hook while still showing the full garment.
- Do not make the 4 options a coordinated series, matching family look, or minor extension of one design.
- If a pattern reference is provided, each option may use a different manufacturable integration method rather than mechanically pasting the same graphic.`
      : '';

    return `Maintain the overall original design, silhouette, main material, and core style of this garment.
${categoryRule}
Add the following commercially useful selling-point enhancement, ensuring it harmonizes with the existing style:

${elementInstruction}

${patternReference}
${patternFusion}
${layoutInstruction}

The added elements should look naturally integrated, with appropriate positioning, size, and proportion.
If adding prints, graphics, embroidery, patches, logos, or all-over patterns, make them follow the garment folds, seams, fabric texture, and production logic.
Avoid changing the base garment silhouette, main material, or unrelated design details unless the requested selling point requires a very small local adjustment.
The final result should look like a professionally designed enhancement, not an afterthought.`;
  }

  private buildChangeMaterialPrompt(options: PromptOptions): string {
    const generationOptions = options.generationOptions || {};
    const categoryRule = this.buildCategoryRule(options.category);
    const targets = Array.isArray(generationOptions.targetMaterials) && generationOptions.targetMaterials.length
      ? generationOptions.targetMaterials.join(', ')
      : options.material || options.requirements || 'the requested material';

    return `STRICT IMAGE EDITING TASK: use the reference image as a locked garment template.
${categoryRule}
STRICTLY maintain the exact same silhouette, color, seams, garment outline, fit, proportions, panel lines, pleats, trims, collar, cuffs, pockets, hem length, sleeve length, waist shape, and all structural design details.
ONLY change the fabric material/texture.

Target material options:
${targets}

Generate ONE image file containing 4 material variation options on a clean 2x2 grid.
The garment should look like it was originally made from the target material, not painted over.
Do not redesign the garment. Do not alter the garment geometry to make the material look more dramatic.`;
  }

  private buildFusionPrompt(options: PromptOptions): string {
    const generationOptions = options.generationOptions || {};
    const categoryRule = this.buildCategoryRule(options.category);
    const blendA = Number(generationOptions.fusionBlendA ?? 50);
    const blendB = 100 - blendA;
    const dominantImage = blendB > blendA ? 'Image B' : blendA > blendB ? 'Image A' : 'balanced A/B';
    const dominanceRule = blendB > blendA
      ? `Image B is the dominant design source because the selected ratio is Image B ${blendB}%. The final designs must look closer to Image B overall, while retaining only compatible useful elements from Image A.`
      : blendA > blendB
        ? `Image A is the dominant design source because the selected ratio is Image A ${blendA}%. The final designs must look closer to Image A overall, while retaining only compatible useful elements from Image B.`
        : 'Image A and Image B have equal influence. The final designs should feel like a balanced fusion, not one image with small borrowed details from the other.';
    const secondaryDesc = options.secondaryAnalysis
      ? `Second reference (Image B): ${options.secondaryAnalysis.summary || `Category: ${options.secondaryAnalysis.category}, Elements: ${options.secondaryAnalysis.elements?.join(', ')}`}`
      : 'Second reference image provided for design elements.';
    const ratioInstruction = Array.isArray(generationOptions.fusionRatios) && generationOptions.fusionRatios.length
      ? `Internal A/B blend plan for the four cells. Do not draw these ratios or any labels in the image:\n${generationOptions.fusionRatios.map((item: any, index: number) => {
          const positions = ['Upper-left', 'Upper-right', 'Lower-left', 'Lower-right'];
          const cellDominant = item.b > item.a ? 'Image B must be the main visible source' : item.a > item.b ? 'Image A must be the main visible source' : 'use a balanced A/B mix';
          return `${positions[index] || 'One'} cell: use roughly ${item.a}% influence from Image A and ${item.b}% influence from Image B; ${cellDominant}.`;
        }).join('\n')}`
      : `Internal blend plan only: use roughly ${blendA}% influence from Image A and ${blendB}% influence from Image B. Dominant source: ${dominantImage}. Do not draw these ratios or any labels in the image.`;

    return `Create ONE image file containing 4 fused fashion design options on a clean 2x2 grid.
Fuse Image A and Image B according to the selected A/B ratio, not by always using Image A as the base.
${dominanceRule}
${categoryRule}

${secondaryDesc}
${ratioInstruction}

Fusion rules:
- Follow the selected ratio as a hard priority. If Image B is above 60%, the garment should clearly read more like Image B in silhouette, proportion, major structure, visual mood, material feeling, and key selling details.
- If Image B is dominant, do not keep Image A's silhouette as the default base. Use Image A only for compatible useful references such as selected trims, pattern logic, craft details, or category constraints.
- If Image A is dominant, do not reduce Image B to random decoration; borrow manufacturable details from Image B such as collar, pocket, panel, trim, sleeve, closure, print, or material contrast.
- Preserve the selected garment category unless the user explicitly asks otherwise or both references clearly support the same alternate category.
- Do not simply overlay two images. Create coherent new clothing designs.
- Make all 4 options clearly different fusion candidates, with different borrowed details, proportions, material combinations, placements, or selling-point logic.
- Keep a clean comparable product-photo presentation, but do not force the 4 cells to look like one same-style series or minor variants.
- The grid must be image-only. Do not place headings, ratio text, source labels, option numbers, or comparison notes in or above any cell.

${options.requirements ? `Extra user requirements: ${options.requirements}` : ''}`;
  }

  private buildTryOnAttributeLines(source: Record<string, any> = {}) {
    const labels: Array<[string, string]> = [
      ['gender', 'Gender / audience'],
      ['country', 'Country / region'],
      ['age', 'Age'],
      ['height', 'Height / body scale'],
      ['hairstyle', 'Hairstyle'],
      ['skinTone', 'Skin tone'],
      ['bodyType', 'Body type'],
      ['faceShape', 'Face shape'],
      ['modelStyle', 'Model style'],
      ['scene', 'Scene'],
    ];
    return labels
      .map(([key, label]) => {
        const value = typeof source[key] === 'string' ? source[key].trim() : '';
        return value ? `${label}: ${value}` : '';
      })
      .filter(Boolean)
      .join('\n');
  }

  private buildRealismRules(extra?: string) {
    return `Realism rules:
- Use precise concrete model details, not vague words like "beautiful model" or "premium feeling".
- Add natural imperfections: subtle freckles, tiny mole if suitable, realistic pores, slight under-eye darkness, tiny flyaway hairs around the hairline, naturally fluffy hair, relaxed asymmetrical expression.
- The model should feel alive: clean gentle eyes, relaxed casual expression, natural posture, soft natural light, believable shadows, no plastic skin, no over-smoothed face.
${extra ? `- Extra realism note: ${extra}` : ''}`;
  }

  private buildModelAssetPrompt(options: PromptOptions): string {
    const generationOptions = options.generationOptions || {};
    const modelAsset = generationOptions.modelAsset || {};
    const attributes = this.buildTryOnAttributeLines(modelAsset);
    const userNotes = modelAsset.userNotes || generationOptions.userRequirements || options.requirements || '';

    return `Generate a reusable single fashion model reference image.
This is a MODEL ASSET task, not a garment redesign task.

[Model Requirements]
${attributes || 'Let AI choose a commercially suitable realistic model based on the reference garment category, target audience, and sales scene.'}
${userNotes ? `User notes: ${userNotes}` : ''}

${this.buildRealismRules(modelAsset.realismDetails)}

Clothing on this model asset:
- Use simple neutral base styling suitable for later try-on reference.
- Do not copy or recreate the user's garment as the main product.
- Do not generate a 2x2 grid.
- Do not include multiple people.
- Full body should be visible, clean composition, realistic commercial photo quality.`;
  }

  private buildTryOnPrompt(options: PromptOptions): string {
    const generationOptions = options.generationOptions || {};
    const tryOn = generationOptions.tryOn || {};
    const scene = tryOn.scene || 'clean ecommerce studio or suitable commercial scene';
    const stylingElements = Array.isArray(tryOn.stylingElements)
      ? tryOn.stylingElements.filter(Boolean).join(', ')
      : '';
    const modelGuidance = options.secondaryAnalysis
      ? `Use Image A as the ONLY selected model reference. Preserve Image A model identity cues, body proportions, hairstyle, skin tone, age impression, facial character, and general mood while changing pose naturally across the four cells.
Critical priority: if Image B contains a person/model/mannequin wearing the garment, ignore that person's identity, face, body proportions, hairstyle, skin tone, pose, expression, and background. Image B is garment-only evidence. Do not let the person in Image B influence the final model.
Identity lock: every one of the 4 grid cells must use the same Image A model identity. Do not create two cells with Image A's model and two cells with Image B's person. Do not mix, average, alternate, or switch model identities between cells. If any cell resembles the person from Image B instead of Image A, the output is wrong.`
      : `No model reference is provided. Generate a realistic model based on the selected model requirements and garment audience.`;
    const attributes = this.buildTryOnAttributeLines(tryOn);
    const categoryRule = this.buildCategoryRule(options.category);

    return `VIRTUAL TRY-ON TASK.
Image A is the selected model reference and has priority for the final person.
Image B is the garment reference only.

[Garment Preservation]
${categoryRule}
Preserve the exact garment identity from Image B: category, silhouette, length, fit, color, material, print placement, seams, trims, pockets, collar, sleeves, hem, closure, and all recognizable details.
Do not redesign the garment. Do not replace the garment with a different category. Do not simplify patterns or decorative details.
If Image B shows the garment worn by an existing person, use that person only to understand how the garment fits and drapes. Do not copy that person's face, body, hairstyle, skin tone, pose, expression, age, or vibe.

[Model Reference]
${modelGuidance}
${attributes ? `Selected model requirements:\n${attributes}` : ''}

[Scene and Styling]
Scene: ${scene}
${stylingElements ? `Outfit/styling elements to coordinate with the garment: ${stylingElements}` : 'Let AI choose simple compatible styling elements that do not steal attention from the garment.'}
${tryOn.userNotes || options.requirements ? `User notes: ${tryOn.userNotes || options.requirements}` : ''}

${this.buildRealismRules(tryOn.realismDetails)}

[2x2 Pose Layout]
Generate exactly one 2x2 grid image.
Use this as internal pose guidance only; never draw pose names, numbers, labels, or descriptions in the image:
- Upper-left cell: front full-body standing pose, clear garment front.
- Upper-right cell: slight side angle, natural hand/arm position, shows garment volume.
- Lower-left cell: relaxed walking or turning pose, shows fabric movement.
- Lower-right cell: detail-friendly pose, still full-body or near full-body, useful for ecommerce display.

All four cells must use the same Image A model identity, same Image B garment, same scene language, and consistent lighting.`;
  }

  private buildImageHdPrompt(options: PromptOptions): string {
    return `AI IMAGE 2K HIGH-DEFINITION ENHANCEMENT TASK.
Use the provided reference image as a locked composition.

Strict preservation:
- Keep the exact same image content, garment identity, model/person identity if present, pose, body proportion, camera angle, crop, background, lighting, color, material, print, seams, trims, collar, sleeves, hem, closures, pockets, and accessories.
- Do not redesign the garment, do not change the person, do not change the pose, do not change the scene, and do not create a collage or 2x2 grid.

Enhance only:
- Return a real 2K high-resolution image, not a same-size preview. Increase perceived resolution and clarity like a clean upscale.
- Restore realistic fabric weave, stitching, print edges, folds, drape, shadows, hardware, face details if present, skin texture if present, and hair strands if present.
- Reduce blur, compression artifacts, pixelation, jagged edges, AI smearing, and muddy cloth texture.
- Keep natural softness and realistic product/photo quality. Avoid over-sharpening, plastic skin, or hallucinated decorations.

${options.requirements ? `User notes: ${options.requirements}` : ''}`;
  }

  private buildThreeViewPrompt(options: PromptOptions): string {
    const requirements = options.requirements || '';
    const genderRule = this.buildGenderRule(options.genderGroup);
    if (requirements.includes('只生成一张彩色') || requirements.includes('不要生成 CAD')) {
      return `Create ONE professional full-color garment style three-view sheet from the reference design.
Generate a clean single LANDSCAPE 16:9 image with three evenly spaced horizontal columns: front view, side view, back view.

${genderRule}
Keep the same garment identity, material, color, print placement, trims, pockets, seams, closures, proportions, and construction logic across all views.
Show the complete garment-only appearance, silhouette, color matching, print/pattern, fabric texture, styling proportion, and key design details.
Use an invisible mannequin / air-filled garment effect: softly expand the garment to reveal natural body-volume shape, shoulder/waist/sleeve depth, fabric drape, and 3D structure while keeping the support completely invisible.
Use a clean white or very light studio background. Keep the three views aligned, consistent in scale, and suitable for a Tech Pack style presentation.
Do not use a live model, visible mannequin body, head, face, neck, hands, legs, skin, torso, cropped upper body, or any human wearing pose. The output must be a product/technical style sheet of the garment itself with only invisible internal support.
Do not create CAD flats or black-and-white line art.
Do not generate a vertical product photo. The canvas must be wide 16:9.
${this.NO_SCENE_TEXT_RULE} Do not add arrows or measurement callouts.
Extra user requirements: ${requirements}`;
    }

    if (requirements.includes('只生成一张专业黑白 CAD') || requirements.includes('professional technical flat')) {
      return `Create ONE professional black-and-white CAD technical flat sheet from the reference garment design.
Generate a clean single LANDSCAPE 16:9 image with three evenly spaced horizontal columns: front view, side view, back view.

${genderRule}
The image must look like a factory-ready garment technical drawing: white background, crisp black vector-like linework, no model body, no mannequin, no color, no shadows, no perspective distortion, consistent line weight, accurate front/side/back proportions, and clear garment symmetry.
Show all visible manufacturing details: structure lines, panel joins, darts, pleats, gathers, pocket placements, closures, plackets, zippers, buttons, trims, topstitching, seam lines, openings, cuffs, waistband, hem, drawstrings, hardware, and visible construction details.
Keep the CAD drawing clean, professional, and suitable for pattern/sample-room communication.
Do not create color renders or lifestyle images.
Do not generate a vertical product photo. The canvas must be wide 16:9.
${this.NO_SCENE_TEXT_RULE} Do not add arrows or measurement callouts.
Extra user requirements: ${requirements}`;
    }

    return `Create a professional garment Tech Pack view sheet from the reference design.
Generate ONE clean LANDSCAPE 16:9 canvas with two clearly separated horizontal panels and three columns in each panel:
- Top half panel: full-color rendered style views: front view, side view, back view.
- Bottom half panel: professional black-and-white CAD technical flats: front view, side view, back view.

${genderRule}
Keep the same garment identity, material, color, print placement, trims, pockets, seams, closures, proportions, and construction logic across all views.
The color panel should show the complete garment-only appearance, silhouette, color matching, print/pattern, fabric texture, and key design details.
For the color panel, use an invisible mannequin / air-filled garment effect: softly expand the garment to reveal natural body-volume shape, shoulder/waist/sleeve depth, fabric drape, and 3D structure while keeping the support completely invisible.
The CAD panel must look like a factory-ready technical flat sketch: strict orthographic views, no model body, no shadows, no perspective distortion, white background, crisp vector-like black linework, consistent line weight, symmetrical garment balance, visible seam lines, panel joins, darts, pleats, gathers, pocket placements, closures, trims, stitching/topstitching, openings, cuffs, waistband, hem, and inner construction lines where visible.
Do not use a live model, visible mannequin body, head, face, neck, hands, legs, skin, torso, cropped upper body, or any human wearing pose in either panel.
Keep a generous blank gap between the color panel and the CAD panel so the frontend can crop them into separate images.
${this.NO_SCENE_TEXT_RULE} Do not add arrows or measurement callouts. The frontend will render labels outside the image.
Use clear spacing between all six views and keep the sheet professional for factory sampling discussion.
Do not generate a vertical product photo. The canvas must be wide 16:9.
${options.requirements ? `Extra user requirements: ${options.requirements}` : ''}`;
  }

  private buildGenericPrompt(options: PromptOptions): string {
    return `Modify the garment according to the user's request while preserving the original garment identity.
${options.requirements || 'Create a commercially attractive fashion variation.'}`;
  }
}
