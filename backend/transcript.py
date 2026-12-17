import re
from youtube_transcript_api import YouTubeTranscriptApi


def extract(text: str) -> tuple[str, str]:
    match = re.search(
        r"(?:youtu\.be/|youtube\.com/(?:watch\?v=|shorts/|embed/))([\w-]{11})", text
    )
    if match:
        try:
            from requests import Session

            class Timed(Session):
                def request(self, *args, **kwargs):
                    kwargs["timeout"] = 4
                    return super().request(*args, **kwargs)

            transcript = YouTubeTranscriptApi(http_client=Timed()).fetch(
                match[1], languages=["en", "hi"]
            )
            if transcript:
                return "YouTube captions", " ".join(s.text for s in transcript)[:9000]
        except Exception:
            pass  # Disabled/private captions and network blocks are expected.
    return "User notes", re.sub(r"https?://\S+", "", text).strip()
