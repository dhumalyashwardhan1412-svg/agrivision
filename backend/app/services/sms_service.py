import abc
from contextlib import contextmanager
import contextvars
from datetime import datetime, timedelta, timezone
import json
import logging
from pathlib import Path
from typing import Any, Dict, Iterator, Optional, Tuple
import requests
from app.core.config import is_local_dev_env, is_restricted_mock_env, settings

logger = logging.getLogger(__name__)

# Test-only and local-dev storage for capturing mock OTPs without external SMS calls
_test_captured_otps: Dict[str, str] = {}
_dev_mock_session_otps: Dict[str, Dict[str, Any]] = {}
_mock_sms_session_id: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar(
    "_mock_sms_session_id", default=None
)
_DEV_MOCK_OTP_STORE_PATH = Path(__file__).resolve().parents[2] / "logs" / "mock_sms_otps.json"


@contextmanager
def mock_sms_session_context(session_id: Optional[str]) -> Iterator[None]:
    """Binds a registration verification session_id during SMS OTP dispatch."""
    clean_sid = (session_id or "").strip() or None
    token = _mock_sms_session_id.set(clean_sid)
    try:
        yield
    finally:
        _mock_sms_session_id.reset(token)


def get_test_captured_otp(phone_number: str) -> Optional[str]:
    """Test helper to retrieve the last captured OTP in test mode."""
    if is_restricted_mock_env(settings.APP_ENV):
        return None
    return _test_captured_otps.get(phone_number.strip())


def clear_test_captured_otps() -> None:
    """Test helper to clear test captured OTPs."""
    _test_captured_otps.clear()
    _dev_mock_session_otps.clear()


def _read_dev_mock_otp_file(store_path: Path = _DEV_MOCK_OTP_STORE_PATH) -> Dict[str, Dict[str, Any]]:
    if not store_path.exists():
        return {}
    try:
        raw = json.loads(store_path.read_text(encoding="utf-8"))
        return raw if isinstance(raw, dict) else {}
    except Exception:
        return {}


def _write_dev_mock_session_otp(
    session_id: str,
    phone_masked: str,
    otp: str,
    store_path: Path = _DEV_MOCK_OTP_STORE_PATH,
) -> None:
    if is_restricted_mock_env(settings.APP_ENV) or not is_local_dev_env(settings.APP_ENV):
        return
    if (settings.SMS_PROVIDER or "").strip().lower() != "mock":
        return

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)
    entry: Dict[str, Any] = {
        "session_id": session_id,
        "phone_masked": phone_masked,
        "otp": otp,
        "created_at": now.isoformat(),
        "expires_at": expires_at.isoformat(),
    }
    _dev_mock_session_otps[session_id] = entry

    try:
        store_path.parent.mkdir(parents=True, exist_ok=True)
        existing = _read_dev_mock_otp_file(store_path)
        pruned: Dict[str, Dict[str, Any]] = {}
        for sid, rec in existing.items():
            if not isinstance(rec, dict):
                continue
            exp_raw = rec.get("expires_at")
            if isinstance(exp_raw, str):
                try:
                    if datetime.fromisoformat(exp_raw) > now:
                        pruned[sid] = rec
                except ValueError:
                    continue
        pruned[session_id] = entry
        store_path.write_text(json.dumps(pruned, indent=2), encoding="utf-8")
    except Exception as exc:
        logger.warning("Could not persist local dev mock SMS file: %s", exc)


def get_dev_mock_session_otp(
    session_id: str, store_path: Path = _DEV_MOCK_OTP_STORE_PATH
) -> Optional[Dict[str, Any]]:
    """
    Retrieves a mock SMS OTP by registration session_id strictly in local development
    when SMS_PROVIDER=mock. Never returns data in production, staging, or Vercel.
    """
    if is_restricted_mock_env(settings.APP_ENV) or not is_local_dev_env(settings.APP_ENV):
        return None
    if (settings.SMS_PROVIDER or "").strip().lower() != "mock":
        return None

    clean_sid = (session_id or "").strip()
    if not clean_sid:
        return None

    rec = _dev_mock_session_otps.get(clean_sid)
    if rec is None:
        rec = _read_dev_mock_otp_file(store_path).get(clean_sid)
    return rec


