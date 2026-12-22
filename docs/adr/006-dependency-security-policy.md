# ADR 006 - Dependency Security Policy

## Status

Accepted.

## Decision

1. Keep production audit clean.
2. Prefer framework-supported upgrades.
3. Do not run `npm audit fix --force` blindly.
4. Do not downgrade current framework tooling only to silence audit.
5. Do not force incompatible transitive major overrides.
6. Document temporary dev-only advisories and monitor upstream fixes.

Current known dev-only advisory:

```text
@capacitor/cli -> plist 3.1.1 (CVE-2026-124078)
```

The advisory also affects the copy used by native-run and xcode via simple-plist. The fix is in plist 5.0.1. The current Capacitor CLI, native-run and simple-plist releases still require plist 3.x. Track upstream support for the patched major.

`npm audit --omit=dev` currently reports zero vulnerabilities.
