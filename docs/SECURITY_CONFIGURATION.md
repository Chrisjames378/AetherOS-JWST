# Security configuration and secret handling

## Firebase browser configuration

The repository includes `firebase-applet-config.json`, which contains Firebase web-app configuration. The Firebase Web API key in this file is a **public client identifier**, not a service-account credential and not a substitute for user authentication. Browser applications necessarily expose this configuration to users.

The Gitleaks configuration allows only the Firebase API-key pattern in this one client-configuration file. It does not allowlist the whole repository or other Google API keys.

Before public launch, an administrator must verify in Google Cloud Console that the key is restricted to the APIs required by this Firebase application and, where applicable, the expected website referrers. Enable Firebase App Check for supported services and review authorised Firebase Authentication domains. Firestore Security Rules and verified user identity remain the actual data-access controls.

Do not place any of the following in this file or in frontend environment variables:
- Firebase Admin service-account JSON or private keys
- Gemini / Google AI server API keys
- PostgreSQL connection strings or passwords
- OAuth client secrets, signing keys, or webhook secrets

## Server secrets

Configure server-only secrets in the hosting provider's encrypted environment settings. Never use a `VITE_` prefix for a secret: Vite embeds `VITE_` values in browser assets.

## Release verification

- Run Gitleaks with the repository's `.gitleaks.toml`.
- Run Trivy against the resolved Bun lockfile.
- Review Firebase API restrictions and App Check configuration in the Firebase/Google Cloud consoles.
- Validate Firestore rules in the Firebase Emulator before deployment.
- Keep production database migrations and Firebase rules deployment behind explicit release approval.
