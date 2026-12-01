import {
    DEFAULT_SETTINGS, PRESETS, BACKGROUND_STYLES, ASPECT_RATIOS,
    buildWorkshopPrompt, inferProductDecoration, settingsSignature,
} from './workshop-shared.js';
import {
    buildVisionRecognitionPrompt, parseVisionRecognition, applyVisionRecognition,
    visionRecognitionCacheKey, WORKSHOP_VISION_PROMPT_VERSION,
} from './workshop-vision.js';

const ids = {
    sourcePath: 'folderPath', preset: 'editPreset', skipHuman: 'skipHumanImages',
    analysisModel: 'visionModel', workers: 'maxWorkers', sample: 'startSample',
    batch: 'startBatch', runState: 'progressText', progress: 'progressFill',
};
const el = id => document.getElementById(ids[id] || id);
const statuses = {pending: '待处理', processing: '处理中', completed: '成功', failed: '失败', skipped: '跳过'};
const state = {items: [], batch: null, busy: false, stopping: false, timer: null};
const draftKey = 'image-workshop-draft-v1';
const settingIds = Object.keys(DEFAULT_SETTINGS).filter(id => el(id));
const sourceUrl = item => '/api/workshop/sources/' + encodeURIComponent(item.sourcePath);
const resultUrl = item => '/api/workshop/batches/' + state.batch.id + '/outputs/' + item.id;
const outputDefaults = {outputDir: './output_main_webp', skipHumanDir: './skipped_human', preserveDirectories: true};

async function api(path, body) {
    const options = body instanceof FormData ? {method: 'POST', body} : body === undefined ? {} : {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body),
    };
    const response = await fetch(path, options);
    const data = await response.json().catch(() => null);
    if (!response.ok) throw Error(data?.message || data?.error || '请求失败（' + response.status + '）');
    return data;
}

function notice(message, error = false) {
    const box = document.createElement('p');
    box.className = 'alert ' + (error ? 'error' : '');
    box.textContent = message;
    el('notice').replaceChildren(box);
}

function settings() {
    const values = Object.fromEntries(settingIds.map(id => [
        id, el(id).type === 'checkbox' ? el(id).checked : el(id).value,
    ]));
    return {...DEFAULT_SETTINGS, ...values, quality: Number(values.quality), ...outputDefaults,
        outputDir: el('outputDir').value.trim(), skipHumanDir: el('skipHumanDir').value.trim(),
        analysisProviderId: el('baseUrl').value.trim()};
}

function applySettings(value) {
    value = {...DEFAULT_SETTINGS, ...value};
    settingIds.forEach(id => {
        if (el(id).type === 'checkbox') el(id).checked = Boolean(value[id]);
        else el(id).value = value[id];
    });
    el('outputDir').value = value.outputDir || outputDefaults.outputDir;
    el('skipHumanDir').value = value.skipHumanDir || outputDefaults.skipHumanDir;
    if (value.analysisProviderId) el('baseUrl').value = value.analysisProviderId;
    ensureModel('imageModel', value.imageModel);
    ensureModel('analysisModel', value.analysisModel);
    updateFields();
}

function ensureModel(id, value) {
    if (!value) return;
    if (![...el(id).options].some(option => option.value === value)) el(id).add(new Option(value, value));
    el(id).value = value;
}

function updateFields() {
    const value = settings();
    el('presetDescription').textContent = PRESETS.find(p => p.id === value.preset)?.description || '';
    el('backgroundFields').hidden = !['standard', 'packaging'].includes(value.preset);
    el('sceneField').hidden = value.preset !== 'scene';
    el('colorField').hidden = value.backgroundStyle !== 'solid';
    el('surfaceField').hidden = value.backgroundStyle !== 'natural';
    el('decorationField').hidden = !value.smartDecoration || value.preset === 'retouch';
    el('smartDecoration').disabled = state.busy || value.preset === 'retouch';
    document.querySelectorAll('[data-style]').forEach(button => {
        button.setAttribute('aria-pressed', button.dataset.style === value.backgroundStyle);
    });
    const matches = state.batch?.signature === settingsSignature(value, state.items);
    el('batch').textContent = !state.batch ? '开始批量' : !matches ? '以新设置开始批次'
        : state.items.some(item => item.status === 'pending') ? '继续批量' : '本批已处理完毕';
    el('batch').disabled = state.busy || Boolean(matches && !state.items.some(item => item.status === 'pending'));
    el('sample').disabled = state.busy || Boolean(matches && !state.items.some(item => item.status === 'pending'));
    el('retry').disabled = state.busy || !matches || !state.items.some(item => item.status === 'failed');
}

