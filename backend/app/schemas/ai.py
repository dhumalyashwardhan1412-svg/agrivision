from pydantic import BaseModel, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from app.utils.language_mapping import validate_language_code

class AIChatRequest(BaseModel):
    message: str
    farm_id: Optional[int] = None
    language: Optional[str] = None
    context_data: Optional[Dict[str, Any]] = None

    @field_validator("language")
    @classmethod
    def validate_language(cls, v: Optional[str]) -> Optional[str]:
        return validate_language_code(v)

class AIChatResponse(BaseModel):
    response: str
    suggested_actions: List[str] = []
    source: str = "AgriVision AI Assistant"

class CropDiagnosisResponse(BaseModel):
    id: Optional[int] = None
    detected_crop: str
    health_status: str # Healthy, Mild Leaf Infection, Severe Blight, Nutrient Chlorosis
    condition_name: str
    confidence_percentage: float
    symptoms_observed: str
    organic_solution: str
    chemical_treatment: str
    preventive_measures: str
    image_url: Optional[str] = None
    disclaimer: str = "AI-assisted visual screening only. For critical infestations or laboratory confirmation, consult your nearest Krishi Vigyan Kendra (KVK)."
    created_at: Optional[datetime] = None

class SoilObservationResponse(BaseModel):
    id: Optional[int] = None
    visual_color_tone: str
    estimated_soil_type: str
    moisture_estimate: str
    organic_humus_appearance: str
    potential_challenges: List[str]
    preliminary_advice: str
    image_url: Optional[str] = None
    disclaimer: str = "Photographic soil estimation only. It cannot replace a chemical laboratory NPK & pH soil test."
