import { neon } from "@neondatabase/serverless";

try {
  const sql = neon(process.env.DATABASE_URL);
  await sql`
    CREATE TABLE IF NOT EXISTS public.enquiries (
      id uuid PRIMARY KEY,
      created_at timestamptz NOT NULL DEFAULT now(),
      enquiry_type text NOT NULL CHECK (enquiry_type IN ('join', 'visit')),
      name varchar(120) NOT NULL CHECK (length(trim(name)) >= 2),
      phone varchar(32),
      programs text[] NOT NULL CHECK (cardinality(programs) > 0),
      preferred_time text
    )
  `;
  console.log("The public.enquiries table is ready.");
} catch (error) {
  console.error("Enquiries migration failed. Check DATABASE_URL, network access and table permissions.", error.code ?? error.cause?.code ?? "");
  process.exitCode = 1;
}
