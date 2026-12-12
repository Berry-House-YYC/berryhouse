---
layout: layouts/portfolio.njk
title: Bearminder — Bear → Beeminder Menubar App
description: >-
  A macOS menubar app that tracks daily word counts from Bear and posts them to
  Beeminder, with secure Keychain tokens and privacy-first automation.
links:
  repo: 'https://github.com/brennanbrown/bearminder'
  demo: 'https://bearminder.netlify.app'
tech:
  - Swift
  - macOS AppKit
  - Beeminder API
  - Bear App API
  - Keychain
  - XcodeGen
order: 270
status: in-progress
statusNote: >-
  The app is under active development; the public site is a project landing page rather than a finished consumer product.
---
A macOS menubar application that tracks daily word counts from the Bear app and posts them to Beeminder goals. It aims to replace the functionality of the now-defunct Draft.com for writers who use Bear for their daily writing and Beeminder for goal tracking. It runs on-demand or hourly, securely stores tokens in Keychain, and focuses on privacy.

Private, local-first macOS utility for writers who track goals in Beeminder and draft in Bear.
