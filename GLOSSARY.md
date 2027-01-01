# BNI Connect SDK

A typed TypeScript client for BNI Connect, built by observing how BNI Connect's own web app talks to its servers. It exists so Chapter tools can read Chapter data without anyone copying it by hand.

## Language

**BNI Connect**:
BNI's members-only platform, and the system of record for a Chapter's Members and activity.
_Avoid_: the app, the portal

**BNI Connect endpoints**:
The undocumented requests BNI Connect's own web app makes to its servers. BNI publishes no API, so these are what the SDK calls.
_Avoid_: the BNI API, our API, the API

**SDK**:
The typed TypeScript library this repo ships, which calls the BNI Connect endpoints on a Member's behalf.
_Avoid_: the API, the wrapper, the service
