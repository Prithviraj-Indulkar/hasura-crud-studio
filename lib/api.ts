import { NextResponse } from "next/server";
import { ApiError } from "./hasura";

/** Runs a route and turns errors into { error } responses. */
export async function respond(run: () => Promise<unknown>, status = 200) {
  try {
    return NextResponse.json(await run(), { status });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status >= 500) console.error(error.message);
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "The request isn't valid JSON" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
