import runtime from "node:process";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const logged = Symbol.for("unt.healthz.nodeVersionLogged");

export function GET() {
  if (!Reflect.has(runtime, logged)) {
    Reflect.set(runtime, logged, true);
    console.info("[UNT_NODE_RUNTIME]", runtime.versions.node);
  }

  return NextResponse.json({
    status: "ok",
    service: "union-national-tax",
    timestamp: new Date().toISOString(),
  });
}
