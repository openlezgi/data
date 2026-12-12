import {
    mkdirSync,
    copyFileSync
} from "node:fs";

mkdirSync("dist/config/orthographies", {
    recursive: true
});

copyFileSync(
    "config/orthographies/lez-cyrl.json",
    "dist/config/orthographies/lez-cyrl.json"
);

console.log("Library configuration copied.");
