from pathlib import Path
import tempfile

def speech_status() -> dict:
    try:
        import faster_whisper  # noqa: F401
        stt = 'faster-whisper available'
    except ImportError:
        stt = 'typed fallback active'
    piper = Path('piper.exe').exists() or Path('piper').exists()
    return {'stt': stt, 'tts': 'piper available' if piper else 'browser speech fallback', 'offline_ready': stt != 'typed fallback active' and piper}

def transcribe_bytes(audio: bytes, language: str | None = None) -> dict:
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return {'ok': False, 'mode': 'typed_fallback', 'error': 'faster-whisper is not installed', 'transcript': '', 'language': language, 'confidence': 0}
    with tempfile.NamedTemporaryFile(suffix='.webm', delete=False) as handle:
        handle.write(audio)
        path = handle.name
    try:
        model = WhisperModel('small', device='cuda', compute_type='int8_float16')
        segments, info = model.transcribe(path, language=language)
        transcript = ' '.join(segment.text.strip() for segment in segments).strip()
        return {'ok': True, 'mode': 'faster_whisper', 'transcript': transcript, 'language': info.language, 'confidence': getattr(info, 'language_probability', None)}
    finally:
        Path(path).unlink(missing_ok=True)
