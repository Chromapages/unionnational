import { config } from "zod/v4/core";

// Strict CSP forbids dynamic code generation, including Zod's capability probe.
config({ jitless: true });
