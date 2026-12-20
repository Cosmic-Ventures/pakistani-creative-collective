import { redirect } from "next/navigation";

// Keep previously shared Hire Talent links working.
export default function RequestPage() {
  redirect("/jobs");
}
