import { neon } from "@neondatabase/serverless";
import { ENQUIRY_TIMES, PROGRAMS } from "@/lib/content";

const programIds = new Set(PROGRAMS.map((program) => program.id));
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function invalid(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return invalid("Send the enquiry as JSON.", 415);
  }
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== "object") return invalid("Invalid enquiry.");

  const { id, mode, name, phone, programs, time } = data;
  if (typeof id !== "string" || !uuid.test(id) || (mode !== "join" && mode !== "visit")) {
    return invalid("Invalid enquiry details.");
  }
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 120 || name.includes("\0")) {
    return invalid("Enter a name between 2 and 120 characters.");
  }
  if (!Array.isArray(programs) || programs.length < 1 || programs.length > programIds.size ||
      !programs.every((program) => programIds.has(program)) || new Set(programs).size !== programs.length) {
    return invalid("Choose one or more available programs.");
  }
  if (time != null && !ENQUIRY_TIMES.includes(time)) return invalid("Choose an available time.");
  if (phone != null && (typeof phone !== "string" || phone.trim().length > 32 || phone.includes("\0"))) {
    return invalid("Enter a phone number of up to 32 characters.");
  }
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const rows = await sql`
      INSERT INTO public.enquiries AS saved (id, enquiry_type, name, phone, programs, preferred_time)
      VALUES (${id}, ${mode}, ${name.trim()}, ${phone?.trim() || null}, ${programs}::text[], ${time ?? null})
      ON CONFLICT (id) DO UPDATE SET id = saved.id
      WHERE (saved.enquiry_type, saved.name, saved.phone, saved.programs, saved.preferred_time)
        IS NOT DISTINCT FROM
            (EXCLUDED.enquiry_type, EXCLUDED.name, EXCLUDED.phone, EXCLUDED.programs, EXCLUDED.preferred_time)
      RETURNING id
    `;
    if (!rows.length) return invalid("This submission ID is already in use.", 409);
    return Response.json({ id });
  } catch (error) {
    console.error("Enquiry save failed", error instanceof Error ? error.name : "Database error");
    return invalid("We couldn't confirm your enquiry. Please try again.", 503);
  }
}
