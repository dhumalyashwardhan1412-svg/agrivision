"""Canonical Indian States & Union Territories to regional language mapping.

Covers all 28 States and 8 Union Territories with a strict supported-language-code
allowlist so registration, profile settings, AI AgriGuide, and Voice features share
consistent metadata.
"""

from dataclasses import dataclass
from typing import Dict, FrozenSet, List, Optional, Tuple


@dataclass(frozen=True)
class LanguageSpec:
    code: str
    name: str
    native_name: str
    speech_locale: str


@dataclass(frozen=True)
class StateLanguageRule:
    state: str
    kind: str  # "STATE" | "UT"
    primary_language: str
    additional_languages: Tuple[str, ...] = ()


# Strict allowlist of supported ISO language codes stored in User.preferred_language
LANGUAGE_SPECS: Dict[str, LanguageSpec] = {
    "en": LanguageSpec("en", "English", "English", "en-IN"),
    "hi": LanguageSpec("hi", "Hindi", "हिन्दी", "hi-IN"),
    "mr": LanguageSpec("mr", "Marathi", "मराठी", "mr-IN"),
    "pa": LanguageSpec("pa", "Punjabi", "ਪੰਜਾਬੀ", "pa-IN"),
    "gu": LanguageSpec("gu", "Gujarati", "ગુજરાતી", "gu-IN"),
    "bn": LanguageSpec("bn", "Bengali", "বাংলা", "bn-IN"),
    "ta": LanguageSpec("ta", "Tamil", "தமிழ்", "ta-IN"),
    "te": LanguageSpec("te", "Telugu", "తెలుగు", "te-IN"),
    "kn": LanguageSpec("kn", "Kannada", "ಕನ್ನಡ", "kn-IN"),
    "ml": LanguageSpec("ml", "Malayalam", "മലയാളം", "ml-IN"),
    "or": LanguageSpec("or", "Odia", "ଓଡ଼ିଆ", "or-IN"),
    "as": LanguageSpec("as", "Assamese", "অসমীয়া", "as-IN"),
    "ur": LanguageSpec("ur", "Urdu", "اردو", "ur-IN"),
    "ne": LanguageSpec("ne", "Nepali", "नेपाली", "ne-IN"),
    "kok": LanguageSpec("kok", "Konkani", "कोंकणी", "kok-IN"),
    "ks": LanguageSpec("ks", "Kashmiri", "کٲشُر", "ks-IN"),
    "doi": LanguageSpec("doi", "Dogri", "डोगरी", "doi-IN"),
    "mni": LanguageSpec("mni", "Manipuri", "ꯃꯩꯇꯩꯂꯣꯟ", "mni-IN"),
    "sat": LanguageSpec("sat", "Santali", "ᱥᱟᱱᱛᱟᱲᱤ", "sat-IN"),
    "brx": LanguageSpec("brx", "Bodo", "बड़ो", "brx-IN"),
    "lus": LanguageSpec("lus", "Mizo", "Mizo ṭawng", "lus-IN"),
    "kha": LanguageSpec("kha", "Khasi", "Ka Ktien Khasi", "kha-IN"),
}

SUPPORTED_LANGUAGE_CODES: FrozenSet[str] = frozenset(LANGUAGE_SPECS.keys())

# Complete 28 Indian States + 8 Union Territories
STATE_LANGUAGE_RULES: Tuple[StateLanguageRule, ...] = (
    # 28 States
    StateLanguageRule("Andhra Pradesh", "STATE", "te", ("ur",)),
    StateLanguageRule("Arunachal Pradesh", "STATE", "en", ("as",)),
    StateLanguageRule("Assam", "STATE", "as", ("bn", "brx")),
    StateLanguageRule("Bihar", "STATE", "hi", ("ur",)),
    StateLanguageRule("Chhattisgarh", "STATE", "hi", ()),
    StateLanguageRule("Goa", "STATE", "kok", ("mr",)),
    StateLanguageRule("Gujarat", "STATE", "gu", ()),
    StateLanguageRule("Haryana", "STATE", "hi", ("pa",)),
    StateLanguageRule("Himachal Pradesh", "STATE", "hi", ("pa",)),
    StateLanguageRule("Jharkhand", "STATE", "hi", ("sat", "bn", "ur")),
    StateLanguageRule("Karnataka", "STATE", "kn", ("ur", "mr")),
    StateLanguageRule("Kerala", "STATE", "ml", ("ta",)),
    StateLanguageRule("Madhya Pradesh", "STATE", "hi", ("mr", "ur")),
    StateLanguageRule("Maharashtra", "STATE", "mr", ()),
    StateLanguageRule("Manipur", "STATE", "mni", ()),
    StateLanguageRule("Meghalaya", "STATE", "kha", ("bn",)),
    StateLanguageRule("Mizoram", "STATE", "lus", ()),
    StateLanguageRule("Nagaland", "STATE", "en", ("as",)),
    StateLanguageRule("Odisha", "STATE", "or", ()),
    StateLanguageRule("Punjab", "STATE", "pa", ()),
    StateLanguageRule("Rajasthan", "STATE", "hi", ("gu", "pa")),
    StateLanguageRule("Sikkim", "STATE", "ne", ()),
    StateLanguageRule("Tamil Nadu", "STATE", "ta", ()),
    StateLanguageRule("Telangana", "STATE", "te", ("ur", "mr")),
    StateLanguageRule("Tripura", "STATE", "bn", ("kok",)),
    StateLanguageRule("Uttar Pradesh", "STATE", "hi", ("ur",)),
    StateLanguageRule("Uttarakhand", "STATE", "hi", ("ur", "pa")),
    StateLanguageRule("West Bengal", "STATE", "bn", ("ne", "sat")),
    # 8 Union Territories
    StateLanguageRule("Andaman and Nicobar Islands", "UT", "bn", ("ta", "te")),
    StateLanguageRule("Chandigarh", "UT", "pa", ()),
    StateLanguageRule("Dadra and Nagar Haveli and Daman and Diu", "UT", "gu", ("mr", "kok")),
    StateLanguageRule("Delhi", "UT", "hi", ("pa", "ur")),
    StateLanguageRule("Jammu and Kashmir", "UT", "ks", ("doi", "ur", "pa")),
    StateLanguageRule("Ladakh", "UT", "hi", ("ur", "ks")),
    StateLanguageRule("Lakshadweep", "UT", "ml", ()),
    StateLanguageRule("Puducherry", "UT", "ta", ("te", "ml")),
)

