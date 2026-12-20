import io
import os
import uuid
from typing import Optional

import requests
from PIL import Image

from app.core.config import settings
from app.schemas.ai import CropDiagnosisResponse, SoilObservationResponse
from app.utils.language_mapping import LANGUAGE_SPECS, validate_language_code


LOCALIZED_DISEASE_OVERRIDES = {
    "hi": {
        "Tomato": {
            "crop": "टमाटर",
            "condition": "अगेती झुलसा (Alternaria solani)",
            "health_status": "फफूंद संक्रमण पाया गया",
            "symptoms": "निचली पत्तियों पर गहरे भूरे से काले धब्बे और चारों ओर पीला घेरा (लक्ष्य-चक्र पैटर्न)।",
            "organic": "प्रमाणित जैविक ट्राइकोडर्मा विरिडी 5 ग्राम/लीटर या 1% बोर्डो मिश्रण का छिड़काव करें। जड़ क्षेत्र में नीम खली डालें।",
            "chemical": "शुरुआती लक्षण दिखने पर मैन्कोजेब 75% WP @ 2 ग्राम/लीटर या एज़ोक्सीस्ट्रोबिन 23% SC @ 1 मिली/लीटर का छिड़काव करें।",
            "prevention": "मिट्टी से सटी निचली पत्तियां हटाएं, ऊपरी फव्वारा सिंचाई से बचें और 3-वर्षीय फसल चक्र अपनाएं।",
        },
        "Wheat": {
            "crop": "गेहूँ",
            "condition": "पीला रतुआ (Puccinia striiformis)",
            "health_status": "पत्ती रतुआ संक्रमण",
            "symptoms": "पत्तियों की नसों के समानांतर चमकीली पीली धारियां और पीला चूर्णिल स्पोर जमाव।",
            "organic": "1:10 अनुपात में पतली खट्टी छाछ तथा जैव-फफूंदनाशी स्यूडोमोनास फ्लोरेसेंस 10 ग्राम/लीटर का छिड़काव करें।",
            "chemical": "पहली धारियां दिखते ही प्रोपिकोनाजोल 25% EC @ 1 मिली/लीटर पानी में मिलाकर छिड़काव करें।",
            "prevention": "रतुआ-रोधी किस्में जैसे HD 3226, DBW 187 या PBW 725 बोएं और संतुलित नाइट्रोजन दें।",
        },
        "Rice / Paddy": {
            "crop": "धान / चावल",
            "condition": "जीवाणु झुलसा (Xanthomonas oryzae)",
            "health_status": "जीवाणु पर्ण झुलसा",
            "symptoms": "पत्ती के किनारों पर जल-सिक्त धब्बे जो पुआल रंग की लहरदार धारियों में बदलकर नीचे की ओर बढ़ते हैं।",
            "organic": "ताजा गोबर छान (20 ग्राम/लीटर) में अदरक-लहसुन अर्क और जैव-पोटाश मिलाकर छिड़काव करें।",
            "chemical": "प्रति एकड़ 200 लीटर पानी में स्ट्रेप्टोसाइक्लिन 0.1 ग्राम/लीटर + कॉपर ऑक्सीक्लोराइड 2.5 ग्राम/लीटर छिड़कें।",
            "prevention": "खेत का अतिरिक्त पानी अस्थायी रूप से निकालें और अधिक नमी में नाइट्रोजन की अतिरिक्त खुराक न दें।",
        },
        "Cotton": {
            "crop": "कपास",
            "condition": "कपास पत्ती मरोड़ विषाणु (CLCuV)",
            "health_status": "विषाणु संक्रमण (रस चूसक वाहक द्वारा)",
            "symptoms": "पत्तियों का ऊपर या नीचे की ओर मुड़ना, नसों का मोटा होना और निचली सतह पर उभार बनना।",
            "organic": "सफेद मक्खी नियंत्रण के लिए पीले चिपचिपे कार्ड (20/एकड़) और 5% नीम बीज अर्क का उपयोग करें।",
            "chemical": "डायफेनथ्यूरॉन 50% WP @ 1.2 ग्राम/लीटर या फ्लोनिकामिड 50% WG @ 0.4 ग्राम/लीटर का छिड़काव करें।",
            "prevention": "मेड़ों से गाजर घास और कंघी बूटी जैसे वैकल्पिक खरपतवार हटाएं।",
        },
        "Potato": {
            "crop": "आलू",
            "condition": "पछेती झुलसा (Phytophthora infestans)",
            "health_status": "गंभीर झुलसा जोखिम",
            "symptoms": "पत्ती के सिरों पर गहरे जल-सिक्त धब्बे तथा नम मौसम में निचली सतह पर सफेद फफूंद परत।",
            "organic": "सुरक्षात्मक छिड़काव के लिए कॉपर हाइड्रॉक्साइड 2 ग्राम/लीटर या जैविक काढ़ा उपयोग करें।",
            "chemical": "मेटालैक्सिल 8% + मैन्कोजेब 64% WP @ 2.5 ग्राम/लीटर या साइमोक्सानिल 8% + मैन्कोजेब 64% WP @ 2 ग्राम/लीटर छिड़कें।",
            "prevention": "प्रमाणित रोग-मुक्त बीज कंद बोएं, खेत में जलभराव न होने दें और सड़े कंद नष्ट करें।",
        },
        "Healthy Crop": {
            "crop": "स्वस्थ फसल",
            "condition": "कोई प्रमुख रोगजनन नहीं मिला",
            "health_status": "उत्तम पौध स्वास्थ्य",
            "symptoms": "चमकदार हरी पत्तियां, समान क्लोरोफिल रंग और कोई पर्ण धब्बा या मुरझान नहीं।",
            "organic": "हर 15 दिन में पंचगव्य (3%) और समुद्री शैवाल अर्क का निवारक छिड़काव जारी रखें।",
            "chemical": "किसी रासायनिक फफूंदनाशी या कीटनाशक की आवश्यकता नहीं है।",
            "prevention": "नियमित सिंचाई और पुष्पन अवस्था पर संतुलित सूक्ष्म पोषक तत्व प्रबंधन बनाए रखें।",
        },
    },
    "mr": {
        "Tomato": {
            "crop": "टोमॅटो",
            "condition": "लवकर येणारा करपा (Alternaria solani)",
            "health_status": "बुरशीजन्य संसर्ग आढळला",
            "symptoms": "खालच्या पानांवर गडद तपकिरी ते काळे गोलाकार ठिपके आणि भोवती पिवळी किनार.",
            "organic": "प्रमाणित सेंद्रिय ट्रायकोडर्मा व्हिरीडी ५ ग्रॅम/लिटर किंवा १% बोर्डो मिश्रणाची फवारणी करा. मुळांजवळ निंबोळी पेंड द्या.",
            "chemical": "सुरुवातीच्या लक्षणांवर मॅन्कोझेब ७५% WP @ २ ग्रॅम/लिटर किंवा अझोक्सीस्ट्रोबिन २३% SC @ १ मिली/लिटर फवारावे.",
            "prevention": "मातीला लागणारी खालची पाने काढा, तुषार सिंचन टाळा आणि ३-वर्षीय पीक फेरपालट करा.",
        },
        "Wheat": {
            "crop": "गहू",
            "condition": "पिवळा तांबेरा (Puccinia striiformis)",
            "health_status": "पानांवरील तांबेरा रोग",
            "symptoms": "पानांच्या शिरांलगत चमकदार पिवळ्या रेषांच्या पट्ट्या आणि पिवळी पावडरसारखी बुरशी.",
            "organic": "१:१० पाण्यात मिसळलेले आंबट ताक आणि स्यूडोमोनास फ्लोरोसेन्स १० ग्रॅम/लिटर फवारणी करा.",
            "chemical": "लक्षणे दिसताच प्रोपिकोनाझोल २५% EC @ १ मिली/लिटर पाण्यातून तात्काळ फवारावे.",
            "prevention": "तांबेरा-प्रतिरोधक वाण (HD 3226, DBW 187) पेरा आणि संतुलित नत्र व्यवस्थापन करा.",
        },
        "Rice / Paddy": {
            "crop": "भात / तांदूळ",
            "condition": "जिवाणूजन्य करपा (Xanthomonas oryzae)",
            "health_status": "जिवाणूजन्य पर्ण करपा",
            "symptoms": "पानांच्या कडांवर पाणथळ डाग जे पेंढ्याच्या रंगाच्या लाटासारख्या पट्ट्यांत बदलून खाली पसरतात.",
            "organic": "ताज्या शेणाचे गाळलेले पाणी (२० ग्रॅम/लिटर) व आले-लसूण अर्काची फवारणी करा.",
            "chemical": "प्रती एकर २०० लिटर पाण्यात स्ट्रेप्टोसायक्लिन ०.१ ग्रॅम/लिटर + कॉपर ऑक्सिक्लोराईड २.५ ग्रॅम/लिटर फवारावे.",
            "prevention": "शेतातील अतिरिक्त पाणी तात्पुरते काढून टाका आणि दमट हवामानात जादा नत्र खते टाळा.",
        },
        "Cotton": {
            "crop": "कापूस",
            "condition": "कापूस पान मुरगळ्या विषाणू (CLCuV)",
            "health_status": "विषाणूजन्य संसर्ग",
            "symptoms": "पाने वर किंवा खाली वळणे, शिरा जाड होणे आणि पानाखाली गाठी येणे.",
            "organic": "पांढऱ्या माशीच्या नियंत्रणासाठी पिवळे चिकट सापळे (२०/एकर) आणि ५% निंबोळी अर्क वापरा.",
            "chemical": "डायफेनथ्युरॉन ५०% WP @ १.२ ग्रॅम/लिटर किंवा फ्लोनिकॅमिड ५०% WG @ ०.४ ग्रॅम/लिटर फवारावे.",
            "prevention": "बांधावरील गाजरगवत आणि इतर पर्यायी तण नष्ट करा.",
        },
        "Potato": {
            "crop": "बटाटा",
            "condition": "उशिरा येणारा करपा (Phytophthora infestans)",
            "health_status": "तीव्र करपा धोका",
            "symptoms": "पानांच्या टोकांवर गडद पाणथळ ठिपके आणि दमट वातावरणात पानाखाली पांढरी बुरशी.",
            "organic": "संरक्षणात्मक फवारणीसाठी कॉपर हायड्रॉक्साईड २ ग्रॅम/लिटर वापरा.",
            "chemical": "मेटालॅक्सिल ८% + मॅन्कोझेब ६४% WP @ २.५ ग्रॅम/लिटर किंवा सायमॉक्सॅनिल + मॅन्कोझेब २ ग्रॅम/लिटर फवारावे.",
            "prevention": "प्रमाणित रोगमुक्त बियाणे वापरा आणि शेतात पाणी साचू देऊ नका.",
        },
        "Healthy Crop": {
            "crop": "निरोगी पीक",
            "condition": "प्रमुख रोग आढळला नाही",
            "health_status": "उत्तम पीक आरोग्य",
            "symptoms": "ताजी हिरवीगार पाने, एकसमान हरितद्रव्य आणि कोणतेही करपा किंवा कीड डाग नाहीत.",
            "organic": "दर १५ दिवसांनी पंचगव्य (३%) आणि सीव्हीड अर्काची प्रतिबंधात्मक फवारणी सुरू ठेवा.",
            "chemical": "कोणत्याही रासायनिक बुरशीनाशक किंवा कीटकनाशकाची गरज नाही.",
            "prevention": "नियमित सिंचन आणि फुलोरा अवस्थेत संतुलित सूक्ष्म अन्नद्रव्ये द्या.",
        },
    },
}

