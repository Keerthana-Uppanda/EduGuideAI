"""Optional LIVE Gemini connectivity test (not part of the automated test suite).

    python test_gemini.py                 # one tiny generation request
    python test_gemini.py --list-models   # show model IDs your key can use (to set GEMINI_MODEL)
    python test_gemini.py --embedding     # also test the embedding model

Reads GEMINI_API_KEY from backend/.env. Never prints the key; errors are sanitised.
"""

import os
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")
key = os.getenv("GEMINI_API_KEY", "").strip()
model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash").strip()
emb = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-2").strip()


def sanitise(exc: Exception) -> str:
    text = f"{type(exc).__name__}: {exc}"
    return text.replace(key, "***") if key else text


def main() -> int:
    if not key:
        print("FAIL: GEMINI_API_KEY is not set. Add it to backend/.env (see .env.example).")
        return 1
    from google import genai

    client = genai.Client(api_key=key)
    print(f"Key found (length {len(key)}, not shown). Model: {model}")
    if "--list-models" in sys.argv:
        try:
            for m in client.models.list():
                print(" -", m.name)
        except Exception as exc:
            print("FAIL listing models:", sanitise(exc))
            return 1
        return 0
    try:
        r = client.models.generate_content(model=model, contents="Reply with the single word OK.")
        print("PASS generation:", (r.text or "").strip()[:60])
    except Exception as exc:
        print("FAIL generation:", sanitise(exc))
        print("Tip: run `python test_gemini.py --list-models` and set GEMINI_MODEL in backend/.env.")
        return 1
    if "--embedding" in sys.argv:
        try:
            e = client.models.embed_content(model=emb, contents=["hello"])
            print(f"PASS embedding ({emb}): {len(e.embeddings[0].values)} dimensions")
        except Exception as exc:
            print("FAIL embedding:", sanitise(exc), "- retrieval will fall back to keyword search.")
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
