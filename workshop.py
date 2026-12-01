"""Persistent Flask adapter for the DYUBatch image workshop."""

import base64
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from hashlib import sha256
import io
import json
import math
from pathlib import Path
import re
import shutil
import sqlite3
import threading
import time
import uuid
import zipfile
import tempfile

from flask import Blueprint, current_app, jsonify, redirect, request, send_file
from openai import OpenAI
from PIL import Image, ImageOps
import requests
from werkzeug.exceptions import HTTPException

workshop = Blueprint('workshop', __name__)
lock = threading.RLock()
active = set()
EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
STATUSES = ('pending', 'processing', 'completed', 'failed', 'skipped')


def root():
    directory = Path(current_app.config.get('WORKSHOP_FOLDER', './workshop_data')).resolve()
    directory.mkdir(parents=True, exist_ok=True)
    return directory


def database(directory):
    connection = sqlite3.connect(directory / 'workshop.sqlite3', timeout=30)
    connection.execute('CREATE TABLE IF NOT EXISTS batches (id TEXT PRIMARY KEY, body TEXT NOT NULL)')
    connection.execute('CREATE TABLE IF NOT EXISTS recognition (id TEXT PRIMARY KEY, body TEXT NOT NULL)')
    return connection


def save(directory, batch):
    batch['updatedAt'] = int(time.time() * 1000)
    with closing(database(directory)) as connection, connection:
        connection.execute('INSERT OR REPLACE INTO batches VALUES (?, ?)',
                           (batch['id'], json.dumps(batch, ensure_ascii=False)))


def load(directory, batch_id):
    with closing(database(directory)) as connection:
        record = connection.execute('SELECT body FROM batches WHERE id=?', (batch_id,)).fetchone()
    if record is None:
        raise ValueError('找不到该批次。')
    batch = json.loads(record[0])
    # Recover persisted work after a server restart without re-submitting paid requests.
    if batch_id not in active and batch['status'] in ('processing', 'stopping'):
        batch['status'] = 'stopped'
        for item in batch['items']:
            if item['status'] == 'processing':
                item.update(status='failed', error='服务中断，生成结果未确认。请检查上游记录后决定是否重试。')
        save(directory, batch)
    return batch


def settings_valid(settings):
    if not isinstance(settings, dict):
        raise ValueError('出图设置无效。')
    if not isinstance(settings.get('imageModel'), str) or not settings['imageModel'].strip():
        raise ValueError('请选择重绘模型。')
    choices = {
        'preset': ('standard', 'packaging', 'retouch', 'scene', 'custom'),
        'backgroundStyle': ('stone', 'white', 'gray', 'warm', 'dark', 'solid', 'gradient', 'natural'),
        'format': ('webp', 'png', 'jpg'), 'resolution': ('1K', '2K', '4K'),
        'aspectRatio': ('source', '1:1', '3:4', '4:3', '16:9', '9:16', '2:3', '3:2', '5:4', '4:5', '21:9'),
        'decorationLevel': ('light', 'medium', 'rich'), 'scene': ('desk', 'home', 'outdoor'),
        'surface': ('wood', 'stone'),
    }
    for key, options in choices.items():
        if settings.get(key) not in options:
            raise ValueError(f'出图设置无效：{key}')
    for key, maximum in (('brandText', 300), ('customRequirements', 2000), ('taskLabel', 120)):
        if not isinstance(settings.get(key), str) or len(settings[key]) > maximum:
            raise ValueError(f'文字设置无效：{key}')
    if settings['preset'] == 'custom' and not settings['customRequirements'].strip():
        raise ValueError('请填写自定义要求。')
    if not re.fullmatch(r'#[a-fA-F0-9]{6}', settings.get('backgroundColor', '')):
        raise ValueError('背景颜色无效。')
    if type(settings.get('quality')) is not int or not 1 <= settings['quality'] <= 100:
        raise ValueError('输出质量须为 1 至 100。')