def _normalize_indian_e164(phone_number: str) -> str:
    normalized = phone_number.strip()
    if len(normalized) == 10 and normalized.isdigit():
        return f"+91{normalized}"
    if normalized.startswith("+"):
        return normalized
    return f"+{normalized}"


def _normalize_indian_10digit(phone_number: str) -> Optional[str]:
    digits = "".join(ch for ch in (phone_number or "") if ch.isdigit())
    if len(digits) == 10:
        return digits
    if len(digits) == 12 and digits.startswith("91"):
        return digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        return digits[1:]
    return None


def _mask_phone(phone_number: str) -> str:
    normalized = phone_number.strip()
    return f"***{normalized[-4:]}" if len(normalized) >= 4 else "***"


class BaseSMSProvider(abc.ABC):
    """Abstract base class for SMS delivery providers."""

    @abc.abstractmethod
    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        """
        Sends a 6-digit OTP to the recipient phone number.
        Returns:
            (success: bool, error_message: Optional[str])
        """
        pass


class TwilioSMSProvider(BaseSMSProvider):
    """
    Twilio REST API SMS delivery provider.
    Uses standard HTTP Basic Authentication with Account SID and Auth Token.
    """

    def __init__(self):
        self.account_sid = settings.TWILIO_ACCOUNT_SID.strip()
        self.auth_token = settings.TWILIO_AUTH_TOKEN.strip()
        self.from_number = settings.TWILIO_FROM_NUMBER.strip()

    def is_configured(self) -> bool:
        return bool(self.account_sid and self.auth_token and self.from_number)

    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        if not self.is_configured():
            return False, "Twilio SMS provider is not configured. Missing TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_FROM_NUMBER."

        normalized = phone_number.strip()
        e164_phone = _normalize_indian_e164(normalized)

        url = f"https://api.twilio.com/2010-04-01/Accounts/{self.account_sid}/Messages.json"
        data = {
            "To": e164_phone,
            "From": self.from_number,
            "Body": f"Your AgriVision verification OTP is {otp}. Valid for {settings.OTP_EXPIRE_MINUTES} minutes. Do not share this code with anyone.",
        }

        try:
            response = requests.post(
                url,
                data=data,
                auth=(self.account_sid, self.auth_token),
                timeout=10,
            )

            if response.status_code in [200, 201]:
                logger.info("Twilio SMS OTP dispatched successfully to %s.", _mask_phone(normalized))
                return True, None
            else:
                err_detail = response.text[:200]
                logger.error("Twilio SMS delivery failed with status %s: %s", response.status_code, err_detail)
                return False, f"SMS delivery failed ({response.status_code}): {err_detail}"

        except requests.exceptions.Timeout:
            logger.error("Twilio SMS request timed out.")
            return False, "SMS provider timed out. Please try requesting OTP again."
        except Exception as ex:
            logger.error("Twilio SMS delivery exception: %s", ex)
            return False, f"SMS delivery service error: {str(ex)}"


class MSG91SMSProvider(BaseSMSProvider):
    """
    MSG91 REST API SMS OTP delivery provider.
    Configured via MSG91_AUTH_KEY, MSG91_TEMPLATE_ID, and optional MSG91_SENDER_ID.
    """

    def __init__(self):
        self.auth_key = settings.MSG91_AUTH_KEY.strip()
        self.template_id = settings.MSG91_TEMPLATE_ID.strip()
        self.sender_id = (settings.MSG91_SENDER_ID or "AGRIVS").strip()

    def is_configured(self) -> bool:
        return bool(self.auth_key and self.template_id)

    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        if not self.is_configured():
            return False, "MSG91 SMS provider is not configured. Missing MSG91_AUTH_KEY or MSG91_TEMPLATE_ID."

        normalized = phone_number.strip()
        e164_digits = _normalize_indian_e164(normalized).lstrip("+")

        url = "https://control.msg91.com/api/v5/otp"
        headers = {
            "authkey": self.auth_key,
            "Content-Type": "application/json",
        }
        payload = {
            "template_id": self.template_id,
            "mobile": e164_digits,
            "otp": otp,
            "otp_expiry": settings.OTP_EXPIRE_MINUTES,
            "sender": self.sender_id,
        }

        try:
            response = requests.post(url, json=payload, headers=headers, timeout=10)
            if response.status_code in [200, 201]:
                logger.info("MSG91 SMS OTP dispatched successfully to %s.", _mask_phone(normalized))
                return True, None
            err_detail = response.text[:200]
            logger.error("MSG91 SMS delivery failed with status %s: %s", response.status_code, err_detail)
            return False, f"MSG91 SMS delivery failed ({response.status_code}): {err_detail}"
        except requests.exceptions.Timeout:
            logger.error("MSG91 SMS request timed out.")
            return False, "MSG91 SMS provider timed out. Please try requesting OTP again."
        except Exception as ex:
            logger.error("MSG91 SMS delivery exception: %s", ex)
            return False, f"MSG91 SMS service error: {str(ex)}"


