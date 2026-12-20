from collections import OrderedDict
import os
from typing import Tuple

VOICES = {
    'hi': os.getenv('HAQ_TTS_VOICE_HI', 'hi-IN-SwaraNeural'),
    'en': os.getenv('HAQ_TTS_VOICE_EN', 'en-IN-NeerjaNeural'),
}

_CACHE_LIMIT = 64
_AUDIO_CACHE: OrderedDict[Tuple[str, str, str], bytes] = OrderedDict()


def tts_available() -> bool:
    try:
        import edge_tts  # noqa: F401
        return True
    except ImportError:
        return False


def _rate_str(rate: float) -> str:
    pct = max(-40, min(40, int(round((rate - 1.0) * 100))))
    return f'{pct:+d}%'


async def synthesize_mp3(text: str, language: str = 'en', rate: float = 0.92) -> bytes | None:
    """Synthesize natural Indian speech (hi-IN-SwaraNeural / en-IN-NeerjaNeural) using edge-tts.
    Returns None cleanly if edge-tts is unavailable or network fails so frontend falls back to browser speech.
    """
    cleaned = (text or '').strip()[:600]
    if not cleaned:
        return None
    lang = 'hi' if language == 'hi' else 'en'
    voice = VOICES[lang]
    rate_param = _rate_str(rate)
    key = (voice, rate_param, cleaned)
    if key in _AUDIO_CACHE:
        _AUDIO_CACHE.move_to_end(key)
        return _AUDIO_CACHE[key]
    try:
        import edge_tts
    except ImportError:
        return None
    try:
        communicate = edge_tts.Communicate(cleaned, voice=voice, rate=rate_param)
        chunks = bytearray()
        async for chunk in communicate.stream():
            if chunk.get('type') == 'audio':
                chunks.extend(chunk['data'])
        if not chunks:
            return None
        audio = bytes(chunks)
        _AUDIO_CACHE[key] = audio
        _AUDIO_CACHE.move_to_end(key)
        while len(_AUDIO_CACHE) > _CACHE_LIMIT:
            _AUDIO_CACHE.popitem(last=False)
        return audio
    except Exception:
        return None
