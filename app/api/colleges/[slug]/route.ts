import { NextRequest, NextResponse } from "next/server";
import { getCollegeBySlug } from "@/lib/colleges";

const DATA_NOTICE =
  "Historical DTE MP counselling data — verify official current-year circulars before counselling.";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const college = await getCollegeBySlug(slug);

    if (!college) {
      return NextResponse.json(
        { error: "College not found.", dataNotice: DATA_NOTICE },
        { status: 404 }
      );
    }

    return NextResponse.json({ college, dataNotice: DATA_NOTICE });
  } catch (error) {
    console.error("College detail API error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
