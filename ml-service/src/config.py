"""
Configuration module — loads environment variables from .env
"""

import os
from pathlib import Path

from dotenv import load_dotenv

# ── Resolve paths ─────────────────────────────────────────────────────────────
BASE_DIR: Path = Path(__file__).resolve().parent.parent  # → ml-service/
load_dotenv(BASE_DIR / ".env")

# ── Environment variables ────────────────────────────────────────────────────
PORT: int = int(os.getenv("PORT", "8000"))
HOST: str = os.getenv("HOST", "0.0.0.0")

# ── Derived paths ────────────────────────────────────────────────────────────
MODELS_DIR: Path = BASE_DIR / "models"
DATA_DIR: Path = BASE_DIR / "data"