function saveDraft() {
    try {
        localStorage.setItem(draftKey, JSON.stringify({items: state.items, batchId: state.batch?.id,
            settings: settings(), sourcePath: el('sourcePath').value, workers: Number(el('workers').value)}));
    } catch { /* Full browser storage does not prevent generation or persisted batch history. */ }
}

function setBusy(busy) {
    state.busy = busy;
    document.querySelectorAll('.controls input, .controls textarea, .controls select, .controls button, #config input, #config select, #config button, #newSession').forEach(input => {
        input.disabled = busy;
    });
    ['sample', 'batch', 'retry'].forEach(id => { el(id).disabled = busy; });
    el('stop').disabled = !busy;
    updateFields();
}

function button(text, action, disabled = false) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'button secondary';
    node.textContent = text;
    node.disabled = disabled;
    node.addEventListener('click', () => Promise.resolve(action()).catch(error => notice(error.message, true)));
    return node;
}

function modal(title, content) {
    el('modalTitle').textContent = title;
    el('modalBody').replaceChildren(content);
    el('modal').showModal();
}

function compare(item) {
    const grid = document.createElement('div');
    grid.className = 'compare-grid';
    [['原图', sourceUrl(item)], ['成品', item.status === 'completed' ? resultUrl(item) : '']].forEach(([label, url]) => {
        const figure = document.createElement('figure');
        const caption = document.createElement('figcaption');
        caption.textContent = label;
        figure.append(caption);
        if (url) {
            const image = new Image();
            image.src = url;
            image.alt = label + ' ' + item.fileName;
            image.loading = 'lazy';
            figure.append(image);
        }
        grid.append(figure);
    });
    return grid;
}

function recognitionField(item, label, value, change) {
    const field = document.createElement('label');
    field.className = 'field';
    field.textContent = label;
    const input = document.createElement('input');
    input.value = value;
    input.maxLength = 1000;
    input.disabled = state.busy;
    input.addEventListener('change', () => {
        change(input.value);
        item.recognitionSource = 'manual';
        render();
    });
    field.append(input);
    return field;
}

function card(item) {
    const node = document.createElement('article');
    node.className = 'workshop-card';
    node.append(compare(item));
    const heading = document.createElement('h3');
    heading.textContent = item.fileName;
    const status = document.createElement('p');
    status.className = 'item-status';
    status.textContent = statuses[item.status] + ' · ' + item.width + ' × ' + item.height;
    node.append(heading, status);
    if (item.error || item.recognitionError) {
        const error = document.createElement('p');
        error.className = 'item-error';
        error.textContent = item.error || item.recognitionError;
        node.append(error);
    }
    const actions = document.createElement('div');
    actions.className = 'form-actions';
    actions.append(button('放大对比', () => modal(item.fileName, compare(item))));
    if (item.status === 'completed') {
        const link = document.createElement('a');
        link.className = 'button secondary';
        link.textContent = '下载';
        link.href = resultUrl(item) + '?download=1';
        actions.append(link);
    }
    if (item.status === 'failed') actions.append(button('重试', () => run(false, true, [item.id]), state.busy));
    actions.append(button('移除', () => {
        state.items = state.items.filter(existing => existing.id !== item.id);
        render();
    }, state.busy));
    node.append(actions);
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const origins = {vision: '视觉识别', filename: '文件名提示', manual: '人工确认'};
    summary.textContent = (origins[item.recognitionSource] || '待识别') + ' · ' + (item.product || '未明确识别');
    details.append(summary,
        recognitionField(item, '产品描述', item.product || '', value => { item.product = value; }),
        recognitionField(item, '装饰元素（逗号分隔，可清空）', (item.decorations || []).join(', '), value => {
            item.decorations = value.split(/[,，、]/).map(part => part.trim()).filter(Boolean);
            item.decorationOverride = value;
        }),
        button('视觉识别', async () => {
            setBusy(true);
            try { await recognizeItem(item); }
            finally { setBusy(false); render(); }
        }, state.busy),
        button('确认识别', () => {
            item.recognitionSource = 'manual';
            item.decorationOverride = (item.decorations || []).join(', ');
            render();
        }, state.busy));
    node.append(details);
    return node;
}