def inspect_file(directory, file, relative):
    if file.suffix.lower() not in EXTENSIONS or not 0 < file.stat().st_size <= 100 * 1024 * 1024:
        raise ValueError('仅支持 100 MB 以内的 JPG、PNG、WebP。')
    data = file.read_bytes()
    with Image.open(io.BytesIO(data)) as image:
        image.load()
        width, height = ImageOps.exif_transpose(image).size
    fingerprint = sha256(data).hexdigest()
    snapshot = directory / 'sources' / (fingerprint + file.suffix.lower())
    snapshot.parent.mkdir(exist_ok=True)
    if not snapshot.exists():
        temporary = snapshot.with_suffix('.' + uuid.uuid4().hex + '.tmp')
        temporary.write_bytes(data)
        temporary.replace(snapshot)
    return dict(id=uuid.uuid4().hex, sourcePath=snapshot.name, fileName=file.name,
                relativePath=relative.replace('\\', '/'), width=width, height=height,
                fingerprint=fingerprint, status='pending')


def public(batch):
    # Credentials are request scoped and never persisted in batch history.
    return {**batch, 'stats': {status: sum(i['status'] == status for i in batch['items']) for status in STATUSES}}


def output_directory(directory, batch):
    return Path(batch['outputDirectory']) if batch.get('outputDirectory') else directory / 'outputs' / batch['id']


def relative_directory(item, preserve=True):
    if not preserve:
        return Path()
    relative = Path(item['relativePath'].replace('\\', '/'))
    if relative.is_absolute() or relative.anchor or '..' in relative.parts:
        raise ValueError('图片的相对路径无效。')
    return relative.parent


@workshop.errorhandler(ValueError)
def invalid(error):
    return jsonify(message=str(error)), 400


@workshop.errorhandler(Exception)
def failed(error):
    if isinstance(error, HTTPException):
        return jsonify(message=error.description), error.code
    current_app.logger.exception('Image workshop request failed')
    return jsonify(message=str(error)[:500]), 500


@workshop.route('/workshop')
def page():
    return redirect('/')


@workshop.route('/api/workshop/import', methods=['POST'])
def import_sources():
    directory = root()
    files, warnings = [], []
    if request.is_json:
        payload = request.get_json()
        folder = payload.get('path', '')
        if not isinstance(folder, str) or not folder.strip():
            raise ValueError('请输入素材目录。')
        source = Path(folder.strip().strip('"')).resolve()
        if not source.is_dir():
            raise ValueError('找不到该目录。')
        candidates = [p for p in sorted(source.rglob('*')) if p.is_file() and not p.is_symlink()
                      and not p.is_relative_to(directory) and p.suffix.lower() in EXTENSIONS]
        if len(candidates) > 10000:
            raise ValueError('单个批次最多 10000 张图片。')
        for file in candidates:
            try:
                files.append(inspect_file(directory, file, str(file.relative_to(source))))
            except (ValueError, OSError, Image.DecompressionBombError) as exc:
                warnings.append(f'{file.name}：{exc}')
    else:
        uploads = request.files.getlist('files')
        names = request.form.getlist('paths')
        if not uploads or len(uploads) > 10000:
            raise ValueError('请选择 1 至 10000 张图片。')
        staging = directory / 'staging'
        staging.mkdir(exist_ok=True)
        for index, upload in enumerate(uploads):
            relative = (names[index] if index < len(names) else upload.filename).replace('\\', '/')
            name = relative.split('/')[-1]
            temporary = staging / (uuid.uuid4().hex + Path(name).suffix.lower())
            try:
                upload.save(temporary)
                item = inspect_file(directory, temporary, relative)
                item['fileName'] = name
                files.append(item)
            except (ValueError, OSError, Image.DecompressionBombError) as exc:
                warnings.append(f'{name}：{exc}')
            finally:
                temporary.unlink(missing_ok=True)
    return jsonify(files=files, warnings=warnings)


@workshop.route('/api/workshop/sources/<name>')
def source_preview(name):
    if not re.fullmatch(r'[a-f0-9]{64}\.(jpg|jpeg|png|webp)', name):
        raise ValueError('素材编号无效。')
    return send_file(root() / 'sources' / name)


