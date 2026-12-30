import fs from "node:fs";
import { randomBytes } from "node:crypto";
if (!fs.existsSync(".env"))
  fs.writeFileSync(
    ".env",
    fs
      .readFileSync(".env.example", "utf8")
      .replace(
        /^(PGPASSWORD|MANAGER_KEY|PAYMENT_KEY|GUEST_KEY)=$/gm,
        (k) => k + randomBytes(24).toString("hex"),
      ),
    { flag: "wx", mode: 0o600 },
  );
console.log(
  "Local configuration ready. Manager password is MANAGER_KEY in .env.",
);
