# Mailtrap Live Sending on Render

Sandbox SMTP remains available for testing. For real recipients, verify a domain you own in Mailtrap Sending Domains, complete its DNS and compliance checks, and create a transactional sending API token for that domain.

Set these variables in Render Environment (never commit the token):

```dotenv
MAIL_MAILER=mailtrap_api
MAILTRAP_API_TOKEN=<transactional sending token>
MAIL_FROM_ADDRESS=notifications@<verified-domain>
MAIL_FROM_NAME="Badminton Shop"
```

Save and redeploy so Laravel refreshes cached configuration. SMTP credentials are unused in this mode. The onrender.com service address cannot be verified as your own sending domain. No DNS change to the website is required if only the email domain is being configured.

Request a fresh registration OTP and check both Mailtrap Live Sending Email Logs and the recipient inbox/spam folder. API acceptance does not guarantee inbox delivery. No real delivery has been verified until a valid sending domain and token are configured.

The integration uses the existing escaped templates, OTP expiry checks and encrypted delivery records. Provider response bodies, tokens and OTPs are not logged. HTTP requests have bounded timeouts and no automatic retries or redirects.

References: https://docs.mailtrap.io/getting-started and https://mailtrap.io/email-api/