@workshop.route('/api/workshop/recognize', methods=['POST'])
def recognize():
    data = request.get_json()
    name = data.get('sourcePath', '')
    if not re.fullmatch(r'[a-f0-9]{64}\.(jpg|jpeg|png|webp)', name):
        raise ValueError('素材编号无效。')
    key = sha256(json.dumps([name[:64], data.get('base_url'), data.get('model')]).encode()).hexdigest()
    directory = root()
    with closing(database(directory)) as connection:
        record = connection.execute('SELECT body FROM recognition WHERE id=?', (key,)).fetchone()
    if record:
        return jsonify(result=json.loads(record[0]))
    with Image.open(directory / 'sources' / name) as image:
        image = ImageOps.exif_transpose(image).convert('RGB')
        image.thumbnail((1024, 1024))
        buffer = io.BytesIO()
        image.save(buffer, 'JPEG', quality=85)
    with OpenAI(api_key=data.get('api_key'), base_url=data.get('base_url'), timeout=90) as client:
        reply = client.chat.completions.create(model=data.get('model') or 'gpt-4o-mini', temperature=0,
            messages=[{'role': 'system', 'content': data['systemPrompt']}, {'role': 'user', 'content': [
                {'type': 'text', 'text': data['userPrompt']},
                {'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,' + base64.b64encode(buffer.getvalue()).decode()}},
            ]}])
    value = reply.choices[0].message.content.strip()
    value = re.sub(r'^```(?:json)?\s*|\s*```$', '', value)
    try:
        parsed = json.loads(value)
    except (TypeError, json.JSONDecodeError):
        raise ValueError('视觉模型未返回有效 JSON，请重试。')
    if (not isinstance(parsed, dict) or not isinstance(parsed.get('product'), str)
            or type(parsed.get('hasHuman')) is not bool or not isinstance(parsed.get('decorations'), list)):
        raise ValueError('视觉模型返回内容不完整，请重试。')
    with closing(database(directory)) as connection, connection:
        connection.execute('INSERT OR REPLACE INTO recognition VALUES (?, ?)', (key, json.dumps(parsed)))
    return jsonify(result=parsed)


@workshop.route('/api/workshop/batches', methods=['GET', 'POST'])
def batches():
    directory = root()
    if request.method == 'GET':
        with lock, closing(database(directory)) as connection:
            ids = [row[0] for row in connection.execute('SELECT id FROM batches')]
            records = [public(load(directory, batch_id)) for batch_id in ids]
        return jsonify(batches=sorted(records, key=lambda b: b['updatedAt'], reverse=True))
    data = request.get_json()
    settings_valid(data.get('settings'))
    items = data.get('items')
    if not isinstance(items, list) or not 1 <= len(items) <= 10000:
        raise ValueError('请先导入素材。')
    clean_items = []
    used_names = set()
    used_ids = set()
    for item in items:
        name = item.get('sourcePath', '')
        if not re.fullmatch(r'[a-f0-9]{64}\.(jpg|jpeg|png|webp)', name) or not (directory / 'sources' / name).is_file():
            raise ValueError('素材快照不存在，请重新导入。')
        prompt = item.get('imagePrompt', '')
        if not isinstance(prompt, str) or not 1 <= len(prompt) <= 30000:
            raise ValueError('图片提示词无效。')
        if not re.fullmatch(r'[a-f0-9]{32}', item.get('id', '')):
            raise ValueError('图片编号无效。')
        if item['id'] in used_ids:
            raise ValueError('图片编号重复，请重新导入。')
        used_ids.add(item['id'])
        file_name = Path(item['fileName']).name
        stem = Path(file_name).stem
        if not data['settings'].get('keepOriginalName'):
            stem = re.sub(r'[^a-z0-9]+', '-', stem.lower()).strip('-') or 'product'
        stem = re.sub(r'[<>:"/\\|?*\x00-\x1f]', '-', stem).strip(' .')[:120] or 'product'
        if re.fullmatch(r'(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])', stem, re.I):
            stem = '_' + stem
        candidate = stem
        suffix = 1
        while candidate.casefold() in used_names:
            suffix += 1
            candidate = f'{stem}-{suffix}'
        used_names.add(candidate.casefold())
        with Image.open(directory / 'sources' / name) as source:
            width, height = ImageOps.exif_transpose(source).size
        folder = relative_directory(item, data['settings'].get('preserveDirectories', True))
        output = str(folder / (candidate + '.' + data['settings']['format']))
        clean_items.append({**item, 'fileName': file_name, 'width': width, 'height': height,
                            'status': 'pending', 'error': '', 'output': output})
    batch = dict(id=uuid.uuid4().hex, settings=data['settings'], items=clean_items,
                 signature=data.get('signature', ''), status='ready', createdAt=int(time.time() * 1000))
    output_root = data['settings'].get('outputDir', current_app.config.get('OUTPUT_FOLDER', './output_main_webp'))
    if not isinstance(output_root, str) or not output_root.strip():
        raise ValueError('请输入输出目录。')
    batch['outputDirectory'] = str(Path(output_root).expanduser().resolve() / ('batch-' + batch['id'][:12]))
    if len(json.dumps(batch, ensure_ascii=False).encode('utf-8')) > 32 * 1024 * 1024:
        raise ValueError('批次记录超过 32 MB，请分批处理。')
    with lock:
        save(directory, batch)
    return jsonify(batch=public(batch))


