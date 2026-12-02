#!/usr/bin/env python3
"""Proposed extension contract for independently reviewed implementation models.
No models ship with Samia V2. This only validates structure, references and review
metadata; it never judges evidence, publishes a model, or modifies source data.
"""
import json, sys
from pathlib import Path
from verify_groups import load


def validate(data, doc):
    if not isinstance(doc, dict) or doc.get('schema_version') != 1 or not isinstance(doc.get('models'), list):
        raise ValueError('Invalid model document')
    seen = set()
    for model in doc['models']:
        if not isinstance(model, dict) or not isinstance(model.get('id'), str) or not model['id'].strip() or model['id'] in seen:
            raise ValueError('Missing or duplicate model ID')
        seen.add(model['id'])
        for field in ('title', 'source_ref', 'revision', 'review_status'):
            if not isinstance(model.get(field), str) or not model[field].strip():
                raise ValueError('Missing '+field)
        if model['review_status'] not in ('draft', 'reviewed', 'approved-for-development'):
            raise ValueError('Unknown review status')
        refs = model.get('refs')
        if not isinstance(refs, dict) or any(k not in ('moves', 'works', 'tools') for k in refs):
            raise ValueError('Invalid reference types')
        if not any(refs.values()):
            raise ValueError('No explicit source reference')
        for kind, ids in refs.items():
            if not isinstance(ids, list) or any(not isinstance(i, str) or i not in data[kind] for i in ids) or len(set(ids)) != len(ids):
                raise ValueError('Invalid or duplicate '+kind+' reference')
    return len(seen)


if __name__ == '__main__':
    data = load(sys.argv[1], 'window.SAMIA_DATA=')
    doc = json.loads(Path(sys.argv[2]).read_text(encoding='utf-8'))
    print(json.dumps({'models_validated': validate(data, doc), 'publication_authorized': False}))
