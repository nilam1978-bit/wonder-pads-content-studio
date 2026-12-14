# Background-removal engine

The optional, browser-side Remove BG tool dynamically loads @imgly/background-removal version 1.7.0 and onnxruntime-web version 1.21.0. Model and runtime resources are downloaded on first use; photos are processed on the device.

- @imgly/background-removal: IMG.LY, AGPL-3.0. Source and licence: https://github.com/imgly/background-removal-js
- onnxruntime-web: Microsoft, MIT. Source and licence: https://github.com/microsoft/onnxruntime

The application loads these dependencies on demand from esm.sh, with model resources served by IMG.LY. Brush editing itself uses the browser Canvas API.

# Q&A cover badge face

Wonder Pads Badge Serif is a Latin subset of a static Fraunces Regular instance
(optical size 45, weight 400, softness 0, wonk 1; the optical axis is `opsz`).
It is embedded as WOFF in `qa-cover-badge-font.js` so the editor and exports
can use the same curly ampersand without a Google Fonts request.

Source: https://github.com/google/fonts/tree/main/ofl/fraunces.
Copyright 2018 The Fraunces Project Authors. [SIL Open Font License 1.1](assets/licenses/fraunces-OFL.txt).
