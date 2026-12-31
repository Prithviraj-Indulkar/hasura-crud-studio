import { respond } from "@/lib/api";
import { loadExample } from "@/lib/example";

export const POST = () => respond(loadExample, 201);
