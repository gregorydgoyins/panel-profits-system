const fs = require("fs");
const path = require("path");

const widgetsDir = path.join(__dirname, "../client/src/widgets");
const registryFile = path.join(widgetsDir, "registry.ts");
const metadataFile = path.join(widgetsDir, "metadata.json");
const depsFile = path.join(widgetsDir, "dependencies.json");
const telemetryFile = path.join(widgetsDir, "telemetry.json");

// category classifier
function detectCategory(name) {
  const n = name.toLowerCase();
  if (n.includes("ppix") || n.includes("ce50")) return "pricing";
  if (n.includes("creator") || n.includes("variant")) return "creator";
  if (n.includes("news")) return "news";
  if (n.includes("fusion") || n.includes("universe")) return "narrative";
  return "general";
}

// tier classifier
function detectTier(name) {
  const n = name.toLowerCase();
  if (n.includes("universe") || n.includes("fusion")) return "elite";
  if (n.includes("ppix") || n.includes("ce50")) return "premium";
  if (n.includes("creator") || n.includes("variant")) return "standard";
  return "free";
}

// dependency generator
function autoDependencies(name) {
  const n = name.toLowerCase();
  const deps = [];
  if (n.includes("ppix") || n.includes("ce50")) deps.push("priceFeed");
  if (n.includes("creator")) deps.push("creatorDB");
  if (n.includes("news") || n.includes("event")) deps.push("newsFeed");
  if (n.includes("fusion") || n.includes("universe")) deps.push("narrativeMatrix");
  return deps;
}

function build() {
  const files = fs.readdirSync(widgetsDir).filter(f => f.endsWith(".tsx") && f !== "registry.ts");

  const imports = files.map(f => `import ${path.basename(f, ".tsx")} from "./${f}";`).join("\\n");
  const names = files.map(f => path.basename(f, ".tsx")).join(", ");

  const registryOutput = `${imports}\n\nexport const WIDGETS = [\n  ${names}\n];\n`;
  fs.writeFileSync(registryFile, registryOutput);

  const metadata = files.map(f => {
    const full = path.join(widgetsDir, f);
    const stats = fs.statSync(full);
    const name = path.basename(f, ".tsx");
    return {
      name,
      file: f,
      size: stats.size,
      modified: stats.mtime,
      category: detectCategory(name),
      tier: detectTier(name)
    };
  });

  fs.writeFileSync(metadataFile, JSON.stringify(metadata, null, 2));

  const deps = {};
  metadata.forEach(m => {
    deps[m.name] = autoDependencies(m.name);
  });

  fs.writeFileSync(depsFile, JSON.stringify(deps, null, 2));

  const telemetry = {};
  metadata.forEach(m => {
    telemetry[m.name] = { renders: 0, avgRenderTime: 0, lastRender: null };
  });

  fs.writeFileSync(telemetryFile, JSON.stringify(telemetry, null, 2));

  console.log("✓ metadata.json updated");
  console.log("✓ dependencies.json updated");
  console.log("✓ telemetry.json updated");
  console.log("✓ registry.ts rebuilt");
}

build();
