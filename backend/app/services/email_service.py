import abc
import html
import logging
import re
import smtplib
import ssl
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Dict, Optional, Tuple

import requests

from app.core.config import is_restricted_mock_env, settings

logger = logging.getLogger(__name__)

# Test-only storage for capturing Email OTPs during automated tests
_test_captured_email_otps: Dict[str, str] = {}


def get_test_captured_email_otp(email: str) -> Optional[str]:
    """Test helper to retrieve the last captured email OTP in mock test mode."""
    return _test_captured_email_otps.get(email.strip().lower())


def clear_test_captured_email_otps() -> None:
    """Test helper to clear captured test email OTPs."""
    _test_captured_email_otps.clear()


def _mask_email(email: str) -> str:
    clean = email.strip()
    if "@" not in clean:
        return "***"
    local, domain = clean.split("@", 1)
    if len(local) <= 2:
        masked_local = f"{local[0]}*" if local else "*"
    else:
        masked_local = f"{local[0]}{'*' * min(len(local) - 2, 5)}{local[-1]}"
    return f"{masked_local}@{domain}"


def _scrub_secret_tokens(text: str) -> str:
    """Redact accidental API key patterns from external error messages before logging or returning."""
    return re.sub(r"re_[A-Za-z0-9_]+", "re_[REDACTED]", text or "")


def build_verification_email_text(full_name: str, otp: str, expire_minutes: int) -> str:
    """Build plain-text email fallback body for AgriVision email verification OTP."""
    clean_name = (full_name or "Farmer").strip()
    return (
        "AgriVision\n"
        "Email Verification\n\n"
        f"Hello {clean_name},\n\n"
        f"Your verification code: {otp}\n\n"
        f"This verification code expires after {expire_minutes} minutes and can only be used once.\n"
        "Do not share this OTP with anyone.\n"
        "If you did not request this registration, you can safely ignore this email.\n\n"
        "- AgriVision Team"
    )


def build_verification_email_html(full_name: str, otp: str, expire_minutes: int) -> str:
    """Build branded HTML email template for AgriVision email verification OTP."""
    safe_name = html.escape((full_name or "Farmer").strip())
    safe_otp = html.escape(otp)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AgriVision Email Verification</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f7f4;font-family:'Segoe UI',Arial,sans-serif;color:#152012;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #d7e7da;box-shadow:0 8px 24px rgba(11,59,42,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#0b3b2a 0%,#166534 100%);padding:28px 32px;text-align:left;">
              <div style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.02em;">Agri<span style="color:#a3e635;">Vision</span></div>
              <div style="font-size:12px;color:#bbf7d0;margin-top:4px;letter-spacing:0.06em;text-transform:uppercase;">Smart Farming &amp; Direct Market Platform</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#152012;">Email Verification</h1>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                Hello <strong>{safe_name}</strong>,<br />
                Welcome to AgriVision! Use the 6-digit verification code below to verify your email address and activate your account.
              </p>
              <div style="margin:24px 0;padding:20px;background:#f0fdf4;border:1px dashed #16a34a;border-radius:12px;text-align:center;">
                <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#15803d;margin-bottom:8px;">Your verification code</div>
                <div style="font-size:34px;font-weight:800;letter-spacing:10px;color:#0b3b2a;font-family:'Courier New',monospace;">{safe_otp}</div>
              </div>
              <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#475569;">
                This verification code expires after <strong>{expire_minutes} minutes</strong> and can only be used once.
              </p>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                Do not share this OTP with anyone. If you did not request this registration, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background:#f8faf8;border-top:1px solid #e2ece4;font-size:11px;color:#64748b;text-align:center;">
              &copy; 2026 AgriVision &middot; Smart Farming &middot; Direct Markets &middot; Better Decisions
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


class BaseEmailProvider(abc.ABC):
    """Abstract base class for email delivery providers."""

    @abc.abstractmethod
    def send_otp(self, email: str, full_name: str, otp: str, expire_minutes: int = 5) -> Tuple[bool, Optional[str]]:
        """
        Sends an email OTP to the recipient address.
        Returns: (success, error_message)
        """
        pass


