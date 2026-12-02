import json
import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Dict, List

import contractions
import emoji
import joblib
import nltk
import numpy as np
import tensorflow as tf
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from nltk.stem import WordNetLemmatizer
from pydantic import BaseModel, Field

# Ensure WordNet resources are available for lemmatization
nltk.download("wordnet", quiet=True)
nltk.download("omw-1.4", quiet=True)

# Resolve paths relative to app/backend/main.py -> app/pickles/
BASE_APP_DIR = Path(__file__).resolve().parent.parent
PICKLES_DIR = Path(os.getenv("ARTIFACTS_DIR", str(BASE_APP_DIR / "pickles")))

MODEL_PATH = PICKLES_DIR / "mlp_emotion_model.keras"
TFIDF_PATH = PICKLES_DIR / "tfidf_vectorizer.pkl"
MLB_PATH = PICKLES_DIR / "emotion_mlb.pkl"
THRESHOLD_PATH = PICKLES_DIR / "mlp_threshold.pkl"
EMOTION_MAP_PATH = PICKLES_DIR / "emotion_map.json"

# Global container for loaded model artifacts
artifacts = {}
lemmatizer = WordNetLemmatizer()
IMPORTANT_SINGLE_CHARS = {"i", "?", "!"}


def clean_and_preprocess(text: str) -> str:
    """Matches the exact cleaning and lemmatization pipeline from training."""
    text = str(text)
    text = emoji.demojize(text, delimiters=(" ", " "))
    text = contractions.fix(text)
    text = text.lower()
    text = re.sub(r"\[name\]|\[religion\]", "", text)
    text = re.sub(r"http\S+|www\S+", "", text)
    text = re.sub(r"[^a-z0-9_\s\?\!]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()

    words = [w.strip() for w in text.split()]
    words = [
        lemmatizer.lemmatize(w)
        for w in words
        if len(w) >= 2 or w in IMPORTANT_SINGLE_CHARS
    ]
    return " ".join(words)


def select_top_emotions(
    classes: List[str], probs: np.ndarray, threshold: float, max_labels: int = 2
) -> tuple[List[str], List[Dict[str, object]]]:
    """Select 1 to 2 top emotions with percentage scores."""
    ranked = sorted(
        zip(classes, probs), key=lambda item: float(item[1]), reverse=True
    )

    # Keep emotions meeting threshold, capped at max_labels (2)
    selected = [
        (cls, float(p)) for cls, p in ranked if float(p) >= threshold
    ][:max_labels]

    # Fallback to the single highest-scoring emotion if none meet threshold
    if not selected:
        top_cls, top_p = ranked[0]
        selected = [(top_cls, float(top_p))]

    formatted_labels = [f"{cls} ({round(p * 100, 1)}%)" for cls, p in selected]
    structured_items = [
        {"emotion": cls, "percentage": round(p * 100, 1)} for cls, p in selected
    ]
    return formatted_labels, structured_items


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load model and preprocessing artifacts once at startup."""
    try:
        # compile=False avoids needing the custom weighted_bce function at inference
        artifacts["model"] = tf.keras.models.load_model(MODEL_PATH, compile=False)
        artifacts["threshold"] = float(joblib.load(THRESHOLD_PATH))
        artifacts["vectorizer"] = joblib.load(TFIDF_PATH)
        artifacts["mlb"] = joblib.load(MLB_PATH)

        if EMOTION_MAP_PATH.exists():
            with open(EMOTION_MAP_PATH, "r", encoding="utf-8") as f:
                artifacts["emotion_map"] = json.load(f)
        else:
            artifacts["emotion_map"] = {}
    except Exception as exc:
        raise RuntimeError(
            f"Failed to load emotion model artifacts from '{PICKLES_DIR}': {exc}"
        ) from exc

    yield
    artifacts.clear()


app = FastAPI(
    title="Social Media Emotion & Demand Classifier API",
    description="Multi-label 6-emotion classifier returning 1-2 top emotions with percentages",
    version="2.1.0",
    lifespan=lifespan,
)


# --- Pydantic Schemas ---
class PredictRequest(BaseModel):
    texts: List[str] = Field(
        ...,
        min_length=1,
        examples=[
            [
                "I'm so excited!! 😍 Can't wait to buy this!",
                "Why is checkout broken again? So frustrating.",
            ]
        ],
    )


class EmotionDetail(BaseModel):
    emotion: str
    percentage: float


class EmotionResult(BaseModel):
    text: str
    cleaned_text: str
    final_emotions: List[str]
    top_emotions: List[EmotionDetail]
    percentages: Dict[str, float]


class PredictResponse(BaseModel):
    threshold_percent: float
    classes: List[str]
    results: List[EmotionResult]


# --- Routes ---
@app.get("/", response_class=HTMLResponse)
async def root():
    """Interactive landing page at '/' for testing comment emotion predictions."""
    classes = list(artifacts["mlb"].classes_)
    threshold_pct = round(artifacts["threshold"] * 100, 1)
    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Emotion Classifier API</title>
        <style>
            body {{ font-family: system-ui, -apple-system, sans-serif; max-width: 740px; margin: 40px auto; padding: 0 20px; color: #1f2937; background: #f9fafb; }}
            .card {{ background: #fff; padding: 24px; border-radius: 12px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }}
            h1 {{ margin-top: 0; font-size: 1.5rem; }}
            .meta {{ font-size: 0.9rem; color: #4b5563; margin-bottom: 16px; }}
            textarea {{ width: 100%; height: 110px; padding: 12px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 0.95rem; box-sizing: border-box; }}
            button {{ margin-top: 12px; background: #2563eb; color: #fff; border: none; padding: 10px 18px; border-radius: 8px; font-size: 0.95rem; cursor: pointer; }}
            button:hover {{ background: #1d4ed8; }}
            pre {{ background: #111827; color: #f3f4f6; padding: 14px; border-radius: 8px; overflow-x: auto; font-size: 0.85rem; margin-top: 16px; }}
            a {{ color: #2563eb; text-decoration: none; }}
        </style>
    </head>
    <body>
        <div class="card">
            <h1>Social Media Emotion Classifier</h1>
            <p class="meta">
                <strong>Classes:</strong> {", ".join(classes)} &nbsp;|&nbsp;
                <strong>Threshold:</strong> {threshold_pct}% &nbsp;|&nbsp;
                <strong>Output:</strong> Top 1–2 Emotions &nbsp;|&nbsp;
                <a href="/docs">Swagger API Docs &rarr;</a>
            </p>
            <textarea id="comments" placeholder="Enter one or more comments (one per line)...">I'm so excited!! 😍 Can't wait to buy this!
Why is checkout broken again? This is frustrating.</textarea>
            <br />
            <button onclick="analyze()">Analyze Emotions</button>
            <pre id="output">Click "Analyze Emotions" to test /predict...</pre>
        </div>
        <script>
            async function analyze() {{
                const lines = document.getElementById("comments").value
                    .split("\\n").map(s => s.trim()).filter(Boolean);
                const out = document.getElementById("output");
                out.textContent = "Running inference...";
                const res = await fetch("/predict", {{
                    method: "POST",
                    headers: {{ "Content-Type": "application/json" }},
                    body: JSON.stringify({{ texts: lines }})
                }});
                const data = await res.json();
                out.textContent = JSON.stringify(data, null, 2);
            }}
        </script>
    </body>
    </html>
    """


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "threshold_percent": round(artifacts["threshold"] * 100, 1),
        "classes": list(artifacts["mlb"].classes_),
    }


@app.post("/predict", response_model=PredictResponse)
async def predict(payload: PredictRequest):
    if not payload.texts:
        raise HTTPException(status_code=400, detail="texts list cannot be empty.")

    cleaned = [clean_and_preprocess(t) for t in payload.texts]
    vec = artifacts["vectorizer"].transform(cleaned)
    probs_matrix = artifacts["model"].predict(vec, verbose=0)

    classes = list(artifacts["mlb"].classes_)
    thresh = artifacts["threshold"]

    results = []
    for raw_text, clean_text, probs in zip(payload.texts, cleaned, probs_matrix):
        pct_dict = {
            cls: round(float(p) * 100, 1) for cls, p in zip(classes, probs)
        }
        final_labels, top_items = select_top_emotions(
            classes=classes, probs=probs, threshold=thresh, max_labels=2
        )

        results.append(
            EmotionResult(
                text=raw_text,
                cleaned_text=clean_text,
                final_emotions=final_labels,
                top_emotions=top_items,
                percentages=pct_dict,
            )
        )

    return PredictResponse(
        threshold_percent=round(thresh * 100, 1),
        classes=classes,
        results=results,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)