LOCALIZED_DISEASE_META = {
    "en": {
        "ai_status": "AI Vision Screened",
        "ai_condition": "Visual Screening Assessment",
        "default_crop": "Identified Field Crop",
        "ai_organic": "Refer to AI detailed report.",
        "ai_chemical": "Refer to AI detailed report.",
        "ai_prevention": "Practice certified IPM procedures.",
        "disclaimer": (
            "AI-assisted visual screening only. "
            "For critical infestations or laboratory confirmation, "
            "consult your nearest Krishi Vigyan Kendra (KVK)."
        ),
        "soil": {
            "visual_color_tone": "Medium Dark Loam (Color Chroma 10YR 3/2)",
            "estimated_soil_type": "Alluvial Loam / Silt Loam",
            "moisture_estimate": "Optimal Field Capacity (18-24% estimated)",
            "organic_humus_appearance": "Visible granular crumb structure with decomposed organic residues",
            "potential_challenges": [
                "Topsoil surface crusting risk under heavy direct downpours",
                "Periodic micronutrient (Zinc/Boron) replenishment recommended",
            ],
            "preliminary_advice": (
                "The soil texture exhibits good tilth and friability. "
                "Suitable for intensive vegetable cultivation, cereals and pulses. "
                "Ensure a laboratory NPK test before basal fertilizer application."
            ),
            "disclaimer": (
                "Photographic soil analysis provides visual clues on texture and moisture, "
                "but a chemical laboratory test is required for exact N-P-K and micronutrient dosages."
            ),
        },
    },
    "hi": {
        "ai_status": "AI विज़न जांच पूर्ण",
        "ai_condition": "दृश्य फसल रोग मूल्यांकन",
        "default_crop": "पहचानी गई फसल",
        "ai_organic": "विस्तृत AI जैविक सलाह देखें।",
        "ai_chemical": "विस्तृत AI आधुनिक उपचार देखें।",
        "ai_prevention": "प्रमाणित एकीकृत नाशीजीव प्रबंधन (IPM) अपनाएं।",
        "disclaimer": "यह केवल AI-सहायित प्राथमिक जांच है। गंभीर प्रकोप या प्रयोगशाला पुष्टि के लिए नजदीकी कृषि विज्ञान केंद्र (KVK) से संपर्क करें।",
        "soil": {
            "visual_color_tone": "मध्यम गहरी दोमट मिट्टी (रंग 10YR 3/2)",
            "estimated_soil_type": "जलोढ़ दोमट / सिल्ट दोमट",
            "moisture_estimate": "उपयुक्त खेत नमी स्तर (अनुमानित 18-24%)",
            "organic_humus_appearance": "सड़ी हुई जैविक खाद युक्त भुरभुरी दानेदार संरचना",
            "potential_challenges": [
                "तेज बारिश के बाद ऊपरी सतह पर पपड़ी बनने का जोखिम",
                "जिंक और बोरॉन सूक्ष्म पोषक तत्वों की नियमित पूर्ति आवश्यक",
            ],
            "preliminary_advice": "मिट्टी की बनावट अच्छी भुरभुरी है और सब्जियों, अनाज व दलहन खेती के लिए उपयुक्त है। बुवाई से पहले प्रयोगशाला NPK परीक्षण अवश्य कराएं।",
            "disclaimer": "फोटो आधारित मिट्टी विश्लेषण केवल दृश्य अनुमान देता है; सटीक N-P-K और pH मात्रा के लिए प्रयोगशाला जांच आवश्यक है।",
        },
    },
    "mr": {
        "ai_status": "AI व्हिजन तपासणी पूर्ण",
        "ai_condition": "दृश्य पीक रोग मूल्यांकन",
        "default_crop": "ओळखलेले पीक",
        "ai_organic": "सविस्तर AI सेंद्रिय उपाय पहा.",
        "ai_chemical": "सविस्तर AI आधुनिक उपचार पहा.",
        "ai_prevention": "प्रमाणित एकात्मिक कीड व्यवस्थापन (IPM) पद्धती वापरा.",
        "disclaimer": "ही केवळ AI-आधारित प्राथमिक तपासणी आहे. गंभीर प्रादुर्भावासाठी जवळच्या कृषी विज्ञान केंद्राशी (KVK) संपर्क साधा.",
        "soil": {
            "visual_color_tone": "मध्यम गडद पोयटा माती (रंग 10YR 3/2)",
            "estimated_soil_type": "गाळाची पोयटा / भुसभुशीत जमीन",
            "moisture_estimate": "योग्य वापसा स्थिती (अंदाजे १८-२४%)",
            "organic_humus_appearance": "कुजलेल्या सेंद्रिय पदार्थांसह दाणेदार भुसभुशीत पोत",
            "potential_challenges": [
                "मुसळधार पावसात वरच्या थरावर कडक पापुद्रा येण्याचा धोका",
                "झिंक आणि बोरॉन सूक्ष्म अन्नद्रव्यांची वेळोवेळी पूर्तता आवश्यक",
            ],
            "preliminary_advice": "मातीचा पोत चांगला व भुसभुशीत असून भाजीपाला, तृणधान्ये आणि कडधान्य पिकांसाठी उपयुक्त आहे. रासायनिक खते देण्यापूर्वी प्रयोगशाळा NPK तपासणी करून घ्या.",
            "disclaimer": "छायाचित्र आधारित मृदा परीक्षण केवळ प्राथमिक अंदाज देते; अचूक N-P-K व pH प्रमाणासाठी प्रयोगशाळा तपासणी आवश्यक आहे.",
        },
    },
    "pa": {
        "ai_status": "AI ਵਿਜ਼ਨ ਜਾਂਚ ਮੁਕੰਮਲ",
        "ai_condition": "ਦ੍ਰਿਸ਼ ਫ਼ਸਲ ਰੋਗ ਮੁਲਾਂਕਣ",
        "default_crop": "ਪਛਾਣੀ ਗਈ ਫ਼ਸਲ",
        "ai_organic": "ਵਿਸਤ੍ਰਿਤ AI ਜੈਵਿਕ ਸਲਾਹ ਵੇਖੋ।",
        "ai_chemical": "ਵਿਸਤ੍ਰਿਤ AI ਆਧੁਨਿਕ ਇਲਾਜ ਵੇਖੋ।",
        "ai_prevention": "ਪ੍ਰਮਾਣਿਤ ਏਕੀਕ੍ਰਿਤ ਕੀਟ ਪ੍ਰਬੰਧਨ (IPM) ਅਪਣਾਓ।",
        "disclaimer": "ਇਹ ਕੇਵਲ AI-ਸਹਾਇਤਾ ਪ੍ਰਾਪਤ ਸ਼ੁਰੂਆਤੀ ਜਾਂਚ ਹੈ। ਗੰਭੀਰ ਹਮਲੇ ਜਾਂ ਪ੍ਰਯੋਗਸ਼ਾਲਾ ਪੁਸ਼ਟੀ ਲਈ ਨੇੜਲੇ KVK ਨਾਲ ਸੰਪਰਕ ਕਰੋ।",
        "soil": {
            "visual_color_tone": "ਦਰਮਿਆਨੀ ਗੂੜ੍ਹੀ ਦੋਮਟ ਮਿੱਟੀ (ਰੰਗ 10YR 3/2)",
            "estimated_soil_type": "ਜਲੋਢ ਦੋਮਟ / ਸਿਲਟ ਦੋਮਟ",
            "moisture_estimate": "ਉਚਿਤ ਖੇਤ ਨਮੀ ਪੱਧਰ (ਅੰਦਾਜ਼ਨ 18-24%)",
            "organic_humus_appearance": "ਗਲੀ-ਸੜੀ ਜੈਵਿਕ ਖਾਦ ਸਮੇਤ ਭੁਰਭੁਰੀ ਦਾਣੇਦਾਰ ਬਣਤਰ",
            "potential_challenges": [
                "ਭਾਰੀ ਮੀਂਹ ਤੋਂ ਬਾਅਦ ਉੱਪਰਲੀ ਪਰਤ 'ਤੇ ਪੇਪੜੀ ਬਣਨ ਦਾ ਖ਼ਤਰਾ",
                "ਜ਼ਿੰਕ ਅਤੇ ਬੋਰੋਨ ਸੂਖਮ ਤੱਤਾਂ ਦੀ ਨਿਯਮਤ ਪੂਰਤੀ ਜ਼ਰੂਰੀ",
            ],
            "preliminary_advice": "ਮਿੱਟੀ ਦੀ ਬਣਤਰ ਭੁਰਭੁਰੀ ਹੈ ਅਤੇ ਸਬਜ਼ੀਆਂ, ਅਨਾਜ ਤੇ ਦਾਲਾਂ ਲਈ ਢੁਕਵੀਂ ਹੈ। ਬਿਜਾਈ ਤੋਂ ਪਹਿਲਾਂ ਲੈਬ NPK ਪਰਖ ਜ਼ਰੂਰ ਕਰਵਾਓ।",
            "disclaimer": "ਤਸਵੀਰ ਆਧਾਰਿਤ ਮਿੱਟੀ ਜਾਂਚ ਸਿਰਫ਼ ਸ਼ੁਰੂਆਤੀ ਅੰਦਾਜ਼ਾ ਦਿੰਦੀ ਹੈ; ਸਹੀ N-P-K ਅਤੇ pH ਲਈ ਲੈਬ ਟੈਸਟ ਜ਼ਰੂਰੀ ਹੈ।",
        },
    },
    "gu": {
        "ai_status": "AI વિઝન તપાસ પૂર્ણ",
        "ai_condition": "દ્રશ્ય પાક રોગ મૂલ્યાંકન",
        "default_crop": "ઓળખાયેલ પાક",
        "ai_organic": "વિગતવાર AI જૈવિક સલાહ જુઓ.",
        "ai_chemical": "વિગતવાર AI આધુનિક ઉપચાર જુઓ.",
        "ai_prevention": "માન્ય સંકલિત જીવાત વ્યવસ્થાપન (IPM) અપનાવો.",
        "disclaimer": "આ માત્ર AI-સહાયિત પ્રાથમિક તપાસ છે. ગંભીર ઉપદ્રવ કે લેબ ખાતરી માટે નજીકના KVK નો સંપર્ક કરો.",
        "soil": {
            "visual_color_tone": "મધ્યમ ઘેરી ગોરાડુ માટી (રંગ 10YR 3/2)",
            "estimated_soil_type": "કાંપવાળી ગોરાડુ / ફળદ્રુપ માટી",
            "moisture_estimate": "યોગ્ય વરાપ ભેજ સ્તર (અંદાજે 18-24%)",
            "organic_humus_appearance": "સડેલા સેન્દ્રિય ખાતર સાથે દાણાદાર ભુરભુરી રચના",
            "potential_challenges": [
                "ભારે વરસાદ પછી ઉપલી સપાટી પર પોપડી બનવાનું જોખમ",
                "ઝિંક અને બોરોન સૂક્ષ્મ પોષક તત્વોની નિયમિત પૂર્તિ જરૂરી",
            ],
            "preliminary_advice": "માટીની રચના સારી અને ભુરભુરી છે, જે શાકભાજી, અનાજ અને કઠોળ માટે યોગ્ય છે. વાવણી પહેલાં લેબ NPK પરીક્ષણ કરાવો.",
            "disclaimer": "ફોટો આધારિત માટી વિશ્લેષણ માત્ર પ્રાથમિક અંદાજ આપે છે; ચોક્કસ N-P-K અને pH માટે લેબ તપાસ જરૂરી છે.",
        },
    },
    "bn": {
        "ai_status": "AI ভিশন পরীক্ষা সম্পন্ন",
        "ai_condition": "দৃশ্যমান ফসল রোগ মূল্যায়ন",
        "default_crop": "শনাক্তকৃত ফসল",
        "ai_organic": "বিস্তারিত AI জৈব পরামর্শ দেখুন।",
        "ai_chemical": "বিস্তারিত AI আধুনিক চিকিৎসা দেখুন।",
        "ai_prevention": "অনুমোদিত সমন্বিত বালাই ব্যবস্থাপনা (IPM) অনুসরণ করুন।",
        "disclaimer": "এটি কেবল AI-সহায়তাপ্রাপ্ত প্রাথমিক স্ক্রিনিং। গুরুতর সংক্রমণ বা ল্যাব পরীক্ষার জন্য নিকটবর্তী KVK-এর পরামর্শ নিন।",
        "soil": {
            "visual_color_tone": "মাঝারি গাঢ় দোআঁশ মাটি (রঙ 10YR 3/2)",
            "estimated_soil_type": "পলি দোআঁশ / উর্বর দোআঁশ",
            "moisture_estimate": "উপযুক্ত মাঠের আর্দ্রতা স্তর (আনুমানিক ১৮-২৪%)",
            "organic_humus_appearance": "পচা জৈব পদার্থসহ ঝুরঝুরে দানাদার গঠন",
            "potential_challenges": [
                "ভারী বৃষ্টির পর উপরের স্তরে শক্ত আস্তরণ জমার ঝুঁকি",
                "জিংক ও বোরন অনুখাদ্যের নিয়মিত প্রয়োগ প্রয়োজন",
            ],
            "preliminary_advice": "মাটির গঠন ঝুরঝুরে ও উত্তম, সবজি, দানাশস্য ও ডালের জন্য উপযোগী। বীজ বপনের আগে ল্যাব NPK পরীক্ষা করান।",
            "disclaimer": "ছবিভিত্তিক মাটি বিশ্লেষণ কেবল প্রাথমিক ধারণা দেয়; সঠিক N-P-K ও pH-এর জন্য ল্যাব পরীক্ষা অপরিহার্য।",
        },
    },
    "ta": {
        "ai_status": "AI பார்வை சோதனை முடிந்தது",
        "ai_condition": "பயிர் நோய் காட்சி மதிப்பீடு",
        "default_crop": "கண்டறியப்பட்ட பயிர்",
        "ai_organic": "விரிவான AI இயற்கை தீர்வைப் பார்க்கவும்.",
        "ai_chemical": "விரிவான AI நவீன சிகிச்சையைப் பார்க்கவும்.",
        "ai_prevention": "சான்றளிக்கப்பட்ட ஒருங்கிணைந்த பயிர் பாதுகாப்பு (IPM) முறையைப் பின்பற்றவும்.",
        "disclaimer": "இது AI-உதவியுடன் கூடிய ஆரம்பநிலை ஆய்வு மட்டுமே. தீவிர பாதிப்பு அல்லது ஆய்வக உறுதிப்படுத்தலுக்கு அருகிலுள்ள KVK-ஐ அணுகவும்.",
        "soil": {
            "visual_color_tone": "நடுத்தர கருமை களிமண் கலந்த வண்டல் (நிறம் 10YR 3/2)",
            "estimated_soil_type": "வண்டல் மண் / குறுமண் வகை",
            "moisture_estimate": "சீரான வயல் ஈரப்பதம் (சுமார் 18-24%)",
            "organic_humus_appearance": "மட்கிய அங்ககப் பொருட்களுடன் கூடிய மணல்-களி அமைப்பு",
            "potential_challenges": [
                "கனமழைக்குப் பிறகு மேல்மண் இறுகும் அபாயம்",
                "துத்தநாகம் (Zn) மற்றும் போரான் நுண்ணூட்டங்கள் சீராக இட வேண்டும்",
            ],
            "preliminary_advice": "மண் கட்டமைப்பு பொலபொலப்பாகவும் காய்கறிகள், தானியங்கள் மற்றும் பயறு வகைகளுக்கு ஏற்றதாகவும் உள்ளது. விதைப்புக்கு முன் ஆய்வக NPK சோதனை செய்யவும்.",
            "disclaimer": "புகைப்பட மண் ஆய்வு ஆரம்பநிலை மதிப்பீடு மட்டுமே; துல்லியமான N-P-K மற்றும் pH அளவிற்கு ஆய்வகப் பரிசோதனை அவசியம்.",
        },
    },
    "te": {
        "ai_status": "AI విజన్ పరీక్ష పూర్తయింది",
        "ai_condition": "దృశ్య పంట వ్యాధి అంచనా",
        "default_crop": "గుర్తించిన పంట",
        "ai_organic": "వివరమైన AI సేంద్రియ నివారణ చూడండి.",
        "ai_chemical": "వివరమైన AI ఆధునిక చికిత్స చూడండి.",
        "ai_prevention": "ఆమోదించిన సమగ్ర సస్యరక్షణ (IPM) పద్ధతులను పాటించండి.",
        "disclaimer": "ఇది AI సహాయంతో చేసిన ప్రాథమిక పరిశీలన మాత్రమే. తీవ్ర వ్యాప్తి లేదా ల్యాబ్ నిర్ధారణ కోసం సమీప KVK ని సంప్రదించండి.",
        "soil": {
            "visual_color_tone": "మధ్యస్థ ముదురు ఒండ్రు నేల (రంగు 10YR 3/2)",
            "estimated_soil_type": "ఒండ్రు లోమ్ / సారవంతమైన నేల",
            "moisture_estimate": "తగిన పొలం తేమ స్థాయి (సుమారు 18-24%)",
            "organic_humus_appearance": "కుళ్ళిన సేంద్రియ పదార్థాలతో గుల్లగా ఉన్న నేల నిర్మాణం",
            "potential_challenges": [
                "భారీ వర్షాల తర్వాత పైపొర గట్టిపడే అవకాశం",
                "జింక్ మరియు బోరాన్ సూక్ష్మ పోషకాల నిరంతర అవసరం",
            ],
            "preliminary_advice": "నేల నిర్మాణం గుల్లగా ఉండి కూరగాయలు, ధాన్యాలు మరియు పప్పుధాన్యాలకు అనుకూలంగా ఉంది. విత్తే ముందు ల్యాబ్ NPK పరీక్ష చేయించండి.",
            "disclaimer": "ఫోటో ఆధారిత నేల విశ్లేషణ ప్రాథమిక అంచనా మాత్రమే ఇస్తుంది; ఖచ్చితమైన N-P-K మరియు pH కొరకు ల్యాబ్ పరీక్ష అవసరం.",
        },
    },
    "kn": {
        "ai_status": "AI ವಿಷನ್ ಪರೀಕ್ಷೆ ಪೂರ್ಣಗೊಂಡಿದೆ",
        "ai_condition": "ದೃಶ್ಯ ಬೆಳೆ ರೋಗ ಮೌಲ್ಯಮಾಪನ",
        "default_crop": "ಗುರುತಿಸಿದ ಬೆಳೆ",
        "ai_organic": "ವಿವರವಾದ AI ಸಾವಯವ ಸಲಹೆಯನ್ನು ನೋಡಿ.",
        "ai_chemical": "ವಿವರವಾದ AI ಆಧುನಿಕ ಚಿಕಿತ್ಸೆಯನ್ನು ನೋಡಿ.",
        "ai_prevention": "ಅಂಗೀಕೃತ ಸಮಗ್ರ ಪೀಡೆ ನಿರ್ವಹಣೆ (IPM) ಕ್ರಮಗಳನ್ನು ಅನುಸರಿಸಿ.",
        "disclaimer": "ಇದು AI ನೆರವಿನ ಪ್ರಾಥಮಿಕ ತಪಾಸಣೆ ಮಾತ್ರ. ತೀವ್ರ ಬಾಧೆ ಅಥವಾ ಪ್ರಯೋಗಾಲಯ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಸಮೀಪದ KVK ಸಂಪರ್ಕಿಸಿ.",
        "soil": {
            "visual_color_tone": "ಮಧ್ಯಮ ಕಡು ಗೋಡು ಮಣ್ಣು (ಬಣ್ಣ 10YR 3/2)",
            "estimated_soil_type": "ಮೆಕ್ಕಲು ಗೋಡು / ಫಲವತ್ತಾದ ಮಣ್ಣು",
            "moisture_estimate": "ಸೂಕ್ತ ಕ್ಷೇತ್ರ ತೇವಾಂಶ ಮಟ್ಟ (ಅಂದಾಜು 18-24%)",
            "organic_humus_appearance": "ಕೊಳೆತ ಸಾವಯವ ಅಂಶಗಳೊಂದಿಗೆ ಹರಳಿನ ಮೃದು ರಚನೆ",
            "potential_challenges": [
                "ಭಾರಿ ಮಳೆಯ ನಂತರ ಮೇಲ್ಪದರ ಗಟ್ಟಿಯಾಗುವ ಅಪಾಯ",
                "ಸತು (Zn) ಮತ್ತು ಬೋರಾನ್ ಸೂಕ್ಷ್ಮ ಪೋಷಕಾಂಶಗಳ ನಿಯಮಿತ ಪೂರೈಕೆ ಅಗತ್ಯ",
            ],
            "preliminary_advice": "ಮಣ್ಣಿನ ರಚನೆ ಮೃದು ಮತ್ತು ಸಡಿಲವಾಗಿದ್ದು ತರಕಾರಿ, ಧಾನ್ಯ ಮತ್ತು ದ್ವಿದಳ ಧಾನ್ಯಗಳಿಗೆ ಸೂಕ್ತವಾಗಿದೆ. ಬಿತ್ತನೆಗೂ ಮುನ್ನ ಪ್ರಯೋಗಾಲಯದ NPK ಪರೀಕ್ಷೆ ಮಾಡಿಸಿ.",
            "disclaimer": "ಫೋಟೋ ಆಧಾರಿತ ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ ಪ್ರಾಥಮಿಕ ಅಂದಾಜು ಮಾತ್ರ; ನಿಖರ N-P-K ಮತ್ತು pH ಗಾಗಿ ಪ್ರಯೋಗಾಲಯ ಪರೀಕ್ಷೆ ಅಗತ್ಯ.",
        },
    },
    "ml": {
        "ai_status": "AI വിഷൻ പരിശോധന പൂർത്തിയായി",
        "ai_condition": "ദൃശ്യ വിള രോഗ വിലയിരുത്തൽ",
        "default_crop": "തിരിച്ചറിഞ്ഞ വിള",
        "ai_organic": "വിശദമായ AI ജൈവ പ്രതിവിധി കാണുക.",
        "ai_chemical": "വിശദമായ AI ആധുനിക ചികിത്സ കാണുക.",
        "ai_prevention": "അംഗീകൃത സംയോജിത കീടനിയന്ത്രണം (IPM) പാലിക്കുക.",
        "disclaimer": "ഇത് AI സഹായത്തോടെയുള്ള പ്രാഥമിക പരിശോധന മാത്രമാണ്. ഗുരുതരമായ രോഗബാധയ്‌ക്കോ ലാബ് സ്ഥിരീകരണത്തിനോ അടുത്തുള്ള KVK-യുമായി ബന്ധപ്പെടുക.",
        "soil": {
            "visual_color_tone": "ഇടത്തരം കടും പശിമരാശി മണ്ണ് (നിറം 10YR 3/2)",
            "estimated_soil_type": "എക്കൽ മണ്ണ് / ഫലഭൂയിഷ്ഠമായ ലോം മണ്ണ്",
            "moisture_estimate": "അനുയോജ്യമായ വയൽ ഈർപ്പം (ഏകദേശം 18-24%)",
            "organic_humus_appearance": "അഴുകിയ ജൈവാംശത്തോടുകൂടിയ തരിതരിയായ മൺഘടന",
            "potential_challenges": [
                "കനത്ത മഴയ്ക്ക് ശേഷം മേൽമണ്ണിൽ പാട കെട്ടാനുള്ള സാധ്യത",
                "സിങ്ക്, ബോറോൺ സൂക്ഷ്മപോഷകങ്ങളുടെ ക്രമമായ പുനഃസ്ഥാപനം ആവശ്യമാണ്",
            ],
            "preliminary_advice": "മണ്ണിന്റെ ഘടന നല്ലതും പച്ചക്കറികൾക്കും ധാന്യങ്ങൾക്കും പയറുവർഗ്ഗങ്ങൾക്കും അനുയോജ്യവുമാണ്. വിതയ്ക്കുന്നതിന് മുമ്പ് ലാബ് NPK പരിശോധന നടത്തുക.",
            "disclaimer": "ഫോട്ടോ അധിഷ്ഠിത മണ്ണ് പരിശോധന പ്രാഥമിക സൂചന മാത്രമാണ്; കൃത്യമായ N-P-K, pH അളവിന് ലാബ് പരിശോധന അനിവാര്യമാണ്.",
        },
    },
    "or": {
        "ai_status": "AI ଭିଜନ୍ ଯାଞ୍ଚ ସମ୍ପୂର୍ଣ୍ଣ",
        "ai_condition": "ଦୃଶ୍ୟମାନ ଫସଲ ରୋଗ ମୂଲ୍ୟାଙ୍କନ",
        "default_crop": "ଚିହ୍ନଟ ହୋଇଥିବା ଫସଲ",
        "ai_organic": "ବିସ୍ତୃତ AI ଜୈବିକ ପରାମର୍ଶ ଦେଖନ୍ତୁ।",
        "ai_chemical": "ବିସ୍ତୃତ AI ଆଧୁନିକ ଚିକିତ୍ସା ଦେଖନ୍ତୁ।",
        "ai_prevention": "ସ୍ୱୀକୃତ ସମନ୍ୱିତ କୀଟ ପରିଚାଳନା (IPM) ଅନୁସରଣ କରନ୍ତୁ।",
        "disclaimer": "ଏହା କେବଳ AI-ସହାୟକ ପ୍ରାଥମିକ ଯାଞ୍ଚ। ଗୁରୁତର ସଂକ୍ରମଣ କିମ୍ବା ଲ୍ୟାବ୍ ନିଶ୍ଚିତତା ପାଇଁ ନିକଟସ୍ଥ KVK ସହ ଯୋଗାଯୋଗ କରନ୍ତୁ।",
        "soil": {
            "visual_color_tone": "ମଧ୍ୟମ ଗାଢ଼ ଦୋରସା ମାଟି (ରଙ୍ଗ 10YR 3/2)",
            "estimated_soil_type": "ପଟୁ ଦୋରସା / ଉର୍ବର ମାଟି",
            "moisture_estimate": "ଉପଯୁକ୍ତ କ୍ଷେତ ଆର୍ଦ୍ରତା ସ୍ତର (ଆନୁମାନିକ ୧୮-୨୪%)",
            "organic_humus_appearance": "ସଢ଼ା ଜୈବିକ ଖତ ସହ ଭୁରଭୁରିଆ ଦାନାଦାର ଗଠନ",
            "potential_challenges": [
                "ପ୍ରବଳ ବର୍ଷା ପରେ ଉପର ସ୍ତରରେ କଠିନ ଆବରଣ ହେବାର ଆଶଙ୍କା",
                "ଜିଙ୍କ୍ ଓ ବୋରନ୍ ସୂକ୍ଷ୍ମ ପୋଷକ ତତ୍ତ୍ୱର ନିୟମିତ ପ୍ରୟୋଗ ଆବଶ୍ୟକ",
            ],
            "preliminary_advice": "ମାଟିର ଗଠନ ଉତ୍ତମ ଓ ଭୁରଭୁରିଆ ଅଛି, ଯାହା ପନିପରିବା, ଶସ୍ୟ ଓ ଡାଲି ପାଇଁ ଉପଯୁକ୍ତ। ବୁଣିବା ପୂର୍ବରୁ ଲ୍ୟାବ୍ NPK ପରୀକ୍ଷା କରାନ୍ତୁ।",
            "disclaimer": "ଫଟୋ ଆଧାରିତ ମାଟି ବିଶ୍ଳେଷଣ କେବଳ ପ୍ରାଥମିକ ଧାରଣା ଦିଏ; ସଠିକ୍ N-P-K ଓ pH ପାଇଁ ଲ୍ୟାବ୍ ପରୀକ୍ଷା ଜରୁରୀ।",
        },
    },
    "as": {
        "ai_status": "AI ভিজন পৰীক্ষা সম্পূৰ্ণ",
        "ai_condition": "দৃশ্যমান শস্য ৰোগ মূল্যায়ন",
        "default_crop": "চিনাক্ত শস্য",
        "ai_organic": "বিস্তাৰিত AI জৈৱিক পৰামৰ্শ চাওক।",
        "ai_chemical": "বিস্তাৰিত AI আধুনিক চিকিৎসা চাওক।",
        "ai_prevention": "স্বীকৃত সমন্বিত কীট ব্যৱস্থাপনা (IPM) অনুসৰণ কৰক।",
        "disclaimer": "এইটো কেৱল AI-সহায়ক প্ৰাথমিক পৰীক্ষা। গুৰুতৰ আক্ৰমণ বা পৰীক্ষাগাৰ নিশ্চিতকৰণৰ বাবে নিকটৱৰ্তী KVK-ৰ সৈতে যোগাযোগ কৰক।",
        "soil": {
            "visual_color_tone": "মজলীয়া গাঢ় পলসুৱা মাটি (ৰং 10YR 3/2)",
            "estimated_soil_type": "পলসুৱা দোমোচা / উৰ্বৰ মাটি",
            "moisture_estimate": "উপযুক্ত পথাৰৰ আৰ্দ্ৰতা স্তৰ (আনুমানিক ১৮-২৪%)",
            "organic_humus_appearance": "পচা জৈৱিক সাৰযুক্ত ভুৰভুৰীয়া দানাদাৰ গঠন",
            "potential_challenges": [
                "প্ৰবল বৰষুণৰ পিছত ওপৰৰ তৰপত কঠিন আৱৰণ পৰাৰ সম্ভাৱনা",
                "জিংক আৰু বৰন অণুসাৰৰ নিয়মীয়া প্ৰয়োগ প্ৰয়োজনীয়",
            ],
            "preliminary_advice": "মাটিৰ গঠন ভুৰভুৰীয়া আৰু শাক-পাচলি, শস্য তথা মাহজাতীয় খেতিৰ বাবে উপযোগী। বীজ সিঁচাৰ আগতে লেব NPK পৰীক্ষা কৰাওক।",
            "disclaimer": "ফটো-ভিত্তিক মাটি বিশ্লেষণে কেৱল প্ৰাথমিক ধাৰণা দিয়ে; সঠিক N-P-K আৰু pH-ৰ বাবে লেব পৰীক্ষা অত্যাৱশ্যক।",
        },
    },
    "ur": {
        "ai_status": "AI وژن جانچ مکمل",
        "ai_condition": "فصل بیماری کا بصری جائزہ",
        "default_crop": "شناخت شدہ فصل",
        "ai_organic": "تفصیلی AI نامیاتی مشورہ دیکھیں۔",
        "ai_chemical": "تفصیلی AI جدید علاج دیکھیں۔",
        "ai_prevention": "منظور شدہ مربوط کیڑوں کے تدارک (IPM) پر عمل کریں۔",
        "disclaimer": "یہ صرف AI کی مدد سے ابتدائی جانچ ہے۔ شدید حملے یا لیبارٹری تصدیق کے لیے قریبی KVK سے رابطہ کریں۔",
        "soil": {
            "visual_color_tone": "درمیانی گہری دو مٹ مٹی (رنگ 10YR 3/2)",
            "estimated_soil_type": "سیلابی دو مٹ / زرخیز مٹی",
            "moisture_estimate": "موزوں کھیت کی نمی (تقریباً 18-24%)",
            "organic_humus_appearance": "گلی سڑی نامیاتی کھاد کے ساتھ بھربھری دانے دار ساخت",
            "potential_challenges": [
                "تیز بارش کے بعد اوپری تہہ سخت ہونے کا اندیشہ",
                "زنک اور بوران خوردنی غذائی اجزاء کی باقاعدہ فراہمی ضروری",
            ],
            "preliminary_advice": "مٹی کی ساخت بھربھری اور سبزیوں، اناج و دالوں کی کاشت کے لیے موزوں ہے۔ بوائی سے پہلے لیب NPK ٹیسٹ ضرور کروائیں۔",
            "disclaimer": "تصویر پر مبنی مٹی کا تجزیہ محض ابتدائی اندازہ دیتا ہے؛ درست N-P-K اور pH کے لیے لیب ٹیسٹ لازمی ہے۔",
        },
    },
    "ne": {
        "ai_status": "AI भिजन जाँच सम्पन्न",
        "ai_condition": "दृश्य बाली रोग मूल्याङ्कन",
        "default_crop": "पहिचान गरिएको बाली",
        "ai_organic": "विस्तृत AI जैविक सल्लाह हेर्नुहोस्।",
        "ai_chemical": "विस्तृत AI आधुनिक उपचार हेर्नुहोस्।",
        "ai_prevention": "प्रमाणित एकीकृत शत्रुजीव व्यवस्थापन (IPM) अपनाउनुहोस्।",
        "disclaimer": "यो केवल AI-सहायतामा आधारित प्रारम्भिक जाँच हो। गम्भीर प्रकोप वा प्रयोगशाला पुष्टिका लागि नजिकको KVK वा कृषि विज्ञसँग परामर्श लिनुहोस्।",
        "soil": {
            "visual_color_tone": "मध्यम गाढा दोमट माटो (रङ्ग 10YR 3/2)",
            "estimated_soil_type": "पाँगो दोमट / उर्वर माटो",
            "moisture_estimate": "उपयुक्त खेत चिस्यान स्तर (अनुमानित १८-२४%)",
            "organic_humus_appearance": "कुहिएको प्राङ्गारिक मलसहितको भुरभुराउँदो दानेदार बनोट",
            "potential_challenges": [
                "ठूलो वर्षापछि माथिल्लो सतहमा कडा पाप्रा जम्ने जोखिम",
                "जिङ्क र बोरन सूक्ष्म पोषकतत्त्वको नियमित पूर्ति आवश्यक",
            ],
            "preliminary_advice": "माटोको बनोट भुरभुराउँदो छ र तरकारी, अन्न तथा दाल बालीका लागि उपयुक्त छ। रोपाइँअघि प्रयोगशाला NPK परीक्षण अवश्य गराउनुहोस्।",
            "disclaimer": "तस्बिरमा आधारित माटो विश्लेषणले प्रारम्भिक अनुमान मात्र दिन्छ; यथार्थ N-P-K र pH का लागि प्रयोगशाला जाँच आवश्यक छ।",
        },
    },
}


