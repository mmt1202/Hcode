const path = require("node:path");
const packageJson = require("./package.json");

module.exports = {
  ...packageJson.build,
  electronDist: async () => path.join(
    path.dirname(require.resolve("electron/package.json")),
    "dist",
  ),
};
