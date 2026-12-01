# Background-removal engine

The optional, browser-side Remove BG tool dynamically loads @imgly/background-removal version 1.7.0 and onnxruntime-web version 1.21.0. Model and runtime resources are downloaded on first use; photos are processed on the device.

- @imgly/background-removal: IMG.LY, AGPL-3.0. Source and licence: https://github.com/imgly/background-removal-js
- onnxruntime-web: Microsoft, MIT. Source and licence: https://github.com/microsoft/onnxruntime

The application loads these dependencies on demand from esm.sh, with model resources served by IMG.LY. Brush editing itself uses the browser Canvas API.