@workshop.route('/api/workshop/batches/<batch_id>/prepare', methods=['POST'])
def prepare_batch(batch_id):
    incoming = request.get_json().get('items', [])
    with lock:
        directory = root()
        batch = load(directory, batch_id)
        if batch_id in active:
            raise ValueError('请等待当前处理结束。')
        edits = {item['id']: item for item in incoming}
        for item in batch['items']:
            if item['status'] != 'pending' or item['id'] not in edits:
                continue
            change = edits[item['id']]
            prompt = change.get('imagePrompt')
            if not isinstance(prompt, str) or not 1 <= len(prompt) <= 30000:
                raise ValueError('图片提示词无效。')
            for field in ('imagePrompt', 'visionRecognition', 'recognitionSource', 'recognitionStatus',
                          'product', 'decorations', 'themes', 'decorationOverride'):
                if field in change:
                    item[field] = change[field]
        save(directory, batch)
        return jsonify(batch=public(batch))


@workshop.route('/api/workshop/batches/<batch_id>', methods=['GET'])
def batch_detail(batch_id):
    with lock:
        return jsonify(batch=public(load(root(), batch_id)))


@workshop.route('/api/workshop/batches/<batch_id>/run', methods=['POST'])
def run_batch(batch_id):
    directory = root()
    data = request.get_json()
    workers = data.get('max_workers', 3)
    if type(workers) is not int or not 1 <= workers <= 10:
        raise ValueError('并发数须为 1 至 10。')
    with lock:
        batch = load(directory, batch_id)
        if batch_id in active:
            raise ValueError('该批次仍在处理。')
        ids = data.get('ids')
        retry = data.get('retry', False)
        targets = [i for i in batch['items'] if (ids is None or i['id'] in ids)
                   and i['status'] == ('failed' if retry else 'pending')]
        if data.get('sample'):
            targets = targets[:1]
        if not targets:
            raise ValueError('没有待处理图片。')
        client = OpenAI(api_key=data.get('api_key'), base_url=data.get('base_url'), timeout=180,
                        max_retries=0)
        batch['status'] = 'processing'
        for item in targets:
            item.update(status='pending', error='')
        active.add(batch_id)
        save(directory, batch)
    threading.Thread(target=execute, args=(directory, batch, targets, workers, client), daemon=True).start()
    return jsonify(batch=public(batch))


@workshop.route('/api/workshop/batches/<batch_id>/stop', methods=['POST'])
def stop_batch(batch_id):
    with lock:
        batch = load(root(), batch_id)
        if batch_id in active:
            batch['status'] = 'stopping'
            save(root(), batch)
        return jsonify(batch=public(batch))


def canvas(settings, item):
    if settings['aspectRatio'] == 'source':
        ratio = item['width'] / item['height']
    else:
        a, b = map(int, settings['aspectRatio'].split(':'))
        ratio = a / b
    if not 1 / 3 <= ratio <= 3:
        raise ValueError('原图比例超出 1:3 至 3:1，请选择固定比例。')
    edge = {'1K': 1024, '2K': 2048, '4K': 3840}[settings['resolution']]
    width, height = (edge, edge / ratio) if ratio >= 1 else (edge * ratio, edge)
    if width * height > 8294400:
        scale = math.sqrt(8294400 / (width * height))
        width, height = width * scale, height * scale
    return tuple(max(16, int(value / 16) * 16) for value in (width, height))


