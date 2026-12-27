"""Compile the in-game text catalogue, without translation APIs or runtime fetching."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOKEN = re.compile(r'\{([a-z]+\d*)\}')
POINT = re.compile(r'(?<![a-zA-Z0-9])[A-HJ-T](?:1[0-9]|[1-9])(?![0-9])')
KINDS = {'n','num','p','s','file','who','side','move','level','day','month','version','coord','date','sgf','rank'}


def catalogue(folder=ROOT/'assets/i18n'):
    rows = {}
    for file in sorted(folder.glob('*.json')):
        entries = json.loads(file.read_text(encoding='utf-8'))
        if not isinstance(entries, list):
            raise ValueError(f'Expected an array of translations in {file.name}')
        for index, row in enumerate(entries, 1):
            location = f'{file.name} row {index}'
            if not isinstance(row, list) or len(row) != 5 or not all(isinstance(t, str) and t.strip() for t in row):
                raise ValueError(f'Expected five non-empty strings in {location}')
            source, *translations = row
            if source in rows and rows[source] != translations:
                raise ValueError(f'Conflicting translation for {source!r} in {location}')
            tokens = TOKEN.findall(source)
            if any(re.search(r'[{}]', TOKEN.sub('', text)) for text in row):
                raise ValueError(f'Malformed placeholder in {location}')
            if len(tokens) != len(set(tokens)) or any(t.rstrip('0123456789') not in KINDS for t in tokens):
                raise ValueError(f'Unknown or repeated placeholders in {location}')
            points = sorted(POINT.findall(source))
            for text in translations:
                if sorted(TOKEN.findall(text)) != sorted(tokens):
                    raise ValueError(f'Placeholder mismatch in {location} for {text!r}')
                if sorted(POINT.findall(text)) != points:
                    raise ValueError(f'Board coordinate mismatch in {location} for {text!r}')
            rows[source] = translations
    return rows


def language_bundle(dst, online):
    """Return tags to load before the game's classic entry script."""
    data = json.dumps(catalogue(), ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    source = (ROOT/'web/i18n.js').read_text(encoding='utf-8')
    if source.count('/*locale-table*/{}') != 1:
        raise ValueError('Missing catalogue slot')
    code = source.replace('/*locale-table*/{}', data)
    style = (ROOT/'web/i18n.css').read_text(encoding='utf-8')
    if not online:
        return '<style>\n'+style+'\n</style>\n<script>\n'+code+'\n</script>\n'

    def save(text, extension):
        content = text.encode('utf-8')
        stamp = hashlib.sha256(content).hexdigest()[:12]
        rel = Path('assets/i18n') / f'locales.{stamp}.{extension}'
        path = Path(dst).parent / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        return rel.as_posix()

    return '<link rel="stylesheet" href="'+save(style, 'css')+'">\n<script src="'+save(code,'js')+'"></script>\n'
