// Synced from dyyai-DYUBatch image-workshop on 2026-12-01.
export const WORKSHOP_PROMPT_VERSION = 4;
export const WORKSHOP_RECOGNITION_VERSION = 3;
export const DEFAULT_SETTINGS = {
    taskLabel: '', imageModel: '', preset: 'standard', backgroundStyle: 'stone',
    backgroundColor: '#C9D5CF', surface: 'wood', scene: 'desk', brandText: '',
    customRequirements: '', aspectRatio: '1:1', resolution: '1K', format: 'webp',
    quality: 85, smartDecoration: false, decorationLevel: 'light', skipHuman: false,
    analysisProviderId: '', analysisModel: '', keepOriginalName: false,
};
export const PRESETS = [
    { id: 'standard', label: '标准出图', description: '整理主体、重建布光与构图，生成干净的展示图片。' },
    { id: 'packaging', label: '品牌棚拍', description: '突出产品与包装，保留品牌、型号、规格和印刷信息。' },
    { id: 'retouch', label: '原图精修', description: '保留原背景与构图，改善曝光、清晰度和材质。' },
    { id: 'scene', label: '场景重绘', description: '根据场景重新组织背景、摆位与氛围。' },
    { id: 'custom', label: '完全自定义', description: '根据填写的创作要求控制重绘。' },
];
export const BACKGROUND_STYLES = [
    {
        id: 'stone', label: '浅灰石台', description: '浅灰渐变背景、石质展台、左上柔光。', image: '/image-workshop/stone.svg',
        prompt: 'A minimalist matte light-gray architectural stone podium, a soft neutral light-gray gradient background, diffused light from the upper left and a subtle natural contact shadow.',
    },
    {
        id: 'white', label: '纯白柔影', description: '纯白无缝背景，底部自然柔影。', image: '/image-workshop/white.svg',
        prompt: 'A clean seamless white studio backdrop continuing into an uninterrupted white floor, balanced diffused light and a soft realistic contact shadow.',
    },
    {
        id: 'gray', label: '柔灰渐变', description: '无展台的柔灰渐变，均匀棚拍光。', image: '/image-workshop/gray.svg',
        prompt: 'A quiet soft-gray studio gradient continuing into an uninterrupted matching floor, even professional studio lighting and a delicate contact shadow.',
    },
    {
        id: 'warm', label: '米白暖调', description: '米白背景、暖色侧光、柔和阴影。', image: '/image-workshop/warm.svg',
        prompt: 'A creamy off-white studio backdrop continuing into a seamless matching floor, gentle warm side lighting and soft natural shadows, with a restrained warm-neutral palette.',
    },
    {
        id: 'dark', label: '深色质感', description: '深灰背景，轮廓光勾勒材质。', image: '/image-workshop/dark.svg',
        prompt: 'A refined dark-charcoal studio backdrop and continuous matching flat studio floor, controlled rim lighting and subtle reflections that reveal the original material and silhouette without changing the product color.',
    },
    {
        id: 'solid', label: '品牌纯色', description: '自选品牌色，保持简洁构图。', image: '/image-workshop/solid.svg',
        prompt: 'A seamless single-color studio background and matching continuous flat floor, clear commercial lighting, a natural contact shadow and uncluttered visual spacing.',
    },
    {
        id: 'gradient', label: '柔和彩渐变', description: '低饱和彩色渐变，轻盈柔光。', image: '/image-workshop/gradient.svg',
        prompt: 'A soft low-saturation pastel color gradient backdrop continuing into a seamless matching flat studio floor, airy diffused light and a subtle contact shadow; keep the product colors factual.',
    },
    {
        id: 'natural', label: '自然材质台面', description: '木纹或石材台面，自然日光。', image: '/image-workshop/natural.svg',
        prompt: 'A realistic natural-material tabletop in soft daylight, restrained depth of field and realistic contact shadows.',
    },
];
export const ASPECT_RATIOS = [
    { id: 'source', label: '跟随原图', description: '按每张原图的宽高比生成。' },
    { id: '1:1', label: '1:1', description: '正方形' },
    { id: '3:4', label: '3:4', description: '竖版展示' },
    { id: '4:3', label: '4:3', description: '横版展示' },
    { id: '16:9', label: '16:9', description: '宽屏横版' },
    { id: '9:16', label: '9:16', description: '全屏竖版' },
    { id: '2:3', label: '2:3', description: '竖版摄影' },
    { id: '3:2', label: '3:2', description: '横版摄影' },
    { id: '5:4', label: '5:4', description: '横版展示' },
    { id: '4:5', label: '4:5', description: '竖版展示' },
    { id: '21:9', label: '21:9', description: '超宽横版' },
];
export function supportedWorkshopRatios(_model, configuredRatios) {
    if (configuredRatios !== undefined) {
        return [...new Set(configuredRatios.map(ratio => ratio.trim()).filter(ratio => /^[1-9]\d*:[1-9]\d*$/.test(ratio)))];
    }
    return ASPECT_RATIOS.filter(option => option.id !== 'source').map(option => option.id);
}
const PRODUCT_RULES = [
    { product: '手机保护壳', matches: /手机壳|保护壳|(?:\b(?:phone|iphone|samsung|apple)\b.*\bcase\b)|(?:\bcase\b.*\b(?:phone|iphone|samsung|apple)\b)/, decorations: ['简洁几何形状', '克制的光影层次'] },
    { product: '耳机', matches: /耳机|\b(?:earbuds?|earphones?|headphones?|headsets?|airpods?)\b/, decorations: ['少量几何元素', '柔和科技光效'] },
    { product: '数码产品', matches: /手机|平板|电脑|键盘|鼠标|相机|充电器|智能手表|\b(?:iphone\d*|smartphone|phone|tablet|laptop|keyboard|mouse|camera|charger|smartwatch)\b/, decorations: ['简洁几何元素', '轻微轮廓光'] },
    { product: '家用电器', matches: /咖啡机|磨豆机|榨汁机|料理机|吸尘器|\b(?:grinder|blender|vacuum)\b|\bcoffee\s+(?:machine|maker)\b/, decorations: ['简洁台面', '自然光影'] },
    { product: '清洁用品', matches: /清洁|洗洁|洗衣|洗涤|消毒液|\b(?:cleaner|cleaning|detergent|disinfectant|dishwashing)\b/, decorations: ['少量清透水珠', '清新光影'] },
    { product: '香水与香氛', matches: /香水|香氛|香薰|蜡烛|\b(?:perfume|fragrance|cologne|diffuser|candles?)\b/, decorations: ['少量通透光影', '精致的几何材质'] },
    { product: '护肤产品', matches: /精华|面霜|护肤|防晒|乳液|洁面|\b(?:serum|skincare|moisturizer|sunscreen|lotion|cleanser)\b/, decorations: ['少量清透水珠', '柔和光影'] },
    { product: '彩妆产品', matches: /口红|唇釉|粉底|眼影|\b(?:lipstick|makeup|foundation|eyeshadow|lipgloss)\b/, decorations: ['简洁色块', '精致几何元素'] },
    { product: '饮水容器', matches: /水杯|保温杯|水壶|杯子|\b(?:tumbler|mug|thermos)\b|\bwater\s+bottle\b/, decorations: ['简洁台面', '自然光影'] },
    { product: '家居摆件', matches: /摆件|木雕|花瓶|家居|\b(?:ornament|sculpture|vase|decor)\b/, decorations: ['自然材质', '少量植物点缀'] },
    { product: '家居用品', matches: /茶几|桌子|台灯|椅子|沙发|\b(?:desk|chair|lamp|sofa)\b|\bcoffee\s+table\b/, decorations: ['自然光影', '克制的植物点缀'] },
    { product: '服装', matches: /衬衫|衣服|外套|毛衣|连衣裙|\b(?:shirt|jacket|sweater|dress|clothing|hoodie)\b/, decorations: ['柔和布艺层次', '自然光影'] },
    { product: '鞋履', matches: /运动鞋|皮鞋|鞋子|\b(?:shoes?|sneakers?|boots?)\b/, decorations: ['简洁几何台面', '自然光影'] },
    { product: '箱包', matches: /手提包|背包|皮包|行李箱|\b(?:handbag|backpack|bag|suitcase)\b/, decorations: ['简洁材质层次', '柔和光影'] },
    { product: '首饰', matches: /项链|手链|耳环|戒指|\b(?:necklace|bracelet|earrings?|ring|jewelry|jewellery)\b/, decorations: ['精致织物', '克制的光泽反射'] },
    { product: '小配饰', matches: /钥匙扣|挂件|\b(?:keychain|keyring|charm)\b/, decorations: ['简洁几何元素', '自然光影'] },
    { product: '文具', matches: /文具|笔记本|铅笔|钢笔|\b(?:stationery|notebook|pencil|pen)\b/, decorations: ['少量纸张层次', '自然桌面光影'] },
    { product: '咖啡产品', matches: /咖啡|\b(?:coffee|espresso)\b/, decorations: ['少量咖啡豆', '暖色材质'] },
    { product: '茶饮产品', matches: /茶叶|茶饮|绿茶|红茶|抹茶|\b(?:tea|matcha)\b/, decorations: ['少量茶叶', '自然柔光'] },
    { product: '乳制品', matches: /酸奶|牛奶|奶酪|\b(?:yogurt|yoghurt|milk|cheese)\b/, decorations: ['柔和乳白色元素', '轻盈光影'] },
    { product: '饮料', matches: /饮料|果汁|汽水|苏打水|\b(?:juice|soda|beverage|drink|sparkling)\b/, decorations: ['少量清透水珠', '清爽光影'] },
    { product: '水果与生鲜', matches: /水果|鲜果|生鲜|\bfruit\b|\b(?:fresh\s+(?:apples?|berries|strawberries)|apples?\s+fruit)\b/, decorations: ['自然光影', '与原图一致的少量同类食材'] },
];
const normalizeFilename = (fileName) => fileName.split(/[\\/]/).pop().replace(/\.[^.]+$/, '').normalize('NFKC').toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
const DECORATION_THEMES = [
    { label: '黑森林', matches: /黑森林|\bblack\s+forest\b/, decorations: ['黑森林主题的少量深色浆果与樱桃装饰', '仅在源图已有巧克力或蛋糕视觉线索时点缀少量巧克力碎'] },
    { label: '草莓', matches: /草莓|\bstrawberr(?:y|ies)\b/, decorations: ['少量草莓点缀'] },
    { label: '蓝莓', matches: /蓝莓|\bblueberr(?:y|ies)\b/, decorations: ['少量蓝莓点缀'] },
    { label: '黑莓', matches: /黑莓|\bblackberr(?:y|ies)\b/, decorations: ['少量黑莓点缀'] },
    { label: '覆盆子', matches: /覆盆子|树莓|\braspberr(?:y|ies)\b/, decorations: ['少量覆盆子点缀'] },
    { label: '樱桃', matches: /樱桃|车厘子|\bcherr(?:y|ies)\b/, decorations: ['少量樱桃点缀'] },
    { label: '石榴', matches: /石榴|\bpomegranates?\b/, decorations: ['少量石榴籽与切面点缀'] },
    { label: '奇异果', matches: /奇异果|猕猴桃|\bkiwi(?:fruit)?s?\b/, decorations: ['少量奇异果切片点缀'] },
    { label: '菠萝', matches: /菠萝|凤梨|\bpineapples?\b/, decorations: ['少量菠萝切片点缀'] },
    { label: '混合莓果', matches: /混合莓|综合莓|杂莓|\b(?:(?:mixed|wild)\s+berr(?:y|ies)|berr(?:y|ies)\s+(?:mix|blend))\b/, decorations: ['少量混合莓果点缀'] },
    { label: '柠檬', matches: /柠檬|\blemons?\b/, decorations: ['少量柠檬片点缀'] },
    { label: '青柠', matches: /青柠|\blimes?\b/, decorations: ['少量青柠切片点缀'] },
    { label: '芒果', matches: /芒果|\bmango(?:es|s)?\b/, decorations: ['少量芒果点缀'] },
    { label: '葡萄', matches: /葡萄|\bgrapes?\b/, decorations: ['少量葡萄点缀'] },
    { label: '西瓜', matches: /西瓜|\bwatermelons?\b/, decorations: ['少量西瓜切片点缀'] },
    { label: '甜橙', matches: /甜橙|橙子|橘子|\boranges?\b/, decorations: ['少量甜橙切片点缀'] },
    { label: '桃子', matches: /桃子|蜜桃|\bpeach(?:es)?\b/, decorations: ['少量桃子切片点缀'] },
    { label: '荔枝', matches: /荔枝|\b(?:lychee|litchi)s?\b/, decorations: ['少量荔枝点缀'] },
    { label: '百香果', matches: /百香果|\bpassion\s*fruits?\b/, decorations: ['少量百香果切面点缀'] },
    { label: '薄荷', matches: /薄荷|\b(?:mint|menthol)\b/, decorations: ['少量薄荷叶点缀'] },
    { label: '冰感', matches: /冰感|冰爽|冰晶|冰块|冰|\b(?:ice|iced|icy|frost)\b/, decorations: ['少量透明冰晶与清凉水珠'] },
    { label: '山泉', matches: /山泉|\bmountain\s+spring\b/, decorations: ['清透水滴与山泉般的清新光影'] },
    { label: '热带', matches: /热带|\btropical\b/, decorations: ['热带氛围的柔和光影'] },
    { label: '蓝色主题', matches: /蓝色怪兽|\bblue\s+monster\b/, decorations: ['蓝色清凉光影与通透几何装饰'] },
    { label: '玫瑰', matches: /玫瑰|\brose\b/, decorations: ['少量玫瑰花瓣', '柔和光影'] },
];
const THEME_COMPATIBLE_PRODUCTS = new Set(['乳制品', '饮料', '水果与生鲜', '茶饮产品', '咖啡产品', '清洁用品', '香水与香氛']);
export function inferFilenameThemes(fileName, product = '') {
    const name = normalizeFilename(fileName);
    const rule = PRODUCT_RULES.find(candidate => candidate.product === product || candidate.matches.test(product.normalize('NFKC').toLowerCase()));
    const themes = !rule || THEME_COMPATIBLE_PRODUCTS.has(rule.product)
        ? DECORATION_THEMES.filter(theme => theme.matches.test(name)) : [];
    return { themes: themes.map(theme => theme.label), decorations: [...new Set(themes.flatMap(theme => theme.decorations))] };
}
export function inferProductDecoration(fileName) {
    const name = normalizeFilename(fileName);
    const rule = PRODUCT_RULES.find(candidate => candidate.matches.test(name));
    const hints = inferFilenameThemes(fileName, rule?.product);
    const decorations = [...new Set([...(rule?.decorations || []), ...hints.decorations])];
    return {
        product: rule?.product || '未明确识别', decorations,
        themes: hints.themes, confidence: rule ? 0.9 : hints.themes.length ? 0.75 : 0,
    };
}
export function refreshWorkshopRecognition(item) {
    if (item.recognitionVersion === WORKSHOP_RECOGNITION_VERSION)
        return item;
    const inferred = inferProductDecoration(item.fileName);
    if (item.decorationOverride !== undefined || item.recognitionSource === 'manual') {
        return { ...item, themes: item.themes || inferred.themes, recognitionSource: 'manual', recognitionVersion: WORKSHOP_RECOGNITION_VERSION };
    }
    if (item.visionRecognition)
        return { ...item, recognitionSource: 'vision', recognitionVersion: WORKSHOP_RECOGNITION_VERSION };
    return {
        ...item, product: inferred.product, decorations: inferred.decorations, themes: inferred.themes,
        recognitionSource: inferred.confidence > 0 ? 'filename' : 'unknown', recognitionVersion: WORKSHOP_RECOGNITION_VERSION,
    };
}
function sourceRatio(item) {
    if (item.aspectRatio && /^\d+:\d+$/.test(item.aspectRatio))
        return item.aspectRatio;
    if (!item.width || !item.height)
        return '1:1';
    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    const divisor = gcd(item.width, item.height);
    return `${item.width / divisor}:${item.height / divisor}`;
}
function backgroundPrompt(settings) {
    const style = BACKGROUND_STYLES.find(option => option.id === settings.backgroundStyle) || BACKGROUND_STYLES[0];
    const color = /^#[\da-f]{6}$/i.test(settings.backgroundColor) ? settings.backgroundColor : '#C9D5CF';
    const detail = settings.backgroundStyle === 'solid' ? ` Use background color ${color}.`
        : settings.backgroundStyle === 'natural' ? ` The tabletop is ${settings.surface === 'stone' ? 'natural stone' : 'natural wood with subtle grain'}.` : '';
    return `${style.prompt}${detail}`;
}
const PLATFORM_WORDS = '(?:石台|石质台|展台|台座|底座|大理石板|石板|pedestals?|podiums?|plinths?|display\\s+(?:platforms?|stands?)|(?:marble|stone)\\s+slabs?)';
const PLATFORM_PATTERN = new RegExp(PLATFORM_WORDS, 'i');
const NEGATED_PLATFORM_PATTERN = new RegExp(`(?:不要|不加|不放|不使用|不需要|禁止|避免|无需|去掉|移除|去除|\\bwithout\\b|\\bavoid\\b|\\bexclude\\b|\\bremove\\b|\\bno\\b|\\bnot\\b)(?:\\s|任何|额外|新的|一个|的|添加|增加|使用|放置|设置|保留|石质|a\\s|an\\s|any\\s|additional\\s|extra\\s|new\\s|add\\s|use\\s|include\\s|place\\s|stone\\s){0,20}${PLATFORM_WORDS}`, 'i');
const BACKGROUND_STRUCTURE_PATTERN = /石台|石质台|展台|台座|底座|大理石|石板|石纹|木纹|木桌|木质台|pedestal|podium|plinth|marble|stone\s+(?:slab|platform|podium|texture|table)|wood(?:en)?\s+(?:grain|floor|table|platform)|display\s+(?:stand|platform)|raised\s+(?:stage|platform)/i;
const AUTOMATIC_BACKGROUND_DIRECTION = /背景|底色|底图|(?:白|黑|灰|纯色|彩色|渐变)底|(?:主|整体|全局|整个画面|整张图|整幅画)(?:色|配色|色调)|以[^，,；;。]{0,40}为主色|(?:大面积|大片|整片)[^，,；;。]{0,16}(?:白色|黑色|灰色|蓝色|粉色|紫色)[^，,；;。]{0,8}(?:留白|空间|色块)|(?:桌面|家具|室内|户外|客厅|厨房|森林|海滩|城市|山谷)[^，,；;。]{0,8}(?:场景|环境|布景)|\b(?:background|backdrop|scene)\b|\b(?:overall|global|dominant|primary|main)\s+(?:colou?r|palette|tone)|\bcolou?r\s+scheme\b|\bpalette\s+(?:of|is|:)\b|\b(?:large|expansive|mostly|predominantly)\s+(?:white|black|grey|gray|blue)\s+(?:negative\s+)?space\b/i;
const FUNCTIONAL_PRODUCT_BASE = /(?:产品|设备|原有|自带|机身|充电|功能|牙刷|音箱)[^，,；;。]{0,12}(?:底座|底盘|基座|充电座)|\b(?:functional|charging|product|original|integrated)\b[^,;.]{0,20}\b(?:base|dock|stand)\b/i;
const LOCAL_DECORATION_DIRECTION = /局部|点缀|装饰|光影|光晕|光效|光环|投影|水珠|水滴|冰晶|水果|樱桃|莓果|叶片|产品|包装|品牌|文字|屏幕|按键|\b(?:accent|local|highlight|glow|rim|light|shadow|droplet|ice|fruit|leaves|leaf|cherr(?:y|ies)|berr(?:y|ies)|branding|brand|logo|label|product|packaging|screen)\b/i;
export function hasExplicitPlatformRequest(text) {
    return text.split(/[，,。；;!！?？\n]/).some(clause => PLATFORM_PATTERN.test(clause) && !NEGATED_PLATFORM_PATTERN.test(clause));
}
function platformRequested(settings, item) {
    return hasExplicitPlatformRequest(`${settings.customRequirements}\n${item.decorationOverride || ''}`);
}
export function filterDecorationSuggestionsForBackground(settings, item, suggestions) {
    if (!['standard', 'packaging'].includes(settings.preset) || item.decorationOverride !== undefined || item.recognitionSource === 'manual')
        return [...suggestions];
    function allowedStructure(clause) {
        if (FUNCTIONAL_PRODUCT_BASE.test(clause) || platformRequested(settings, item))
            return true;
        if (settings.backgroundStyle === 'stone')
            return !/木纹|木桌|木质台|wood(?:en)?\s+(?:grain|floor|table|platform)/i.test(clause);
        if (settings.backgroundStyle === 'natural') {
            const wrongMaterial = settings.surface === 'wood' ? /大理石|石纹|石板|marble|stone\s+(?:slab|texture|table)/i : /木纹|木桌|木质台|wood(?:en)?\s+(?:grain|floor|table)/i;
            return !PLATFORM_PATTERN.test(clause) && !wrongMaterial.test(clause);
        }
        return !BACKGROUND_STRUCTURE_PATTERN.test(clause);
    }
    return suggestions.flatMap(suggestion => {
        const resetsBackground = AUTOMATIC_BACKGROUND_DIRECTION.test(suggestion);
        const clauses = suggestion.split(/[，,；;。]/).map(clause => clause.trim()).filter(Boolean);
        const retained = clauses.filter(clause => !AUTOMATIC_BACKGROUND_DIRECTION.test(clause) && allowedStructure(clause)
            && (!resetsBackground || LOCAL_DECORATION_DIRECTION.test(clause)));
        return retained.length ? [retained.join('，')] : [];
    });
}
function backgroundStructurePrompt(settings, item) {
    if (!['standard', 'packaging'].includes(settings.preset))
        return '';
    if (platformRequested(settings, item))
        return 'Background structure exception explicitly requested by the user: render only the platform or slab requested in the user creative requirements or manual decoration directions. Keep the rest of the selected background style; this exception is not permission for automatic recognition to add other furniture or display structures.';
    if (settings.backgroundStyle === 'stone')
        return 'Selected background structure: a minimalist matte light-gray stone podium is allowed for this stone style. Do not add a wooden floor or unrelated furniture. Supporting decoration must fit around this selected structure.';
    if (settings.backgroundStyle === 'natural')
        return `Selected background structure: a flat natural ${settings.surface === 'stone' ? 'stone' : 'wood'} tabletop in daylight. Use only that selected tabletop material. Do not add a separate raised pedestal, display podium or extra slab on top of it. Supporting decoration must not replace this structure.`;
    const surfaces = {
        white: 'a pure-white seamless backdrop and continuous white flat floor',
        gray: 'a soft-gray gradient backdrop and continuous matching flat studio floor',
        warm: 'a warm creamy off-white backdrop and continuous matching flat studio floor',
        dark: 'a charcoal backdrop and continuous matching flat studio floor',
        solid: `a seamless solid ${settings.backgroundColor} backdrop and continuous matching flat studio floor`,
        gradient: 'a continuous soft pastel color-gradient backdrop and seamless matching flat studio floor',
    };
    return `Selected background structure is mandatory: ${surfaces[settings.backgroundStyle]}. Do not add a pedestal, podium, plinth, raised display platform, thick stone slab, marble block, front-faced display stage, stone-textured floor or wood-grain floor. Do not transfer a platform from the reference image or from automatic visual/decorative suggestions. These exclusions concern added scene props, not functional bases/components belonging to the actual product or packaging. Automatic themes and decorations are local accents only: they must not reset the overall background, canvas palette or scene, even when the source image originally had a white background. Fruit, leaves, ice, droplets and other approved supporting props may remain on the continuous flat surface; they must not change the selected background structure. Only an explicit user request for a different structure, background or scene can create an intentional exception.`;
}
function presetPrompt(settings) {
    if (settings.preset === 'retouch')
        return 'Retouch the original image conservatively. Preserve the existing background, composition, camera angle, objects and layout. Improve exposure, focus and natural material texture without adding props or replacing the scene.';
    if (settings.preset === 'custom')
        return 'Create an edited image following the user creative requirements below. Keep the actual product as the source of truth; do not impose an unrelated studio background or props.';
    if (settings.preset === 'scene') {
        const scenes = { desk: 'a restrained realistic desktop scene', home: 'a tasteful realistic home interior', outdoor: 'a believable outdoor daylight scene' };
        return `Recompose the source product within ${scenes[settings.scene]}. Use physically plausible perspective, scale, light and contact shadows. Keep the product clearly visible and the environment subordinate.`;
    }
    const task = settings.preset === 'packaging'
        ? 'Create a professional studio image of the product and every visible package. Keep packaging artwork legible and give the product and packaging clear visual spacing without obscuring labels.'
        : 'Create a clean photorealistic commercial image from the supplied source. Keep the actual product clearly visible with balanced breathing room. Rebuild the source background and lighting using the selected background style below; do not simply retain the original poster background. Re-layout the product and existing source brand assets as one coherent new composition.';
    return `${task}\nSelected background style to actually render: ${backgroundPrompt(settings)}\nClean up generic promotional slogans, feature lists and non-brand poster graphics only where the user has not asked to retain them. Existing brand logos, brand names and model or series names are not generic advertising to discard, even when placed outside the physical product. Rebuild the background behind them and retain or clearly re-layout these original brand assets.`;
}
function decorationPrompt(settings, item) {
    if (settings.preset === 'retouch')
        return 'Do not introduce additional decorative props or change the existing object layout.';
    if (!settings.smartDecoration)
        return 'Do not introduce unrequested decorative props. Any explicitly requested props must remain secondary and must not obscure the source product or its markings.';
    const recognized = inferProductDecoration(item.fileName);
    const product = item.product?.trim() || recognized.product;
    const suggestions = item.decorations ?? recognized.decorations;
    const decorations = item.decorationOverride !== undefined ? item.decorationOverride.trim()
        : filterDecorationSuggestionsForBackground(settings, item, suggestions).join('、');
    if (!decorations)
        return item.decorationOverride !== undefined
            ? 'The user cleared the automatic decoration suggestions. Add no decorative props unless explicitly requested in the user creative requirements.'
            : 'The filename does not establish suitable decoration themes. Keep automatic decoration minimal; apply any explicit user creative requirements for props.';
    const levels = { light: 'Use very few small accents', medium: 'Use a modest supporting arrangement', rich: 'Use a richer supporting arrangement while retaining clear breathing room' };
    const manual = item.decorationOverride !== undefined || item.recognitionSource === 'manual';
    const themes = manual ? [] : filterDecorationSuggestionsForBackground(settings, item, item.themes ?? recognized.themes);
    const themeInstruction = manual
        ? 'The manually approved decoration directions replace all automatic filename themes. Use only the requested elements below, without adding the previously inferred fruit or other themes.'
        : `Decorative theme cues: ${themes.length ? themes.join('、') : 'supporting elements suitable for the product'}. These theme cues are independent visual styling directions, not a claim that the product itself is fruit, food or a particular ingredient. Fruit, mint, ice and similar accents may decorate a non-food product image without replacing the product or changing its branding. Reject a mismatched inferred product category rather than discarding independent decorative themes solely because the visible product is not food.`;
    const origin = item.visionRecognition ? 'Visual image recognition identifies' : 'Filename-only category cue (not visual recognition)';
    const uncertainty = item.visionRecognition?.uncertain ? ` Recognition uncertainty: ${item.visionRecognition.reason || 'visual information is insufficient'}; follow the user-confirmed product description and never invent missing product facts.` : '';
    return `Intelligent decoration is enabled. ${origin}: ${product}; the visible image, not a filename theme, determines the actual physical product.${uncertainty} ${themeInstruction} ${levels[settings.decorationLevel]} based on: ${decorations}. Make the requested accents recognizable in the surrounding negative space or at the base while actually applying the selected background style. They must remain secondary, never cover the product, packaging print or existing brand blocks, and must not imply ingredients, efficacy or specifications absent from the source.`;
}
export function buildWorkshopPrompt(settings, item) {
    const recognizedItem = refreshWorkshopRecognition(item);
    const ratio = settings.aspectRatio === 'source' ? sourceRatio(item) : settings.aspectRatio;
    const canvas = settings.preset === 'retouch'
        ? `Target canvas aspect ratio: ${ratio}. Preserve the source framing and relative layout without stretching or distorting the product. If the ratio requires a canvas change, extend the existing background around the intact source image rather than recomposing, moving objects or cropping source content.`
        : `Target canvas aspect ratio: ${ratio}. Recompose within this canvas without stretching or distorting the product. Keep the complete product visible with balanced margins.`;
    return [
        'Combined editing instructions: apply the selected preset, background, canvas, existing brand assets, user creative requirements and enabled decorative themes together in one result. User creative requirements override optional preset cleanup and composition defaults; a standard preset must not silently suppress them. Keep factual product identity and warnings accurate throughout.',
        presetPrompt(settings),
        canvas,
        'Source brand preservation: identify and preserve all existing logos, brand names and model or series names, both printed on the product or packaging and displayed as separate brand blocks elsewhere in the source image. Retain their exact wording and recognizable visual identity. If the background changes, keep or clearly re-layout the existing outside-product brand block in the new composition; do not erase it as generic poster text. Do not invent a new logo, brand claim or advertising slogan.',
        settings.brandText.trim() ? `Mandatory exact spelling reference for existing source branding: ${settings.brandText.trim()}. Preserve the corresponding source brand name/logo and any associated existing model or series wording, including source brand blocks above or beside the product. This reference is not an exclusive list: do not shorten a longer source brand/series block to just the supplied word. Do not invent this brand on a source product where it is absent or transfer one variant name to another product.` : '',
        settings.customRequirements.trim() ? `User creative requirements, mandatory in this preset and applied together with the selected background and branding:\n${settings.customRequirements.trim()}` : '',
        decorationPrompt(settings, recognizedItem),
        backgroundStructurePrompt(settings, recognizedItem),
        'Factual fidelity constraints: preserve the actual product identity, shape, proportions, colors and material. Preserve all visible logos, brand and model names, variant information, factual specifications, packaging artwork and warnings printed on the product or packaging verbatim. Do not guess unreadable print, invent claims, change factual markings, or remove attributions or watermarks. These constraints protect product facts; they do not require keeping the old background or deleting an existing standalone brand block, and do not cancel user requests about the surrounding composition.',
    ].filter(Boolean).join('\n\n');
}
function sourceIdentity(source) {
    const item = source;
    const manual = item.decorationOverride !== undefined || item.recognitionSource === 'manual';
    return {
        fingerprint: source.fingerprint || source.sourcePath,
        relativePath: source.relativePath,
        fileName: source.fileName,
        width: source.width, height: source.height,
        manualRecognition: manual ? {
            product: item.product?.trim() || '',
            decorations: item.decorationOverride === undefined ? item.decorations || null : null,
            decorationOverride: item.decorationOverride ?? null,
        } : null,
    };
}
export function settingsSignature(settings, sources) {
    const { taskLabel: _taskLabel, keepOriginalName, ...generationSettings } = settings;
    const namingSettings = keepOriginalName ? { ...generationSettings, keepOriginalName: true } : generationSettings;
    const orderedSettings = Object.fromEntries(Object.entries(namingSettings).sort(([left], [right]) => left.localeCompare(right)));
    return JSON.stringify({ version: WORKSHOP_PROMPT_VERSION, recognitionVersion: WORKSHOP_RECOGNITION_VERSION, settings: orderedSettings, sources: sources.map(sourceIdentity) });
}
