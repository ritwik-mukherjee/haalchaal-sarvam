# Third-party material

## Sarvam AI agent skills (`.agents/skills/`)

The files under `.agents/skills/` are Sarvam AI's official agent skills, copied from <https://github.com/sarvamai/skills> at commit `bb6d01a079192b619e598414b716d62cc1dd7f14`. `skills-lock.json` records the source and a hash of each skill. Copyright Sarvam AI. Licensed under the Apache License, Version 2.0. A copy of the licence is in `.agents/skills/LICENSE`.

They are reference documentation for coding agents. They are not part of the HaalChaal application: nothing in `apps/` or `packages/` imports them, and they describe several Sarvam products that HaalChaal does not use.

## Fonts (bundled into the web build, not stored in this repository)

- The Anek family (Latin, Devanagari, Bangla, Gujarati, Gurmukhi, Kannada, Malayalam, Odia, Tamil and Telugu), by Ek Type. SIL Open Font License 1.1. Installed from the `@fontsource-variable/anek-*` packages.
- Tiro Devanagari Hindi, by Tiro Typeworks. SIL Open Font License 1.1. Installed from `@fontsource/tiro-devanagari-hindi`.

## Software

Runtime and build dependencies are listed in `package-lock.json` with their licences. Most are MIT, Apache-2.0 or ISC. The Sarvam SDK is `sarvamai` 1.1.25.

## Sample data

Every person, doctor, clinic and phone number in the sample data and the sample prescriptions is made up. The three sample prescription images were made for this project.