class SMTPEmailProvider(BaseEmailProvider):
    """SMTP email provider supporting Gmail App Passwords (STARTTLS 587 / SSL 465)."""

    _PLACEHOLDER_VALUES = {
        "yourgmail@gmail.com",
        "your_email@gmail.com",
        "your_16_character_app_password",
        "your_app_password",
    }

    def __init__(self):
        self.host = settings.SMTP_HOST.strip()
        self.port = int(settings.SMTP_PORT or 587)
        self.email = (settings.SMTP_EMAIL or settings.SMTP_USER or "").strip()
        raw_pw = (settings.SMTP_PASSWORD or "").strip()
        # Google displays 16-character App Passwords with spaces (e.g. "abcd efgh ijkl mnop")
        self.password = re.sub(r"\s+", "", raw_pw) if "gmail.com" in self.host.lower() else raw_pw
        self.from_name = (settings.SMTP_FROM_NAME or settings.EMAILS_FROM_NAME or "AgriVision").strip()

    def has_placeholder_credentials(self) -> bool:
        return (
            self.email.lower() in self._PLACEHOLDER_VALUES
            or self.password.lower() in self._PLACEHOLDER_VALUES
            or self.password.startswith("your_")
            or self.email.startswith("your_")
        )

    def is_configured(self) -> bool:
        return bool(self.host and self.email and self.password and not self.has_placeholder_credentials())

    def send_otp(self, email: str, full_name: str, otp: str, expire_minutes: int = 5) -> Tuple[bool, Optional[str]]:
        if not self.host or not self.email or not self.password:
            return (
                False,
                "Email SMTP provider is not configured. Missing SMTP_HOST, SMTP_EMAIL, or SMTP_PASSWORD.",
            )
        if self.has_placeholder_credentials():
            return (
                False,
                "Email SMTP credentials are still set to placeholder values in backend/.env. Set real SMTP_EMAIL and 16-character Gmail App Password.",
            )

        recipient = email.strip().lower()
        msg = MIMEMultipart("alternative")
        msg["Subject"] = "AgriVision - Email Verification"
        msg["From"] = f"{self.from_name} <{self.email}>"
        msg["To"] = recipient

        plain_text = build_verification_email_text(full_name, otp, expire_minutes)
        html_body = build_verification_email_html(full_name, otp, expire_minutes)

        msg.attach(MIMEText(plain_text, "plain", "utf-8"))
        msg.attach(MIMEText(html_body, "html", "utf-8"))

        ssl_context = ssl.create_default_context()
        stage = "connect"

        try:
            if self.port == 465:
                with smtplib.SMTP_SSL(self.host, self.port, timeout=20, context=ssl_context) as server:
                    stage = "auth"
                    server.login(self.email, self.password)
                    stage = "send"
                    server.send_message(msg)
            else:
                with smtplib.SMTP(self.host, self.port, timeout=20) as server:
                    stage = "ehlo"
                    server.ehlo()
                    stage = "starttls"
                    server.starttls(context=ssl_context)
                    server.ehlo()
                    stage = "auth"
                    server.login(self.email, self.password)
                    stage = "send"
                    server.send_message(msg)

            logger.info("Email OTP dispatched via SMTP to %s.", _mask_email(recipient))
            return True, None
        except smtplib.SMTPAuthenticationError:
            logger.error("SMTP authentication failed while dispatching OTP to %s.", _mask_email(recipient))
            return False, "SMTP authentication failed. Check SMTP_EMAIL and your 16-character Gmail App Password."
        except smtplib.SMTPServerDisconnected as err:
            logger.error("SMTP disconnected at stage '%s' for %s: %s", stage, _mask_email(recipient), err)
            if stage == "auth":
                return (
                    False,
                    "SMTP authentication failed (Gmail closed the connection after rejecting credentials). Check SMTP_EMAIL and your 16-character Gmail App Password.",
                )
            return False, f"SMTP connection closed during {stage}: {str(err)}"
        except Exception as err:
            logger.error("SMTP delivery error at stage '%s' for %s: %s", stage, _mask_email(recipient), err)
            return False, f"Failed to send verification email: {str(err)}"