def execute(directory, batch, targets, workers, client):
    batch_id = batch['id']

    def process(item):
        with lock:
            current = load(directory, batch_id)
            if current['status'] == 'stopping':
                return
            item['status'] = 'processing'
            replace_item(current, item)
            save(directory, current)
        try:
            settings = batch['settings']
            if settings.get('skipHuman') and item.get('visionRecognition', {}).get('hasHuman'):
                skip_root = settings.get('skipHumanDir')
                if skip_root:
                    destination = Path(skip_root).expanduser().resolve() / batch_id / relative_directory(item) / item['fileName']
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(directory / 'sources' / item['sourcePath'], destination)
                item.update(status='skipped', error='检测到真人模特，已跳过。')
            else:
                width, height = canvas(settings, item)
                with open(directory / 'sources' / item['sourcePath'], 'rb') as image:
                    reply = client.images.edit(model=settings['imageModel'], image=image,
                        prompt=item['imagePrompt'], size=f'{width}x{height}', quality='high')
                response = reply.data[0]
                if getattr(response, 'b64_json', None):
                    data = base64.b64decode(response.b64_json)
                elif getattr(response, 'url', None):
                    downloaded = requests.get(response.url, timeout=90)
                    downloaded.raise_for_status()
                    data = downloaded.content
                else:
                    raise ValueError('上游未返回可用图片。')
                output = output_directory(directory, batch) / item['output']
                output.parent.mkdir(parents=True, exist_ok=True)
                with Image.open(io.BytesIO(data)) as original:
                    image = ImageOps.exif_transpose(original).convert('RGBA')
                    # Pad to the chosen canvas instead of stretching the product.
                    image = ImageOps.pad(image, (width, height), color=(255, 255, 255, 255))
                    fmt = settings['format']
                    if fmt == 'jpg':
                        background = Image.new('RGB', image.size, 'white')
                        background.paste(image, mask=image.getchannel('A'))
                        image = background
                    temporary = output.with_suffix('.tmp')
                    image.save(temporary, format={'jpg': 'JPEG', 'png': 'PNG', 'webp': 'WEBP'}[fmt],
                               quality=settings['quality'])
                    temporary.replace(output)
                item.update(status='completed', error='')
        except Exception as exc:
            item.update(status='failed', error=f'生成或保存失败：{str(exc)[:500]}')
        finally:
            with lock:
                current = load(directory, batch_id)
                replace_item(current, item)
                save(directory, current)

    try:
        with client, ThreadPoolExecutor(max_workers=workers) as pool:
            list(pool.map(process, targets))
    finally:
        with lock:
            current = load(directory, batch_id)
            current['status'] = 'stopped' if current['status'] == 'stopping' else 'completed'
            save(directory, current)
            active.discard(batch_id)


def replace_item(batch, item):
    batch['items'] = [item if old['id'] == item['id'] else old for old in batch['items']]


@workshop.route('/api/workshop/batches/<batch_id>/outputs/<item_id>')
def output_preview(batch_id, item_id):
    with lock:
        batch = load(root(), batch_id)
        item = next((i for i in batch['items'] if i['id'] == item_id and i['status'] == 'completed'), None)
        if item is None:
            raise ValueError('成品尚未就绪。')
        output = output_directory(root(), batch) / item['output']
    return send_file(output, as_attachment=request.args.get('download') == '1', download_name=Path(item['output']).name)


@workshop.route('/api/workshop/batches/<batch_id>/download')
def download_batch(batch_id):
    with lock:
        directory = root()
        batch = load(directory, batch_id)
        output_root = output_directory(directory, batch)
        files = [output_root / item['output']
                 for item in batch['items'] if item['status'] == 'completed']
    archive = tempfile.SpooledTemporaryFile(max_size=8 * 1024 * 1024)
    with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_STORED) as zipped:
        for file in files:
            if file.is_file():
                zipped.write(file, str(file.relative_to(output_root)))
    archive.seek(0)
    response = send_file(archive, mimetype='application/zip', as_attachment=True,
                         download_name=f'workshop-{batch_id[:8]}.zip')
    response.call_on_close(archive.close)
    return response
