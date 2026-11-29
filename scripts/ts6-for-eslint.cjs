// typescript-eslint does not support TypeScript 7 yet. Serve the TS 6 API
// (@typescript/typescript6) to every `require("typescript")` made while linting.
const Module = require("node:module");
const original = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return original.call(this, request === "typescript" ? "@typescript/typescript6" : request, ...rest);
};