_STATE_LOOKUP: Dict[str, StateLanguageRule] = {
    rule.state.lower(): rule for rule in STATE_LANGUAGE_RULES
}

_STATE_ALIASES: Dict[str, str] = {
    "nct of delhi": "delhi",
    "new delhi": "delhi",
    "orissa": "odisha",
    "pondicherry": "puducherry",
    "uttaranchal": "uttarakhand",
    "jammu & kashmir": "jammu and kashmir",
    "j&k": "jammu and kashmir",
    "andaman & nicobar": "andaman and nicobar islands",
    "andaman & nicobar islands": "andaman and nicobar islands",
    "dadra and nagar haveli": "dadra and nagar haveli and daman and diu",
    "daman and diu": "dadra and nagar haveli and daman and diu",
    "dadra & nagar haveli and daman & diu": "dadra and nagar haveli and daman and diu",
}


def validate_language_code(value: Optional[str]) -> Optional[str]:
    """Validate and normalize a language code against the strict allowlist."""
    if value is None:
        return None
    normalized = value.strip().lower()
    if not normalized:
        return None
    if "-" in normalized:
        normalized = normalized.split("-", 1)[0]
    if normalized not in SUPPORTED_LANGUAGE_CODES:
        allowed = ", ".join(sorted(SUPPORTED_LANGUAGE_CODES))
        raise ValueError(
            f"Unsupported language code '{value}'. Must be one of: {allowed}"
        )
    return normalized


def normalize_supported_language(value: Optional[str], default: str = "en") -> str:
    """Safely normalize any stored language code to a valid allowlisted code."""
    if not value:
        return default
    cleaned = value.strip().lower()
    if "-" in cleaned:
        cleaned = cleaned.split("-", 1)[0]
    return cleaned if cleaned in SUPPORTED_LANGUAGE_CODES else default


def resolve_state_rule(state_name: Optional[str]) -> Optional[StateLanguageRule]:
    """Resolve an Indian state/UT name or alias to its canonical language rule."""
    if not state_name:
        return None
    key = " ".join(state_name.strip().lower().split())
    if not key:
        return None
    key = _STATE_ALIASES.get(key, key)
    return _STATE_LOOKUP.get(key)


def get_primary_language_for_state(state_name: Optional[str]) -> str:
    """Return the primary regional language code for an Indian state/UT (default 'en')."""
    rule = resolve_state_rule(state_name)
    return rule.primary_language if rule else "en"


def get_languages_for_state(state_name: Optional[str]) -> List[dict]:
    """Return ordered language options for a state:
    1. State's recommended primary regional language
    2. Hindi ('hi')
    3. English ('en')
    4. Any other commonly spoken regional languages for that state (deduplicated)
    """
    rule = resolve_state_rule(state_name)
    ordered_codes: List[str] = []

    if rule:
        ordered_codes.append(rule.primary_language)
        for base in ("hi", "en"):
            if base not in ordered_codes:
                ordered_codes.append(base)
        for extra in rule.additional_languages:
            if extra not in ordered_codes:
                ordered_codes.append(extra)
    else:
        ordered_codes = ["en", "hi", "mr"]

    result: List[dict] = []
    for idx, code in enumerate(ordered_codes):
        spec = LANGUAGE_SPECS[code]
        result.append(
            {
                "code": spec.code,
                "name": spec.name,
                "native_name": spec.native_name,
                "speech_locale": spec.speech_locale,
                "is_recommended": bool(rule and idx == 0),
                "is_primary_regional": bool(rule and code == rule.primary_language),
            }
        )
    return result


def get_language_spec(code: Optional[str]) -> LanguageSpec:
    normalized = normalize_supported_language(code, default="en")
    return LANGUAGE_SPECS[normalized]
