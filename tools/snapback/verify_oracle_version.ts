const EXPECTED_VERSION_PATTERN = /^oracle-v\d+\.\d+\.\d+$/;

interface VersionCheck {
  table: string;
  versions_found: string[];
  status: "pass" | "fail" | "not_checked";
  reason?: string;
}

export function validateVersionFormat(version: string): boolean {
  return EXPECTED_VERSION_PATTERN.test(version);
}

export function checkVersionConsistency(versions: string[]): { consistent: boolean; reason?: string } {
  if (versions.length === 0) {
    return { consistent: false, reason: "No versions found" };
  }
  
  const unique = [...new Set(versions)];
  if (unique.length > 1) {
    return { consistent: false, reason: `Multiple versions detected: ${unique.join(", ")}` };
  }
  
  if (!validateVersionFormat(unique[0])) {
    return { consistent: false, reason: `Invalid version format: ${unique[0]}` };
  }
  
  return { consistent: true };
}

export function generateVersionReport(): void {
  console.log("=== Oracle Version Verification Report ===");
  console.log("Status: INERT (no database connection)");
  console.log("");
  console.log("Expected Version Format: oracle-v{major}.{minor}.{patch}");
  console.log("Example: oracle-v1.0.0");
  console.log("");
  console.log("Verification Rules:");
  console.log("  1. All oracle_interpretations must have same oracle_version");
  console.log("  2. All oracle_narratives must have same oracle_version");
  console.log("  3. All oracle_signals must have same oracle_version");
  console.log("  4. All three tables must share the same version");
  console.log("");
  console.log("To execute: Run with --execute flag after Supabase resumes");
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes("--execute")) {
    console.log("ERROR: Database connection not configured. Use snap-back protocol.");
    process.exit(1);
  }
  generateVersionReport();
}
