import { NextResponse } from "next/server";
import { getMeetings } from "./data";

export async function GET() {
  return NextResponse.json(await getMeetings());
}