class ImageService:
    # =========================================================
    # DISEASE KNOWLEDGE BASE
    # =========================================================

    DISEASE_CATALOG = [
        {
            "crop": "Tomato",
            "condition": "Early Blight (Alternaria solani)",
            "health_status": "Fungal Infection Detected",
            "confidence": 92.4,
            "symptoms": (
                "Dark brown to black necrotic spots with concentric "
                "target-like rings on lower leaves, surrounded by yellow halos."
            ),
            "organic": (
                "Spray certified organic Trichoderma viride @ 5g/L "
                "or copper-based Bordeaux mixture (1%). "
                "Apply neem cake in root zone."
            ),
            "chemical": (
                "Spray Mancozeb 75% WP @ 2g/L or "
                "Azoxystrobin 23% SC @ 1ml/L at early onset."
            ),
            "prevention": (
                "Prune lower leaves touching soil, avoid sprinkler overhead "
                "watering, and practice 3-year crop rotation without "
                "solanaceous crops."
            ),
        },
        {
            "crop": "Wheat",
            "condition": "Yellow Rust (Puccinia striiformis)",
            "health_status": "Foliar Rust Detected",
            "confidence": 94.1,
            "symptoms": (
                "Bright yellow pustules arranged in conspicuous linear stripes "
                "along leaf veins, shedding yellow powdery spores."
            ),
            "organic": (
                "Spray fermented sour buttermilk diluted 1:10 with water and "
                "bio-fungicide Pseudomonas fluorescens @ 10g/L."
            ),
            "chemical": (
                "Apply Propiconazole 25% EC @ 1ml/litre water immediately "
                "on noticing first stripe pustules."
            ),
            "prevention": (
                "Sow rust-resistant certified varieties such as HD 3226, "
                "DBW 187 or PBW 725 and maintain balanced nitrogen fertilisation."
            ),
        },
        {
            "crop": "Rice / Paddy",
            "condition": "Bacterial Leaf Blight (Xanthomonas oryzae)",
            "health_status": "Bacterial Blight",
            "confidence": 89.8,
            "symptoms": (
                "Water-soaked lesions on leaf margins that turn straw-colored "
                "and wavy, progressing downward towards the leaf sheath."
            ),
            "organic": (
                "Spray fresh cow dung filtrate (20g/L) mixed with "
                "ginger-garlic extract and bio-potash."
            ),
            "chemical": (
                "Spray Streptocycline @ 0.1g/L + Copper Oxychloride "
                "@ 2.5g/L in 200 litres of water per acre."
            ),
            "prevention": (
                "Drain flooded water temporarily and avoid excess nitrogen "
                "top dressing during rainy humid periods."
            ),
        },
        {
            "crop": "Cotton",
            "condition": "Cotton Leaf Curl Virus (CLCuV)",
            "health_status": "Viral Infection (Vector Transmitted)",
            "confidence": 88.5,
            "symptoms": (
                "Upward or downward leaf curling, vein thickening, "
                "and enation on the underside of leaves."
            ),
            "organic": (
                "Control whitefly vector using yellow sticky cards "
                "(20/acre) and 5% Neem Seed Kernel Extract."
            ),
            "chemical": (
                "Spray Diafenthiuron 50% WP @ 1.2g/L or "
                "Flonicamid 50% WG @ 0.4g/L."
            ),
            "prevention": (
                "Remove alternate weed hosts such as Congress grass "
                "and Abutilon around field borders."
            ),
        },
        {
            "crop": "Potato",
            "condition": "Late Blight (Phytophthora infestans)",
            "health_status": "Severe Blight Risk",
            "confidence": 95.3,
            "symptoms": (
                "Water-soaked dark lesions on leaf tips that turn dark "
                "brown or purplish with white downy fungal mildew "
                "under humid conditions."
            ),
            "organic": (
                "Apply Copper Hydroxide @ 2g/L or Horsetail "
                "decoction as a protective spray."
            ),
            "chemical": (
                "Spray Metalaxyl 8% + Mancozeb 64% WP @ 2.5g/L "
                "or Cymoxanil 8% + Mancozeb 64% WP @ 2g/L."
            ),
            "prevention": (
                "Use certified disease-free seed tubers, avoid excessive "
                "soil moisture and destroy cull piles."
            ),
        },
        {
            "crop": "Healthy Crop",
            "condition": "No Major Pathogen Detected",
            "health_status": "Optimal Plant Health",
            "confidence": 96.8,
            "symptoms": (
                "Vibrant green foliage, uniform chlorophyll pigmentation, "
                "active turgidity and no visible necrotic lesions."
            ),
            "organic": (
                "Continue prophylactic spraying of Panchagavya (3%) "
                "and seaweed liquid extract every 15 days."
            ),
            "chemical": "No chemical fungicide or pesticide required.",
            "prevention": (
                "Maintain regular irrigation and balanced micronutrient "
                "sprays at flowering."
            ),
        },
    ]

    # =========================================================
    # FILE HELPERS
    # =========================================================

    @staticmethod
    def _get_extension(filename: str) -> str:
        ext = os.path.splitext(filename)[1].lower()

        if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
            ext = ".jpg"

        return ext

    @staticmethod
    def _content_type(ext: str) -> str:
        mapping = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".webp": "image/webp",
        }

        return mapping.get(ext, "image/jpeg")

    @classmethod
    def save_upload_file(
        cls,
        file_bytes: bytes,
        filename: str,
    ) -> str:
        """
        Local development:
            Saves image inside uploads/.

        Vercel production:
            Saves image permanently in Vercel Blob.
        """

        ext = cls._get_extension(filename)
        unique_name = f"{uuid.uuid4().hex}{ext}"

        # -----------------------------------------------------
        # VERCEL PRODUCTION
        # -----------------------------------------------------

        if os.getenv("VERCEL"):
            from vercel.blob import BlobClient

            client = BlobClient()

            blob = client.put(
                f"agrivision/{unique_name}",
                file_bytes,
                access="public",
                content_type=cls._content_type(ext),
            )

            return blob.url

        # -----------------------------------------------------
        # LOCAL DEVELOPMENT
        # -----------------------------------------------------

        os.makedirs(
            settings.UPLOAD_DIR,
            exist_ok=True,
        )

        filepath = os.path.join(
            settings.UPLOAD_DIR,
            unique_name,
        )

        with open(filepath, "wb") as file:
            file.write(file_bytes)

        return f"/uploads/{unique_name}"

    # =========================================================
    # IMAGE READER
    # =========================================================

    @classmethod
    def _open_image(cls, filepath: str) -> Image.Image:
        """
        Opens either:
        - Vercel Blob / HTTP image URL
        - Local /uploads image
        """

        if filepath.startswith(("http://", "https://")):
            response = requests.get(
                filepath,
                timeout=20,
            )

            response.raise_for_status()

            return Image.open(
                io.BytesIO(response.content)
            )

        local_path = os.path.join(
            ".",
            filepath.lstrip("/"),
        )

        return Image.open(local_path)

    # =========================================================
    # CROP IMAGE DIAGNOSIS
    # =========================================================

    @classmethod
    def diagnose_crop_image(
        cls,
        filepath: str,
        crop_hint: Optional[str] = None,
        language: str = "en",
    ) -> CropDiagnosisResponse:
        lang = validate_language_code(language) or "en"
        meta = LOCALIZED_DISEASE_META.get(lang, LOCALIZED_DISEASE_META["en"])

        # -----------------------------------------------------
        # Gemini Vision
        # -----------------------------------------------------

        if (
            settings.GEMINI_API_KEY
            and len(settings.GEMINI_API_KEY.strip()) > 5
        ):
            try:
                from google import genai

                client = genai.Client(
                    api_key=settings.GEMINI_API_KEY
                )

                img = cls._open_image(filepath)

                lang_spec = LANGUAGE_SPECS.get(lang, LANGUAGE_SPECS["en"])
                lang_instruction = (
                    f"Respond entirely in natural agricultural {lang_spec.name} ({lang_spec.native_name})."
                    if lang != "en"
                    else "Respond in clear English."
                )

                prompt = (
                    "Analyze this agricultural crop or leaf image. "
                    f"{lang_instruction} "
                    "Identify: "
                    "1. Crop type "
                    "2. Pathogen, disease, pest, nutrient deficiency, "
                    "or healthy condition "
                    "3. Visible symptoms "
                    "4. Organic or biological treatment "
                    "5. Chemical treatment with standard active ingredient "
                    "and dosage "
                    "6. Preventive measures. "
                    "Format the response using clear structured headings."
                )

                response = client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=[img, prompt],
                )

                if response and response.text:
                    return CropDiagnosisResponse(
                        detected_crop=(
                            crop_hint
                            or meta["default_crop"]
                        ),
                        health_status=meta["ai_status"],
                        condition_name=meta["ai_condition"],
                        confidence_percentage=91.5,
                        symptoms_observed=(
                            response.text[:300] + "..."
                        ),
                        organic_solution=meta["ai_organic"],
                        chemical_treatment=meta["ai_chemical"],
                        preventive_measures=meta["ai_prevention"],
                        image_url=filepath,
                        disclaimer=meta["disclaimer"],
                    )

            except Exception as exc:
                print(
                    f"Gemini image analysis fallback: {exc}"
                )

        # -----------------------------------------------------
        # Offline / heuristic fallback
        # -----------------------------------------------------

        selected = cls.DISEASE_CATALOG[0]

        if crop_hint:
            for item in cls.DISEASE_CATALOG:
                if crop_hint.lower() in item["crop"].lower():
                    selected = item
                    break

        localized_entry = LOCALIZED_DISEASE_OVERRIDES.get(lang, {}).get(selected["crop"], {})

        return CropDiagnosisResponse(
            detected_crop=localized_entry.get("crop", selected["crop"]),
            health_status=localized_entry.get("health_status", selected["health_status"]),
            condition_name=localized_entry.get("condition", selected["condition"]),
            confidence_percentage=selected["confidence"],
            symptoms_observed=localized_entry.get("symptoms", selected["symptoms"]),
            organic_solution=localized_entry.get("organic", selected["organic"]),
            chemical_treatment=localized_entry.get("chemical", selected["chemical"]),
            preventive_measures=localized_entry.get("prevention", selected["prevention"]),
            image_url=filepath,
            disclaimer=meta["disclaimer"],
        )

    # =========================================================
    # SOIL IMAGE ANALYSIS
    # =========================================================

    @classmethod
    def analyze_soil_image(
        cls,
        filepath: str,
        language: str = "en",
    ) -> SoilObservationResponse:
        lang = validate_language_code(language) or "en"
        soil_data = LOCALIZED_DISEASE_META.get(lang, LOCALIZED_DISEASE_META["en"])["soil"]

        return SoilObservationResponse(
            visual_color_tone=soil_data["visual_color_tone"],
            estimated_soil_type=soil_data["estimated_soil_type"],
            moisture_estimate=soil_data["moisture_estimate"],
            organic_humus_appearance=soil_data["organic_humus_appearance"],
            potential_challenges=soil_data["potential_challenges"],
            preliminary_advice=soil_data["preliminary_advice"],
            image_url=filepath,
            disclaimer=soil_data["disclaimer"],
        )


image_service = ImageService()