class Fast2SMSSMSProvider(BaseSMSProvider):
    """
    Fast2SMS REST API SMS OTP delivery provider for future production/paid integration.
    Supports BulkV2 routes ('q' Quick SMS, 'dlt' DLT template) and Smart OTP ('otp').
    Configured via FAST2SMS_API_KEY and FAST2SMS_ROUTE.
    """

    def __init__(self):
        self.api_key = settings.FAST2SMS_API_KEY.strip()
        self.route = (settings.FAST2SMS_ROUTE or "q").strip().lower()
        self.sender_id = settings.FAST2SMS_SENDER_ID.strip()
        self.message_id = settings.FAST2SMS_MESSAGE_ID.strip()
        self.otp_id = settings.FAST2SMS_OTP_ID.strip()

    def is_configured(self) -> bool:
        if not self.api_key:
            return False
        if self.route == "dlt":
            return bool(self.sender_id and self.message_id)
        if self.route == "otp":
            return bool(self.otp_id)
        return self.route == "q"

    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        if not self.api_key:
            return False, "Fast2SMS provider is not configured. Missing FAST2SMS_API_KEY."
        if self.route not in {"q", "dlt", "otp"}:
            return False, f"Fast2SMS route '{self.route}' is invalid. Supported routes: 'q', 'dlt', 'otp'."
        if not self.is_configured():
            return False, f"Fast2SMS provider is missing required settings for route '{self.route}'."

        mobile_10 = _normalize_indian_10digit(phone_number)
        if not mobile_10:
            return False, "Fast2SMS requires a valid 10-digit Indian mobile number."

        headers = {
            "authorization": self.api_key,
            "Content-Type": "application/json",
        }
        if self.route == "otp":
            url = "https://www.fast2sms.com/dev/otp/send"
            payload: Dict[str, Any] = {
                "mobile": mobile_10,
                "otp_id": self.otp_id,
                "otp": otp,
                "otp_expiry": settings.OTP_EXPIRE_MINUTES,
            }
        else:
            url = "https://www.fast2sms.com/dev/bulkV2"
            if self.route == "dlt":
                payload = {
                    "route": "dlt",
                    "sender_id": self.sender_id,
                    "message": self.message_id,
                    "variables_values": otp,
                    "numbers": mobile_10,
                }
            else:
                payload = {
                    "route": "q",
                    "message": (
                        f"Your AgriVision verification OTP is {otp}. "
                        f"Valid for {settings.OTP_EXPIRE_MINUTES} minutes. Do not share this code with anyone."
                    ),
                    "numbers": mobile_10,
                }

        try:
            response = requests.post(url, json=payload, headers=headers, timeout=10)
            body = {}
            try:
                body = response.json()
            except ValueError:
                body = {}

            if response.status_code in [200, 201] and body.get("return") is True:
                logger.info("Fast2SMS OTP dispatched successfully to %s.", _mask_phone(mobile_10))
                return True, None

            err_msg = body.get("message") if isinstance(body, dict) else None
            if isinstance(err_msg, list):
                err_msg = "; ".join(str(x) for x in err_msg)
            err_detail = str(err_msg or response.text[:200])
            logger.error("Fast2SMS delivery failed with status %s.", response.status_code)
            return False, f"Fast2SMS delivery failed ({response.status_code}): {err_detail}"
        except requests.exceptions.Timeout:
            logger.error("Fast2SMS request timed out.")
            return False, "Fast2SMS provider timed out. Please try requesting OTP again."
        except Exception as ex:
            logger.error("Fast2SMS delivery exception: %s", type(ex).__name__)
            return False, f"Fast2SMS service error: {str(ex)}"


