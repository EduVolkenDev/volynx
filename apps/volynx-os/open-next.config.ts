import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default {
  ...defineCloudflareConfig(),
  // Shared contracts are outside the standalone app's tracing root.
  buildCommand: "npm run build -- --webpack",
};
