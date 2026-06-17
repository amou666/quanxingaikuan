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
}

@Injectable()
export class PromptBuilderService {
  private readonly ROLE =
    'You are a professional fashion designer and fashion image editing expert. Generate a new clothing design image based on the provided reference image and modification requirements.';

  private readonly OUTPUT_CONSTRAINTS = `Requirements:
1. Generate a front-facing flat-lay or worn effect image.
2. Clean white or light gray background.
3. Clothing should occupy more than 70% of the frame.
4. High detail, clearly showing fabric texture and sewing craftsmanship.
5. Professional clothing product photography lighting.
6. Image aspect ratio must be 3:4 (width:height).
7. Do not add any visible option titles, captions, labels, numbers, annotations, UI text, logos, watermarks, or explanatory words inside the image. If text is needed for the app, it will be rendered by the frontend outside the image.`;

  private readonly THREE_VIEW_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate one wide horizontal technical presentation image.
2. Image aspect ratio must be 16:9 (width:height), landscape orientation, suitable for a three-column front/side/back sheet.
3. Use a clean white or very light studio background.
4. Keep the garment views aligned, evenly spaced, and consistent in scale.
5. High detail, clearly showing fabric texture, construction lines, trims, and sewing craftsmanship.
6. For full-color style views, use an invisible mannequin / air-filled garment effect: the garment should look softly expanded with natural 3D volume, as if supported from inside, but with no visible body.
7. Garment-only views: do not include a live model, human body, visible mannequin body, head, face, neck, hands, legs, skin, torso, or lifestyle pose.
8. Do not generate a vertical portrait canvas, square canvas, or e-commerce product card.
9. Do not add any visible option titles, captions, labels, numbers, annotations, UI text, logos, watermarks, or explanatory words inside the image. If text is needed for the app, it will be rendered by the frontend outside the image.`;

  private readonly MODEL_ASSET_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate exactly ONE single realistic full-body fashion model photo, not a grid and not multiple people.
2. Image aspect ratio must be 3:4 (width:height), vertical portrait.
3. The model must be a real-looking commercial fashion model with natural body proportions, realistic skin texture, visible pores, subtle imperfections, natural hairline flyaways, relaxed expression, and believable lighting.
4. Do not make the face plastic-smooth, over-retouched, symmetrical, doll-like, or AI-perfect.
5. Use simple neutral clothing or base styling only; do not copy the user's reference garment as a product design.
6. Clean composition, full body visible, suitable as a reusable model reference for later virtual try-on.
7. Do not add any visible option titles, captions, labels, numbers, annotations, UI text, logos, watermarks, or explanatory words inside the image.`;