class ResendEmailProvider(BaseEmailProvider):
    """Transactional email provider using the Resend HTTPS API (compatible with Railway/cloud egress)."""

    API_URL = "https://api.resend.com/emails"
    _PLACEHOLDER_KEYS = {
        "re_your_api_key",
        "your_resend_api_key",
        "your_api_key",
        "replace_me",
    }
    _PLACEHOLDER_FROM = {
        "your_email@domain.com",
        "your_email@gmail.com",
        "noreply@yourdomain.com",
    }

    def __init__(self):
        self.api_key = (settings.RESEND_API_KEY or "").strip()
        self.from_email = (settings.RESEND_FROM_EMAIL or "").strip()
        self.from_name = (settings.SMTP_FROM_NAME or settings.EMAILS_FROM_NAME or "AgriVision").strip()

    def has_placeholder_credentials(self) -> bool:
        key_lower = self.api_key.lower()
        from_lower = self.from_email.lower()
        return (
            key_lower in self._PLACEHOLDER_KEYS
            or key_lower.startswith("your_")
            or key_lower.startswith("re_your_")
            or from_lower in self._PLACEHOLDER_FROM
            or from_lower.startswith("your_")
        )

    def _formatted_sender(self) -> str:
        if "<" in self.from_email and ">" in self.from_email:
            return self.from_email
        if self.from_name:
            return f"{self.from_name} <{self.from_email}>"
        return self.from_email

    @staticmethod
    def _extract_error_message(response: requests.Response) -> str:
        try:
            payload = response.json()
            if isinstance(payload, dict):
                msg = payload.get("message") or payload.get("error") or ""
                if msg:
                    return _scrub_secret_tokens(str(msg).strip())
        except Exception:
            pass
        text = (response.text or "").strip()
        return _scrub_secret_tokens(text[:240]) if text else f"HTTP {response.status_code}"

    def send_otp(self, email: str, full_name: str, otp: str, expire_minutes: int = 5) -> Tuple[bool, Optional[str]]:
        if not self.api_key or not self.from_email:
            return (
                False,
                "Resend email provider is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in environment variables.",
            )
        if self.has_placeholder_credentials():
            return (
                False,
                "Resend email credentials are still set to placeholder values. Set real RESEND_API_KEY and RESEND_FROM_EMAIL.",
            )

        recipient = email.strip().lower()
        masked_recipient = _mask_email(recipient)

        payload = {
            "from": self._formatted_sender(),
            "to": [recipient],
            "subject": "AgriVision - Email Verification",
            "html": build_verification_email_html(full_name, otp, expire_minutes),
            "text": build_verification_email_text(full_name, otp, expire_minutes),
        }
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "User-Agent": "AgriVision-Backend/1.0",
        }

        try:
            response = requests.post(self.API_URL, json=payload, headers=headers, timeout=15)
        except requests.Timeout:
            logger.error("Resend API request timed out while dispatching OTP to %s.", masked_recipient)
            return False, "Resend email delivery timed out. Please try again."
        except requests.RequestException as err:
            safe_err = _scrub_secret_tokens(str(err))
            logger.error("Resend API network error for %s: %s", masked_recipient, safe_err)
            return False, f"Resend email request failed: {safe_err}"

        if response.status_code in (200, 201):
            email_id = None
            try:
                body = response.json()
                if isinstance(body, dict):
                    email_id = body.get("id")
            except Exception:
                email_id = None
            logger.info(
                "Email OTP dispatched via Resend to %s (message_id=%s).",
                masked_recipient,
                email_id or "unknown",
            )
            return True, None

        api_msg = self._extract_error_message(response)
        logger.error(
            "Resend API rejected OTP email for %s (status=%s): %s",
            masked_recipient,
            response.status_code,
            api_msg,
        )

        if response.status_code in (401, 403):
            return (
                False,
                f"Resend authentication or sender authorization failed ({response.status_code}): {api_msg}. "
                "Verify RESEND_API_KEY and RESEND_FROM_EMAIL (and domain/sandbox recipient rules in Resend).",
            )
        if response.status_code == 429:
            return False, f"Resend rate limit exceeded (429): {api_msg}. Please wait a moment and try again."
        if response.status_code in (400, 422):
            return False, f"Resend rejected the verification email ({response.status_code}): {api_msg}"
        return False, f"Resend email delivery failed (HTTP {response.status_code}): {api_msg}"


class MockTestEmailProvider(BaseEmailProvider):
    """Mock email provider strictly for automated tests when EMAIL_PROVIDER=mock."""

    def send_otp(self, email: str, full_name: str, otp: str, expire_minutes: int = 5) -> Tuple[bool, Optional[str]]:
        if is_restricted_mock_env(settings.APP_ENV):
            logger.error("Blocked attempt to use MockTestEmailProvider in restricted environment '%s'.", settings.APP_ENV)
            return False, "Mock email provider is blocked in production, staging, and Vercel environments."
        clean_email = email.strip().lower()
        _test_captured_email_otps[clean_email] = otp
        logger.info("[AgriVision Mock Email] OTP recorded for %s.", _mask_email(clean_email))
        return True, None


class UnconfiguredEmailProvider(BaseEmailProvider):
    """Explicit failure provider when EMAIL_PROVIDER is missing or invalid."""

    def __init__(self, provider_name: str):
        self.provider_name = provider_name

    def send_otp(self, email: str, full_name: str, otp: str, expire_minutes: int = 5) -> Tuple[bool, Optional[str]]:
        return (
            False,
            f"Unsupported or unconfigured EMAIL_PROVIDER '{self.provider_name}'. Configure 'resend' or 'smtp' in environment.",
        )


def get_email_provider() -> BaseEmailProvider:
    """Returns the active email provider instance based on settings."""
    provider_name = (settings.EMAIL_PROVIDER or "").strip().lower()
    if provider_name == "resend":
        return ResendEmailProvider()
    if provider_name == "smtp":
        return SMTPEmailProvider()
    if provider_name == "mock":
        if is_restricted_mock_env(settings.APP_ENV):
            logger.error("Refusing EMAIL_PROVIDER='mock' in restricted environment '%s'.", settings.APP_ENV)
            return UnconfiguredEmailProvider(provider_name)
        return MockTestEmailProvider()
    return UnconfiguredEmailProvider(provider_name)