function render() {
    const selectedStatus = el('statusFilter').value;
    const items = state.items.filter(item => !selectedStatus || item.status === selectedStatus);
    const counts = Object.fromEntries(Object.keys(statuses).map(key => [key, state.items.filter(i => i.status === key).length]));
    el('counts').textContent = state.items.length + ' 张 · 成功 ' + counts.completed + ' · 失败 ' + counts.failed + ' · 跳过 ' + counts.skipped;
    el('progress').style.width = (state.items.length ? (counts.completed + counts.failed + counts.skipped) * 100 / state.items.length : 0) + '%';
    el('batchHeading').textContent = state.batch?.settings.taskLabel || '当前素材';
    el('downloadBatch').hidden = !state.batch || !counts.completed;
    if (state.batch) el('downloadBatch').href = '/api/workshop/batches/' + state.batch.id + '/download';
    el('items').replaceChildren(...items.map(card));
    if (!items.length) el('items').textContent = state.items.length ? '当前筛选下没有图片。' : '导入图片后，可以逐张修正识别结果、对比和重试。';
    updateFields();
    renderSharedViews(counts);
    saveDraft();
}

function renderSharedViews(counts) {
    const blocked = state.items.filter(item => item.status === 'failed' && /safety|moderation|content_policy|内容审核/i.test(item.error || '')).length;
    const values = {
        pendingCount: state.items.length, successCount: counts.completed,
        failedCount: counts.failed, skippedCount: counts.skipped,
        monitorSuccess: counts.completed, monitorFailed: counts.failed,
        monitorSkipped: counts.skipped, monitorBlocked: blocked,
        totalProcessed: counts.completed + counts.failed + counts.skipped,
        successRate: counts.completed + counts.failed ? Math.round(counts.completed * 100 / (counts.completed + counts.failed)) + '%' : '—',
        totalCost: '$' + (counts.completed * .04).toFixed(2),
    };
    Object.entries(values).forEach(([id, value]) => { el(id).textContent = value; });
    el('progressBar').setAttribute('aria-valuenow', Math.round(parseFloat(el('progress').style.width) || 0));
    el('taskOutput').textContent = state.batch?.outputDirectory ? '本次输出目录：' + state.batch.outputDirectory : '';
    const logs = state.items.filter(item => item.status !== 'pending').map(item => {
        const row = document.createElement('div');
        row.className = 'log-item ' + (item.status === 'failed' ? 'error' : item.status === 'completed' ? 'success' : '');
        row.textContent = statuses[item.status] + ' · ' + item.fileName + (item.error ? ' · ' + item.error : '');
        return row;
    });
    el('folderLogs').replaceChildren(...logs);
    if (!logs.length) el('folderLogs').textContent = '任务提交后，日志会显示在这里。';
    const finished = counts.completed + counts.failed + counts.skipped;
    const distribution = {SUCCESS: counts.completed, FAILED: counts.failed - blocked, SKIPPED: counts.skipped, BLOCKED: blocked};
    document.querySelectorAll('[data-distribution]').forEach(part => {
        part.style.width = (finished ? distribution[part.dataset.distribution] * 100 / finished : 0) + '%';
    });
    renderPreview();
}

function renderPreview() {
    const ready = state.items.filter(item => item.status === 'completed');
    const folders = [...new Set(ready.map(item => item.relativePath.split('/').slice(0, -1).join('/') || '.'))];
    const filter = el('filterFolder');
    const selected = folders.includes(filter.value) ? filter.value : '';
    filter.replaceChildren(new Option('所有文件', ''), ...folders.map(folder => new Option(folder, folder)));
    filter.value = selected;
    const grid = document.createElement('div');
    grid.className = 'workshop-items';
    ready.filter(item => !selected || (item.relativePath.split('/').slice(0, -1).join('/') || '.') === selected)
        .forEach(item => grid.append(card(item)));
    el('previewContainer').classList.toggle('preview-placeholder', !ready.length);
    el('previewContainer').replaceChildren(grid);
    if (!ready.length) el('previewContainer').textContent = '当前批次暂无成品。';
}