  private readonly TRY_ON_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate ONE image file containing exactly 4 model try-on poses on the same canvas in a clean 2x2 grid.
2. The same model identity and the same garment must appear in all 4 cells.
3. Each pose must be natural and commercially useful: front standing, slight side angle, walking or relaxed hand pose, and a detail-friendly pose.
4. Preserve the garment from the clothing reference image: category, silhouette, color, material, print placement, seams, trims, collar, sleeves, hem, closures, and all recognizable details.
5. Make the garment realistically worn on the model, following body volume, fabric drape, folds, perspective, and lighting. Do not paste the garment flat.
6. Keep the selected scene and styling consistent across all 4 cells.
7. Do not add any visible option titles, captions, labels, numbers, annotations, UI text, logos, watermarks, or explanatory words inside the image.`;

  private readonly IMAGE_HD_OUTPUT_CONSTRAINTS = `Requirements:
1. Generate exactly ONE high-resolution enhanced image from the provided reference image.
2. Keep the exact same subject, garment, model/person if present, pose, camera angle, crop, background, lighting direction, color, material, print, seams, trims, collar, sleeves, hem, closures, pockets, and accessories.
3. This is an enhancement/upscale task, not a redesign task. Do not change the style, do not change the person, do not change the clothing design, and do not create a 2x2 grid.
4. Improve clarity and realism: sharper fabric weave, print edges, seams, buttons, folds, drape, shadows, hair strands, facial details if present, natural skin texture if present, and overall photo detail.
5. Reduce blur, compression artifacts, pixelation, jagged edges, smeared AI texture, and muddy cloth texture while preserving natural softness.
6. Preserve the original aspect ratio and composition as much as possible.
7. Do not add any visible option titles, captions, labels, numbers, annotations, UI text, logos, watermarks, or explanatory words inside the image.`;

  build(options: PromptOptions): string {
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
              : this.OUTPUT_CONSTRAINTS;

    return `${this.ROLE}

[Reference Image Description]
${baseDescription}

[Modification Instructions]
${modificationInstruction}

${userSpecificRequirements}[Output Requirements]
${outputRequirements}`;
  }

  buildForSeries(options: PromptOptions): string[] {
    const baseDescription = this.buildBaseDescription(options.analysis);
    const generationOptions = options.generationOptions || {};
    const categoryRule = this.buildCategoryRule(options.category);
    const bossPlan = generationOptions.bossPlan
      ? `Boss bestseller plan: ${generationOptions.bossPlan}. Make the four options explicitly cover volume seller, live-stream hero, premium margin style, and differentiated selling-point style.\n`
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

The 4 series items:
1. Basic volume seller: wearable, clean, easy to sell, keeps the strongest core of the reference.
2. Live-stream hero style: more eye-catching, clearer visual selling point, suitable for camera and quick buyer attention.
3. Premium texture style: more refined material, tailoring, craft detail, elegant color/material logic.
4. Differentiated selling-point style: has a distinct but manufacturable feature, such as collar, sleeve, hem, pocket, panel, trim, print, embroidery, or local material contrast.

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
- Do not draw instruction names, option numbers, captions, labels, UI text, or explanatory words in the image.
- Make every option production-ready for a normal garment factory.`;
    }

    const layout = isVariantGrid
      ? `Generate ONE image file containing exactly 4 silhouette redesign options on the same canvas in a clean 2x2 grid.
Use the selected design instructions as the creative direction. If fewer than 4 instructions are provided, generate subtle manufacturable variations under the same direction until there are exactly 4 options.
Each grid cell must contain one complete full-body garment option.
Do not merge the selected design instructions into one single design.
Do not draw the instruction names, option numbers, captions, or any other text in the grid cells.`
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
- Generate ONE image file containing 4 add-on selling-point options on a single canvas.
- Use a clean 2x2 grid layout for easy comparison.
- Keep a clean comparable product-photo presentation, but do not force the same pose, crop, or local-detail logic across all 4 options.
- Each option should be an independent selling-point candidate with visibly different placement, craft, scale, detail type, or commercial hook.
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
    const secondaryDesc = options.secondaryAnalysis
      ? `Second reference (Image B): ${options.secondaryAnalysis.summary || `Category: ${options.secondaryAnalysis.category}, Elements: ${options.secondaryAnalysis.elements?.join(', ')}`}`
      : 'Second reference image provided for design elements.';
    const ratioInstruction = Array.isArray(generationOptions.fusionRatios) && generationOptions.fusionRatios.length
      ? `Requested A/B ratios by option:\n${generationOptions.fusionRatios.map((item: any, index: number) => `${index + 1}. Image A ${item.a}% / Image B ${item.b}%`).join('\n')}`
      : `Main blend ratio: Image A ${generationOptions.fusionBlendA || 50}% / Image B ${100 - (generationOptions.fusionBlendA || 50)}%`;

    return `Create ONE image file containing 4 fused fashion design options on a clean 2x2 grid.
Use Image A as the base garment identity and Image B as inspiration for compatible design elements.
${categoryRule}

${secondaryDesc}
${ratioInstruction}

Fusion rules:
- Preserve Image A's garment category unless the user explicitly asks otherwise.
- Borrow only manufacturable details from Image B, such as collar, pocket, panel, trim, sleeve, closure, print, or material contrast.
- Do not simply overlay two images. Create coherent new clothing designs.
- Make all 4 options clearly different fusion candidates, with different borrowed details, proportions, material combinations, placements, or selling-point logic.
- Keep a clean comparable product-photo presentation, but do not force the 4 cells to look like one same-style series or minor variants.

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
      ? `Use the second reference image as the selected model reference. Preserve the model's identity cues, body proportions, hairstyle, skin tone, and general mood while changing pose naturally across the four cells.`
      : `No model reference is provided. Generate a realistic model based on the selected model requirements and garment audience.`;
    const attributes = this.buildTryOnAttributeLines(tryOn);
    const categoryRule = this.buildCategoryRule(options.category);

    return `VIRTUAL TRY-ON TASK.
Image A is the garment reference. Image B, if provided, is the model reference.

[Garment Preservation]
${categoryRule}
Preserve the exact garment identity from Image A: category, silhouette, length, fit, color, material, print placement, seams, trims, pockets, collar, sleeves, hem, closure, and all recognizable details.
Do not redesign the garment. Do not replace the garment with a different category. Do not simplify patterns or decorative details.

[Model Reference]
${modelGuidance}
${attributes ? `Selected model requirements:\n${attributes}` : ''}

[Scene and Styling]
Scene: ${scene}
${stylingElements ? `Outfit/styling elements to coordinate with the garment: ${stylingElements}` : 'Let AI choose simple compatible styling elements that do not steal attention from the garment.'}
${tryOn.userNotes || options.requirements ? `User notes: ${tryOn.userNotes || options.requirements}` : ''}

${this.buildRealismRules(tryOn.realismDetails)}

[2x2 Pose Layout]
Generate exactly one 2x2 grid image:
1. Front full-body standing pose, clear garment front.
2. Slight side angle, natural hand/arm position, shows garment volume.
3. Relaxed walking or turning pose, shows fabric movement.
4. Detail-friendly pose, still full-body or near full-body, useful for ecommerce display.

All four cells must use the same model, same garment, same scene language, and consistent lighting.`;
  }

  private buildImageHdPrompt(options: PromptOptions): string {
    return `AI IMAGE 2X HIGH-DEFINITION ENHANCEMENT TASK.
Use the provided reference image as a locked composition.

Strict preservation:
- Keep the exact same image content, garment identity, model/person identity if present, pose, body proportion, camera angle, crop, background, lighting, color, material, print, seams, trims, collar, sleeves, hem, closures, pockets, and accessories.
- Do not redesign the garment, do not change the person, do not change the pose, do not change the scene, and do not create a collage or 2x2 grid.

Enhance only:
- Increase perceived resolution and clarity like a clean 2X upscale.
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
Do not add visible text, labels, numbers, arrows, measurement callouts, logos, UI marks, or captions inside the image.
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
Do not add visible text, labels, numbers, arrows, measurement callouts, logos, UI marks, or captions inside the image.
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
Do not add visible text, labels, numbers, arrows, measurement callouts, logos, UI marks, or captions inside the image. The frontend will render labels outside the image.
Use clear spacing between all six views and keep the sheet professional for factory sampling discussion.
Do not generate a vertical product photo. The canvas must be wide 16:9.
${options.requirements ? `Extra user requirements: ${options.requirements}` : ''}`;
  }

  private buildGenericPrompt(options: PromptOptions): string {
    return `Modify the garment according to the user's request while preserving the original garment identity.
${options.requirements || 'Create a commercially attractive fashion variation.'}`;
  }
}
