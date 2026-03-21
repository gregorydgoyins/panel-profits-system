const fs = require("fs");
const path = require("path");

const widgetsDir = path.join(__dirname, "..", "src", "widgets");
const registryFile = path.join(widgetsDir, "registry.ts");

const files = fs.readdirSync(widgetsDir)
  .filter(f => f.endsWith(".tsx") && f !== "registry.ts")
  .map(f => f.replace(".tsx", ""));

let imports = "";
let list = "";

files.forEach(name => {
  imports += `export { default as ${name} } from "./${name}";\n`;
  list += `  ${name},\n`;
});

const content = `
/*
  AUTO-GENERATED FILE — DO NOT EDIT.
  Run: npm run widgets:regen
*/

${imports}

export const WIDGETS = [
${list}
];
`;

fs.writeFileSync(registryFile, content.trim() + "\n");
console.log("🟢 registry.ts rebuilt successfully.");
