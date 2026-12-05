"""Load the editable catalogue and validate its references before serving the game."""
from collections import Counter
import json
from pathlib import Path
import re
from typing import Literal
import unicodedata

from pydantic import BaseModel, ConfigDict, Field

LEVELS = ('A1', 'A2', 'B1')
LOCKED_LEVELS = ('B2', 'C1', 'C2')


class Translation(BaseModel):
    ru: str = Field(min_length=1)
    en: str = Field(min_length=1)
    ky: str = Field(min_length=1)


class Word(BaseModel):
    model_config = ConfigDict(extra='forbid')
    id: str
    ky: str
    translations: Translation
    category: str
    level: Literal['A0', 'A1', 'A2', 'B1']
    example: str
    context: Translation
    grammar: str | None
    audio: str | None
    location: str
    review_status: Literal['draft', 'reviewed']
    pos: str | None = None
    source: str | None = None


def normal(text):
    return re.sub(r'\s+', ' ', re.sub(r'[.!?,;:…«»"“”]', '', unicodedata.normalize('NFC', text.casefold()))).strip()


def tile_counts(words):
    return Counter(normal(text) for text in words if normal(text))


def require(condition, label):
    if not condition:
        raise ValueError(label)


def validate_catalogue(catalogue):
    ids = {}
    for name, rows in catalogue.items():
        ids[name] = {row['id']: row for row in rows}
        require(len(ids[name]) == len(rows), f'Duplicate IDs in {name}')
    inventory, lessons, locations, dialogues, quests = (ids[key] for key in
        ('vocabulary', 'lessons', 'locations', 'dialogues', 'quests'))
    terms = [normal(word['ky']) for word in inventory.values()]
    require(len(set(terms)) == len(terms), 'Duplicate vocabulary terms')
    for word in inventory.values():
        require(word['location'] in locations and word['example'].strip(), f'Broken word: {word["id"]}')
    for lesson in lessons.values():
        label = f'Broken lesson: {lesson["id"]}'
        words = lesson['word_ids']
        require(bool(words and lesson['sentence']) and len(set(words)) == len(words)
                and set(words) <= inventory.keys() and lesson['location'] in locations, label)
        require(lesson['level'] in LEVELS, label)
        for key in ('title', 'note', 'sentence_translation'):
            Translation.model_validate(lesson[key])
        pool = tile_counts(lesson['sentence'] + lesson.get('distractors', []))
        require(all(tile_counts(answer.split()) <= pool for answer in lesson.get('sentence_variants', [])), label)
        for key in ('reading', 'grammar_exercise'):
            if exercise := lesson.get(key):
                require(0 <= exercise['answer'] < len(exercise['choices']), label)
                require(key != 'reading' or bool(exercise.get('text', '').strip()), label)
                Translation.model_validate(exercise['question'])
                Translation.model_validate(exercise['explanation'])
    for location in locations.values():
        label = f'Broken location: {location["id"]}'
        require(set(location['word_ids']) <= inventory.keys(), label)
        require(location['dialogue'] in location.get('dialogues', [location['dialogue']]), label)
        require(all(key in dialogues and dialogues[key]['location'] == location['id']
                    for key in location.get('dialogues', [location['dialogue']])), label)
        for key in ('title', 'full_name'):
            if key in location:
                Translation.model_validate(location[key])
    for dialogue in dialogues.values():
        label = f'Broken dialogue: {dialogue["id"]}'
        require(dialogue['location'] in locations, label)
        if 'title' in dialogue:
            Translation.model_validate(dialogue['title'])
        nodes = {node['id']: node for node in dialogue['nodes']}
        require(len(nodes) == len(dialogue['nodes']) and '0' in nodes, label)
        visited = set()
        key = '0'
        while key is not None:
            require(key in nodes and key not in visited, label)
            visited.add(key)
            node = nodes[key]
            Translation.model_validate(node['translation'])
            Translation.model_validate(node['explanation'])
            if node.get('input_mode') == 'word_bank':
                Translation.model_validate(node['answer_translation'])
                expected = normal(node['expected_answer'])
                answers = node['accepted_answers']
                pool = tile_counts(node['word_bank'] + node['distractors'])
                require(bool(expected and expected in {normal(answer) for answer in answers}), label)
                require(all(tile_counts(answer.split()) <= pool for answer in answers), label)
                require(2 <= len(node['distractors']) <= 5, label)
                key = node['next']
            else:
                choices = [option for option in node['options'] if option['correct']]
                require(len(choices) == 1, label)
                key = choices[0]['next']
        require(visited == nodes.keys(), label)
    collection_for = {'visit': locations, 'word': inventory, 'lesson': lessons, 'dialogue': dialogues}
    for quest in quests.values():
        require(all(step['target'] in collection_for.get(step['event'], {}) for step in quest['steps']),
                f'Broken quest: {quest["id"]}')


def load_catalogue():
    root = Path(__file__).parent / 'content'
    catalogue = {name: json.loads((root / f'{name}.json').read_text(encoding='utf-8')) for name in
                 ('vocabulary', 'lessons', 'locations', 'dialogues', 'quests')}
    catalogue['vocabulary'] = [Word.model_validate(word).model_dump() for word in catalogue['vocabulary']]
    for item in catalogue['vocabulary'] + catalogue['lessons']:
        if item['level'] == 'A0':
            item['level'] = 'A1'
    validate_catalogue(catalogue)
    return catalogue
