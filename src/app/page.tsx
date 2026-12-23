import { redirect } from "next/navigation";

/**
 * Fallback bila proxy tidak berjalan: proxy menangani redirect `/` sesuai sesi
 * (logged-out -> `/login`, logged-in -> beranda role), sedangkan halaman ini
 * hanya mengarahkan ke `/login`.
 */
export default function Home(): never {
  redirect("/login");
}