function showTab(name) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.toggle('active', tab.id === name));
    document.querySelectorAll('[data-tab]').forEach(button => {
        button.classList.toggle('active', button.dataset.tab === name);
        if (button.dataset.tab === name) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
}

function addSources(data) {
    const known = new Set(state.items.map(item => item.fingerprint));
    const incoming = data.files.filter(item => {
        if (known.has(item.fingerprint)) return false;
        known.add(item.fingerprint);
        return true;
    }).map(item => {
        const recognized = inferProductDecoration(item.fileName);
        return {...item, ...recognized, recognitionSource: recognized.confidence ? 'filename' : 'unknown'};
    });
    state.items = [...state.items, ...incoming];
    notice('已导入 ' + incoming.length + ' 张。' + (data.warnings.length ? '\n' + data.warnings.join('\n') : ''));
    render();
}

async function upload(files) {
    if (state.busy) return;
    setBusy(true);
    try {
        // Send files separately to stay within the existing server request size limit.
        for (const file of files) {
            const form = new FormData();
            form.append('files', file);
            form.append('paths', file.webkitRelativePath || file.name);
            addSources(await api('/api/workshop/import', form));
        }
    } finally { setBusy(false); render(); }
}

async function recognizeItem(item) {
    const value = settings();
    const key = visionRecognitionCacheKey(item, value);
    if (item.visionRecognition?.cacheKey === key) {
        if (item.visionRecognition.uncertain && item.recognitionSource !== 'manual') {
            throw Error(item.fileName + '：请修正并确认识别结果后继续。');
        }
        return;
    }
    const prompts = buildVisionRecognitionPrompt();
    const data = await api('/api/workshop/recognize', {sourcePath: item.sourcePath,
        api_key: el('apiKey').value.trim(), base_url: value.analysisProviderId,
        model: value.analysisModel, ...prompts});
    const parsed = parseVisionRecognition(data.result);
    Object.assign(item, applyVisionRecognition(item, {...parsed, cacheKey: key,
        providerId: value.analysisProviderId, model: value.analysisModel,
        version: WORKSHOP_VISION_PROMPT_VERSION, analyzedAt: Date.now()}));
    if (parsed.uncertain && item.recognitionSource !== 'manual') {
        item.recognitionError = parsed.reason || '识别不确定，请确认。';
        throw Error(item.fileName + '：识别不确定，请修正产品与装饰后确认。' + (parsed.reason || ''));
    }
}

async function run(sample = false, retry = false, ids = null) {
    if (state.busy) return;
    const value = settings();
    if (!state.items.length) throw Error('请先导入图片。');
    if (!el('apiKey').value.trim() || !el('baseUrl').value.trim() || !value.imageModel.trim()) throw Error('请填写 API 与重绘模型。');
    if (value.preset === 'custom' && !value.customRequirements.trim()) throw Error('请填写自定义要求。');
    state.stopping = false;
    setBusy(true);
    render();
    try {
        const signature = settingsSignature(value, state.items);
        const changed = !state.batch || state.batch.signature !== signature;
        if (retry && changed) throw Error('当前设置与原批次有差异，请恢复原设置后重试，或开始新批次。');
        if (changed) {
            const targets = sample ? state.items.slice(0, 1) : state.items;
            for (const item of targets) {
                if (state.stopping) break;
                if (value.smartDecoration && value.preset !== 'retouch' || value.skipHuman) {
                    el('runState').textContent = '正在识别 ' + item.fileName;
                    await recognizeItem(item);
                }
            }
            if (state.stopping) return;
            const data = await api('/api/workshop/batches', {settings: value, signature: settingsSignature(value, state.items),
                items: state.items.map(item => ({...item, imagePrompt: buildWorkshopPrompt(value, item)}))});
            state.batch = data.batch;
            state.items = data.batch.items;
        } else {
            // Analyze remaining sources when continuing after a one-image sample.
            const pending = state.items.filter(item => item.status === 'pending');
            if (pending.length && (value.smartDecoration && value.preset !== 'retouch' || value.skipHuman)) {
                for (const item of sample ? pending.slice(0, 1) : pending) {
                    if (state.stopping) return;
                    await recognizeItem(item);
                }
                await api('/api/workshop/batches/' + state.batch.id + '/prepare', {
                    items: state.items.map(item => ({...item, imagePrompt: buildWorkshopPrompt(value, item)})),
                });
            }
        }
        if (state.stopping) return;
        const result = await api('/api/workshop/batches/' + state.batch.id + '/run', {
            api_key: el('apiKey').value.trim(), base_url: el('baseUrl').value.trim(),
            max_workers: Number(el('workers').value), sample, retry, ids,
        });
        state.batch = result.batch;
        state.items = result.batch.items;
        await poll();
    } catch (error) {
        notice(error.message, true);
        setBusy(false);
        render();
    } finally {
        if (state.stopping && state.batch?.status !== 'stopping') setBusy(false);
        render();
    }
}

async function poll() {
    clearTimeout(state.timer);
    try {
        const result = await api('/api/workshop/batches/' + state.batch.id);
        state.batch = result.batch;
        state.items = result.batch.items;
        const active = ['processing', 'stopping'].includes(state.batch.status);
        const labels = {processing: '处理中', stopping: '正在完成已提交图片', stopped: '已停止，待处理图片可继续', completed: '本次处理完成', ready: '已就绪'};
        el('runState').textContent = labels[state.batch.status] || state.batch.status;
        setBusy(active);
        render();
        if (active) state.timer = setTimeout(poll, 1500);
    } catch (error) {
        notice(error.message + '，正在重新连接…', true);
        state.timer = setTimeout(poll, 3000);
    }
}

async function history() {
    const {batches} = await api('/api/workshop/batches');
    const list = document.createElement('div');
    batches.forEach(batch => list.append(button(
        (batch.settings.taskLabel || '未命名批次') + ' · ' + batch.items.length + ' 张 · ' + new Date(batch.updatedAt).toLocaleString(),
        async () => {
            clearTimeout(state.timer);
            state.batch = batch;
            state.items = batch.items;
            applySettings(batch.settings);
            el('modal').close();
            showTab('folder');
            await poll();
        }, state.busy)));
    list.querySelectorAll('button').forEach(row => row.classList.add('history-row'));
    if (!batches.length) list.textContent = '还没有批次历史。';
    modal('批次历史', list);
}

function bind(id, callback) {
    el(id).addEventListener('click', () => Promise.resolve(callback()).catch(error => notice(error.message, true)));
}

PRESETS.forEach(preset => el('preset').add(new Option(preset.label, preset.id)));
ASPECT_RATIOS.forEach(ratio => el('aspectRatio').add(new Option(ratio.label, ratio.id)));
const backgroundSelect = document.createElement('select');
backgroundSelect.id = 'backgroundStyle';
backgroundSelect.hidden = true;
el('backgroundStyles').append(backgroundSelect);
BACKGROUND_STYLES.forEach(style => {
    backgroundSelect.add(new Option(style.label, style.id));
    const choice = button(style.label, () => {
        const content = document.createElement('div');
        const image = new Image();
        image.src = '/static/workshop-backgrounds/' + style.id + '.svg';
        image.alt = style.label;
        image.style.width = '100%';
        const description = document.createElement('p');
        description.textContent = style.description;
        content.append(image, description, button('使用这个背景', () => {
            backgroundSelect.value = style.id;
            updateFields();
            saveDraft();
            el('modal').close();
        }));
        modal(style.label, content);
    });
    const thumbnail = new Image();
    thumbnail.src = '/static/workshop-backgrounds/' + style.id + '.svg';
    thumbnail.alt = '';
    thumbnail.loading = 'lazy';
    choice.prepend(thumbnail);
    choice.dataset.style = style.id;
    choice.title = style.description;
    el('backgroundStyles').append(choice);
});
settingIds.push('backgroundStyle');
applySettings(DEFAULT_SETTINGS);
settingIds.forEach(id => el(id).addEventListener('change', () => {updateFields(); saveDraft();}));
el('statusFilter').addEventListener('change', render);
['fileInput', 'folderInput'].forEach(id => el(id).addEventListener('change', event => {
    upload([...event.target.files]).catch(error => notice(error.message, true));
    event.target.value = '';
}));
el('dropArea').addEventListener('dragover', event => {event.preventDefault(); el('dropArea').classList.add('dragging');});
el('dropArea').addEventListener('dragleave', () => el('dropArea').classList.remove('dragging'));
el('dropArea').addEventListener('drop', event => {
    event.preventDefault();
    el('dropArea').classList.remove('dragging');
    upload([...event.dataTransfer.files]).catch(error => notice(error.message, true));
});
bind('scan', async () => {
    if (state.busy) return;
    setBusy(true);
    try { addSources(await api('/api/workshop/import', {path: el('sourcePath').value.trim()})); }
    finally { setBusy(false); }
});
if (el('browseSourceFolder')) bind('browseSourceFolder', async () => {
    if (state.busy) return;
    const selection = await api('/api/pick_source_folder', {folder_path: el('sourcePath').value});
    if (selection.folder_path) el('sourcePath').value = selection.folder_path;
});
bind('sample', () => run(true));
bind('batch', () => run());
bind('retry', () => run(false, true));
bind('stop', async () => {
    state.stopping = true;
    if (state.batch && ['processing', 'stopping'].includes(state.batch.status)) {
        await api('/api/workshop/batches/' + state.batch.id + '/stop', {});
    }
});
bind('historyButton', history);
bind('closeModal', () => el('modal').close());
bind('newSession', () => {
    if (state.busy) return;
    clearTimeout(state.timer);
    state.items = [];
    state.batch = null;
    el('runState').textContent = '等待导入素材';
    el('statusFilter').value = '';
    el('notice').replaceChildren();
    applySettings({...settings(), taskLabel: ''});
    render();
    showTab('folder');
});
bind('modelsButton', async () => {
    const data = await api('/api/models', {api_key: el('apiKey').value.trim(), base_url: el('baseUrl').value.trim()});
    el('models').replaceChildren(...data.all.map(model => new Option(model, model)));
    const current = settings();
    ['imageModel', 'analysisModel'].forEach(id => {
        el(id).replaceChildren(...data.all.map(model => new Option(model, model)));
        ensureModel(id, current[id] || data.all[0]);
    });
    notice('已获取 ' + data.all.length + ' 个模型。');
});
bind('saveConfig', async () => {
    await api('/api/config', {api_key: el('apiKey').value.trim(), base_url: el('baseUrl').value.trim(),
        image_model: el('imageModel').value, vision_model: el('analysisModel').value,
        max_workers: Number(el('workers').value)});
    saveDraft();
    notice('当前会话的 API 与模型设置已更新。');
});
bind('refreshMonitor', () => state.batch ? poll() : render());
document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => showTab(button.dataset.tab)));
el('filterFolder').addEventListener('change', renderPreview);
['outputDir', 'skipHumanDir'].forEach(id => el(id).addEventListener('change', () => {updateFields(); saveDraft();}));
api('/api/config').then(async config => {
    el('apiKey').value = config.api_key || '';
    el('baseUrl').value = config.base_url || '';
    ensureModel('imageModel', config.image_model);
    ensureModel('analysisModel', config.vision_model || 'gpt-4o-mini');
    el('workers').value = config.max_workers || 3;
    try {
        const draft = JSON.parse(localStorage.getItem(draftKey) || 'null');
        if (draft?.items?.length && draft.settings) {
            applySettings({...DEFAULT_SETTINGS, ...draft.settings});
            if (draft.sourcePath) el('sourcePath').value = draft.sourcePath;
            if (draft.workers) el('workers').value = draft.workers;
            state.items = draft.items;
            if (draft.batchId) {
                state.batch = (await api('/api/workshop/batches/' + draft.batchId)).batch;
                await poll();
            } else render();
        }
    } catch (error) { notice('草稿恢复失败，可从批次历史恢复。' + error.message, true); }
}).catch(error => notice(error.message, true));