class MockTestSMSProvider(BaseSMSProvider):
    """
    Development-only Mock SMS provider (SMS_PROVIDER=mock).
    Simulates successful local SMS delivery without external API calls or charges.
    Strictly blocked in production, staging, and Vercel deployments.
    Never logs raw OTP values to standard application logs.
    """

    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        if is_restricted_mock_env(settings.APP_ENV):
            logger.error("Blocked attempt to use MockTestSMSProvider in restricted environment '%s'.", settings.APP_ENV)
            return False, "Mock SMS provider is blocked in production, staging, and Vercel environments."

        clean_phone = phone_number.strip()
        _test_captured_otps[clean_phone] = otp

        session_id = _mock_sms_session_id.get()
        if session_id:
            _write_dev_mock_session_otp(
                session_id=session_id,
                phone_masked=_mask_phone(clean_phone),
                otp=otp,
            )

        logger.info("[AgriVision Mock SMS] Simulated local SMS OTP delivery to %s.", _mask_phone(clean_phone))
        return True, None


class ConsoleSMSProvider(BaseSMSProvider):
    """Development-only console SMS provider. Strictly blocked in production, staging, and Vercel."""

    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        if is_restricted_mock_env(settings.APP_ENV):
            logger.error("Blocked attempt to use ConsoleSMSProvider in restricted environment '%s'.", settings.APP_ENV)
            return False, "Console SMS provider is blocked in production, staging, and Vercel environments."

        clean_phone = phone_number.strip()
        _test_captured_otps[clean_phone] = otp

        session_id = _mock_sms_session_id.get()
        if session_id:
            _write_dev_mock_session_otp(
                session_id=session_id,
                phone_masked=_mask_phone(clean_phone),
                otp=otp,
            )

        logger.info("[AgriVision Console SMS] Simulated SMS OTP delivery to %s.", _mask_phone(clean_phone))
        return True, None


class BlockedMockSMSProvider(BaseSMSProvider):
    """Explicit failure provider when mock or console SMS is attempted in restricted environments."""

    def __init__(self, provider_name: str):
        self.provider_name = provider_name

    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        return (
            False,
            f"SMS provider '{self.provider_name}' is blocked in production, staging, and Vercel deployments.",
        )


class DisabledSMSProvider(BaseSMSProvider):
    """Explicit disabled provider when SMS OTP delivery is intentionally turned off (SMS_PROVIDER=disabled)."""

    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        return False, "SMS OTP delivery is disabled in this environment (SMS_PROVIDER=disabled)."


class UnconfiguredSMSProvider(BaseSMSProvider):
    """Explicit failure provider when SMS_PROVIDER is empty or unrecognized."""

    def __init__(self, provider_name: str):
        self.provider_name = provider_name

    def send_otp(self, phone_number: str, otp: str) -> Tuple[bool, Optional[str]]:
        return (
            False,
            f"SMS provider '{self.provider_name}' is not configured. Configure 'mock' (local dev only), 'disabled', 'twilio', 'msg91', or 'fast2sms'.",
        )


def get_sms_provider() -> BaseSMSProvider:
    """Returns the active SMS provider instance based on settings and environment guardrails."""
    provider_name = (settings.SMS_PROVIDER or "").strip().lower()

    if provider_name == "disabled":
        return DisabledSMSProvider()
    if provider_name == "twilio":
        return TwilioSMSProvider()
    if provider_name == "msg91":
        return MSG91SMSProvider()
    if provider_name == "fast2sms":
        return Fast2SMSSMSProvider()
    if provider_name in {"mock", "console"}:
        if is_restricted_mock_env(settings.APP_ENV):
            logger.error(
                "Refusing SMS_PROVIDER='%s' in restricted environment (APP_ENV='%s').",
                provider_name,
                settings.APP_ENV,
            )
            return BlockedMockSMSProvider(provider_name)
        return MockTestSMSProvider() if provider_name == "mock" else ConsoleSMSProvider()
    return UnconfiguredSMSProvider(provider_name)
