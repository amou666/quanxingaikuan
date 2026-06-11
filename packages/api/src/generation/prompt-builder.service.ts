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
6. Do not generate a vertical portrait canvas, square canvas, or e-commerce product card.
7. Do not add any visible option titles, captions, labels, numbers, annotations, UI text, logos, watermarks, or explanatory words inside the image. If text is needed for the app, it will be rendered by the frontend outside the image.`;

  build(options: PromptOptions): string {
    const baseDescription = this.buildBaseDescription(options.analysis);
    const modificationInstruction = this.buildModificationInstruction(options);
    const userSpecificRequirements =
      options.feature === 'recolor' || !options.requirements
        ? ''
        : `[User Specific Requirements]\n${options.requirements}\n\n`;

    return `${this.ROLE}

[Reference Image Description]
${baseDescription}

[Modification Instructions]
${modificationInstruction}

${userSpecificRequirements}[Output Requirements]
${options.feature === 'three_view' ? this.THREE_VIEW_OUTPUT_CONSTRAINTS : this.OUTPUT_CONSTRAINTS}`;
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
Create ONE commercial fashion series from the reference garment.
Generate exactly 4 related but clearly different designs on the same canvas.
${categoryRule}

Series layout:
- Use a clean 2x2 grid layout in one image file.
- Keep all 4 designs at similar scale, crop, lighting, pose, and background.
- The 4 designs must feel like one product series, not unrelated items.

The 4 series items:
1. Basic volume seller: wearable, clean, easy to sell, keeps the strongest core of the reference.
2. Live-stream hero style: more eye-catching, clearer visual selling point, suitable for camera and quick buyer attention.
3. Premium texture style: more refined material, tailoring, craft detail, elegant color/material logic.
4. Differentiated selling-point style: has a distinct but manufacturable feature, such as collar, sleeve, hem, pocket, panel, trim, print, embroidery, or local material contrast.

Commercial planning rules:
- Each of the 4 designs must have a clear business role, not just visual variation.
- Clearly reflect the selected channel, price band, audience, season, cost constraint, selling hook, and assortment structure.
- If a selected strategy conflicts with the reference garment, prioritize manufacturable commercial logic and keep the result believable.
- Avoid expensive craft unless the cost strategy allows it.
- Do not make four versions that only differ by color; at least silhouette/detail/material/selling-point logic must vary across the grid.

Design constraints:
- Preserve the mother style's core identity, category logic, and recognizable DNA.
- Do not simply recolor the same garment four times.
- Do not create four unrelated categories unless the user explicitly asks for cross-category expansion.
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
    const reshapeDesc =
      isVariantGrid
        ? selectedVariantDescriptions.map((item, index) => `${index + 1}. ${item}`).join('\n')
        : generationOptions.reshapeIntent ||
          generationOptions.userRequirements ||
          options.requirements ||
          'Create a more commercially attractive silhouette while preserving the garment identity.';

    const layout = isVariantGrid
      ? `Generate ONE image file containing exactly ${selectedVariantDescriptions.length} selected silhouette redesign options on the same canvas.
Use a clean 2x2 grid layout when there is more than one option.
Each selected design instruction must appear as a separate garment option in its own grid cell.
Do not merge the selected design instructions into one single design.
Do not draw the instruction names, option numbers, captions, or any other text in the grid cells.`
      : generationOptions.mode === 'auto'
        ? `Generate ONE image file containing 4 silhouette redesign options on a clean 2x2 grid.
Each option should explore a different manufacturable silhouette improvement.`
        : 'Generate one improved design image.';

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
    const elementInstruction = generationOptions.addElementIntent ||
      [
        options.requirements,
        elementLabels.length ? `Selected detail types: ${elementLabels.join(', ')}` : '',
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
Description: ${generationOptions.patternDescription || generationOptions.selectedPattern || 'fit the original garment style'}
${attachPlacementInstruction}
Treat the requested area as a broad design direction, not an exact coordinate. Choose realistic placement, scale, craft, edge treatment, texture realism, embroidery/patch/print finish, and color blending based on the garment structure.`
      : '';

    const layoutInstruction = hasMultipleVariants
      ? `Layout Requirements:
- Generate ONE image file containing 4 add-on selling-point options on a single canvas.
- Use a clean 2x2 grid layout for easy comparison.
- Keep the same garment pose, scale, crop, lighting, and background across all 4 options.
- Each option should add a different variation of the requested selling point while preserving the original garment.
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
- Keep all 4 options at similar pose, scale, crop, lighting, and background.

${options.requirements ? `Extra user requirements: ${options.requirements}` : ''}`;
  }

  private buildThreeViewPrompt(options: PromptOptions): string {
    const requirements = options.requirements || '';
    if (requirements.includes('只生成一张彩色') || requirements.includes('不要生成 CAD')) {
      return `Create ONE professional full-color garment style three-view sheet from the reference design.
Generate a clean single LANDSCAPE 16:9 image with three evenly spaced horizontal columns: front view, side view, back view.

Keep the same garment identity, material, color, print placement, trims, pockets, seams, closures, proportions, and construction logic across all views.
Show the complete garment appearance, silhouette, color matching, print/pattern, fabric texture, styling proportion, and key design details.
Use a clean white or very light studio background. Keep the three views aligned, consistent in scale, and suitable for a Tech Pack style presentation.
Do not create CAD flats or black-and-white line art.
Do not generate a vertical product photo. The canvas must be wide 16:9.
Do not add visible text, labels, numbers, arrows, measurement callouts, logos, UI marks, or captions inside the image.
Extra user requirements: ${requirements}`;
    }

    if (requirements.includes('只生成一张专业黑白 CAD') || requirements.includes('professional technical flat')) {
      return `Create ONE professional black-and-white CAD technical flat sheet from the reference garment design.
Generate a clean single LANDSCAPE 16:9 image with three evenly spaced horizontal columns: front view, side view, back view.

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

Keep the same garment identity, material, color, print placement, trims, pockets, seams, closures, proportions, and construction logic across all views.
The color panel should show the complete garment appearance, silhouette, color matching, print/pattern, fabric texture, and key design details.
The CAD panel must look like a factory-ready technical flat sketch: strict orthographic views, no model body, no shadows, no perspective distortion, white background, crisp vector-like black linework, consistent line weight, symmetrical garment balance, visible seam lines, panel joins, darts, pleats, gathers, pocket placements, closures, trims, stitching/topstitching, openings, cuffs, waistband, hem, and inner construction lines where visible.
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
