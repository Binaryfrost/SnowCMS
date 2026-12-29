/*
 * Call this script after bumping the version of the client package.
 * This script updates the main package to reflect the latest client
 * package version and updates the package-lock file with the correct
 * information to avoid `npm ci` errors.
 * 
 * This script acts as a replacement for the previous: 'publish client
 * package to npm, wait for distribution, install the package version'
 * workflow that was required in the past before the main package could
 * be safely published.
 */

const fs = require("fs");
const crypto = require("crypto");
const { execSync } = require("child_process");

const siblingDir = "./src/lib/client";
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
const clientPkg = JSON.parse(fs.readFileSync(`${siblingDir}/package.json`, "utf8"));

const name = clientPkg.name;
const version = clientPkg.version;

// Pack the client package locally to compute the integrity hash
const tgz = execSync("npm pack --silent", { cwd: siblingDir }).toString().trim();
const tgzPath = `${siblingDir}/${tgz}`;
const sha512 = crypto.createHash("sha512").update(fs.readFileSync(tgzPath)).digest("base64");
fs.unlinkSync(tgzPath);

pkg.peerDependencies[name] = `^${version}`;
lock.packages[""].peerDependencies = pkg.peerDependencies;

const modKey = `node_modules/${name}`;
if (lock.packages[modKey]) {
  lock.packages[modKey].version = version;
  lock.packages[modKey].resolved = `https://registry.npmjs.org/${name}/-/${name.split("/").pop()}-${version}.tgz`;
  lock.packages[modKey].integrity = `sha512-${sha512}`;
}

fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");
fs.writeFileSync("package-lock.json", JSON.stringify(lock, null, 2) + "\n");
